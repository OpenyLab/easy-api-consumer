import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { EasyAPIConsumer, ApiError } from "../index.ts";

describe("Sistema de Interceptors", () => {
    const originalFetch = globalThis.fetch;

    afterEach(() => {
        globalThis.fetch = originalFetch;
    });

    it("deve executar request interceptors em ordem FIFO e modificar headers, params e config", async () => {
        const order: string[] = [];
        let capturedUrl = "";
        let capturedHeaders: Record<string, string> = {};

        globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
            capturedUrl = String(url);
            capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
            return new Response(JSON.stringify({ ok: true }), {
                status: 200,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;

        const eac = new EasyAPIConsumer({ baseURL: "https://api.example.com" });

        eac.interceptors.request.use((config) => {
            order.push("req-1");
            config.headers["x-trace-id"] = "trace-1";
            config.params = { ...config.params, page: 1 };
            return config;
        });

        eac.interceptors.request.use((config) => {
            order.push("req-2");
            config.headers["x-trace-id"] = `${config.headers["x-trace-id"]}-2`;
            config.params = { ...config.params, limit: 20 };
            return config;
        });

        await eac.api.get("/items");

        assert.deepEqual(order, ["req-1", "req-2"]);
        assert.equal(capturedHeaders["x-trace-id"], "trace-1-2");
        assert.equal(capturedUrl, "https://api.example.com/items?page=1&limit=20");
    });

    it("deve executar response interceptors em ordem e transformar o retorno", async () => {
        globalThis.fetch = (async () =>
            new Response(JSON.stringify({ user_name: "Alice" }), {
                status: 200,
                headers: { "content-type": "application/json" },
            })) as typeof fetch;

        const eac = new EasyAPIConsumer({ baseURL: "https://api.example.com" });

        eac.interceptors.response.use((data: Record<string, unknown>) => ({
            ...data,
            step1: true,
        }));

        eac.interceptors.response.use((data: Record<string, unknown>, ctx) => ({
            ...data,
            status_code: ctx.status,
        }));

        const res = await eac.api.get<Record<string, unknown>>("/me");
        assert.deepEqual(res, {
            user_name: "Alice",
            step1: true,
            status_code: 200,
        });
    });

    it("deve permitir desativar, reativar e remover interceptors", async () => {
        let capturedHeaders: Record<string, string> = {};

        globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
            capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
            return new Response(JSON.stringify({ ok: true }), {
                status: 200,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;

        const eac = new EasyAPIConsumer({ baseURL: "https://api.example.com" });

        const id = eac.interceptors.request.use((config) => {
            config.headers["x-feature"] = "enabled";
            return config;
        });

        await eac.api.get("/test");
        assert.equal(capturedHeaders["x-feature"], "enabled");

        eac.interceptors.request.disable(id);
        assert.equal(eac.interceptors.request.isEnabled(id), false);
        await eac.api.get("/test");
        assert.equal(capturedHeaders["x-feature"], undefined);

        eac.interceptors.request.enable(id);
        await eac.api.get("/test");
        assert.equal(capturedHeaders["x-feature"], "enabled");

        eac.interceptors.request.eject(id);
        await eac.api.get("/test");
        assert.equal(capturedHeaders["x-feature"], undefined);
    });

    it("deve executar error interceptors e permitir logging sem engolir erro ou recuperação", async () => {
        globalThis.fetch = (async () =>
            new Response(JSON.stringify({ message: "Not found" }), {
                status: 404,
                headers: { "content-type": "application/json" },
            })) as typeof fetch;

        const eac = new EasyAPIConsumer({ baseURL: "https://api.example.com" });
        const logged: number[] = [];

        const logId = eac.interceptors.error.use((err, ctx) => {
            if (err instanceof ApiError && ctx.status) {
                logged.push(ctx.status);
            }
            // retorna undefined -> mantém propagação do erro
        });

        await assert.rejects(() => eac.api.get("/missing"), (err: unknown) => {
            return err instanceof ApiError && err.status === 404;
        });
        assert.deepEqual(logged, [404]);

        eac.interceptors.error.eject(logId);
        eac.interceptors.error.use(() => ({ fallback: true }));

        const recovered = await eac.api.get<{ fallback: boolean }>("/missing");
        assert.deepEqual(recovered, { fallback: true });
    });
});
