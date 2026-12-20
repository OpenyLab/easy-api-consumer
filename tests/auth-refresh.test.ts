import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { EasyAPIConsumer, ApiError, type ITokenStorage } from "../index.ts";

function createMemoryStorage(initialAccess: string | null, initialRefresh: string | null): ITokenStorage {
    let accessToken = initialAccess;
    let refreshToken = initialRefresh;
    return {
        getAccessToken: () => accessToken,
        setAccessToken: (t: string) => {
            accessToken = t;
        },
        getRefreshToken: () => refreshToken,
        setRefreshToken: (t: string) => {
            refreshToken = t;
        },
        clearTokens: () => {
            accessToken = null;
            refreshToken = null;
        },
    };
}

describe("Gerenciamento automático de tokens e Refresh Token", () => {
    const originalFetch = globalThis.fetch;

    afterEach(() => {
        globalThis.fetch = originalFetch;
    });

    it("deve injetar Bearer token e respeitar noAuth", async () => {
        const capturedAuths: Array<string | undefined> = [];

        globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
            const headers = (init?.headers ?? {}) as Record<string, string>;
            capturedAuths.push(headers["Authorization"]);
            return new Response(JSON.stringify({ ok: true }), {
                status: 200,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;

        const storage = createMemoryStorage("token-abc", "refresh-xyz");
        const eac = new EasyAPIConsumer({
            baseURL: "https://api.example.com",
            auth: { tokenStorage: storage },
        });

        await eac.api.get("/private");
        await eac.api.get("/public", eac.noAuth);

        assert.equal(capturedAuths[0], "Bearer token-abc");
        assert.equal(capturedAuths[1], undefined);
    });

    it("deve renovar o token em 401 e reexecutar a requisição original", async () => {
        const storage = createMemoryStorage("expired-token", "valid-refresh");
        let refreshCalls = 0;

        globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
            const urlStr = String(url);
            const headers = (init?.headers ?? {}) as Record<string, string>;

            if (urlStr.endsWith("/auth/refresh")) {
                refreshCalls++;
                return new Response(
                    JSON.stringify({
                        access_token: "fresh-token",
                        refresh_token: "fresh-refresh",
                    }),
                    { status: 200, headers: { "content-type": "application/json" } }
                );
            }

            if (headers["Authorization"] === "Bearer fresh-token") {
                return new Response(JSON.stringify({ user: "ok" }), {
                    status: 200,
                    headers: { "content-type": "application/json" },
                });
            }

            return new Response(JSON.stringify({ message: "Unauthorized" }), {
                status: 401,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;

        const eac = new EasyAPIConsumer({
            baseURL: "https://api.example.com",
            auth: {
                tokenStorage: storage,
                refreshEndpoint: "/auth/refresh",
            },
        });

        const result = await eac.api.get<{ user: string }>("/profile");
        assert.deepEqual(result, { user: "ok" });
        assert.equal(refreshCalls, 1);
        assert.equal(await storage.getAccessToken(), "fresh-token");
        assert.equal(await storage.getRefreshToken?.(), "fresh-refresh");
    });

    it("deve compartilhar um único refresh entre múltiplas requisições 401 simultâneas", async () => {
        const storage = createMemoryStorage("expired-token", "valid-refresh");
        let refreshCalls = 0;

        globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
            const urlStr = String(url);
            const headers = (init?.headers ?? {}) as Record<string, string>;

            if (urlStr.endsWith("/auth/refresh")) {
                refreshCalls++;
                await new Promise((r) => setTimeout(r, 30));
                return new Response(
                    JSON.stringify({ access_token: "new-shared-token" }),
                    { status: 200, headers: { "content-type": "application/json" } }
                );
            }

            if (headers["Authorization"] === "Bearer new-shared-token") {
                return new Response(JSON.stringify({ path: urlStr }), {
                    status: 200,
                    headers: { "content-type": "application/json" },
                });
            }

            return new Response(JSON.stringify({ message: "Expired" }), {
                status: 401,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;

        const eac = new EasyAPIConsumer({
            baseURL: "https://api.example.com",
            auth: {
                tokenStorage: storage,
                refreshEndpoint: "/auth/refresh",
            },
        });

        const results = await Promise.all([
            eac.api.get<{ path: string }>("/r1"),
            eac.api.get<{ path: string }>("/r2"),
            eac.api.get<{ path: string }>("/r3"),
            eac.api.get<{ path: string }>("/r4"),
        ]);

        assert.equal(refreshCalls, 1);
        assert.equal(results.length, 4);
        assert.equal(results[0].path, "https://api.example.com/r1");
        assert.equal(results[3].path, "https://api.example.com/r4");
    });

    it("deve limpar sessão e notificar todas as requisições pendentes quando o refresh falhar", async () => {
        const storage = createMemoryStorage("expired-token", "invalid-refresh");
        let failureCount = 0;

        globalThis.fetch = (async (url: string | URL | Request) => {
            const urlStr = String(url);
            if (urlStr.endsWith("/auth/refresh")) {
                await new Promise((r) => setTimeout(r, 20));
                return new Response(JSON.stringify({ message: "Invalid refresh" }), {
                    status: 401,
                    headers: { "content-type": "application/json" },
                });
            }
            return new Response(JSON.stringify({ message: "Unauthorized" }), {
                status: 401,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;

        const eac = new EasyAPIConsumer({
            baseURL: "https://api.example.com",
            auth: {
                tokenStorage: storage,
                refreshEndpoint: "/auth/refresh",
                onAuthFailure: () => {
                    failureCount++;
                },
            },
        });

        const settled = await Promise.allSettled([
            eac.api.get("/a"),
            eac.api.get("/b"),
        ]);

        assert.equal(settled[0].status, "rejected");
        assert.equal(settled[1].status, "rejected");
        assert.equal(failureCount, 1);
        assert.equal(await storage.getAccessToken(), null);
        assert.equal(await storage.getRefreshToken?.(), null);
    });

    it("deve impedir loop infinito se a requisição reexecutada continuar retornando 401", async () => {
        const storage = createMemoryStorage("expired-token", "valid-refresh");
        let refreshCalls = 0;
        let endpointCalls = 0;

        globalThis.fetch = (async (url: string | URL | Request) => {
            const urlStr = String(url);
            if (urlStr.endsWith("/auth/refresh")) {
                refreshCalls++;
                return new Response(JSON.stringify({ access_token: "still-rejected" }), {
                    status: 200,
                    headers: { "content-type": "application/json" },
                });
            }
            endpointCalls++;
            return new Response(JSON.stringify({ message: "Forbidden/Unauthorized" }), {
                status: 401,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;

        const eac = new EasyAPIConsumer({
            baseURL: "https://api.example.com",
            auth: {
                tokenStorage: storage,
                refreshEndpoint: "/auth/refresh",
            },
        });

        await assert.rejects(() => eac.api.get("/always-401"), (err: unknown) => {
            return err instanceof ApiError && err.status === 401;
        });

        assert.equal(refreshCalls, 1);
        assert.equal(endpointCalls, 2);
    });
});
