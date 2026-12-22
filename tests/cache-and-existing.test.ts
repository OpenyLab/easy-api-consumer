import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { EasyAPIConsumer, toSnakeCase, toCamelCase, ensureArray } from "../index.ts";

function createMockSessionStorage() {
    const store = new Map<string, string>();
    return {
        get length() {
            return store.size;
        },
        key(index: number) {
            return Array.from(store.keys())[index] ?? null;
        },
        getItem(key: string) {
            return store.get(key) ?? null;
        },
        setItem(key: string, value: string) {
            store.set(key, value);
        },
        removeItem(key: string) {
            store.delete(key);
        },
        clear() {
            store.clear();
        },
    };
}

describe("Cache inteligente e funcionalidades existentes", () => {
    const originalFetch = globalThis.fetch;
    const originalSessionStorage = (globalThis as Record<string, unknown>).sessionStorage;

    beforeEach(() => {
        (globalThis as Record<string, unknown>).sessionStorage = createMockSessionStorage();
    });

    afterEach(() => {
        globalThis.fetch = originalFetch;
        if (originalSessionStorage !== undefined) {
            (globalThis as Record<string, unknown>).sessionStorage = originalSessionStorage;
        } else {
            delete (globalThis as Record<string, unknown>).sessionStorage;
        }
    });

    it("deve armazenar GET em cache e invalidar automaticamente após POST/PUT/PATCH/DELETE", async () => {
        let getCount = 0;

        globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
            if (init?.method === "GET") {
                getCount++;
                return new Response(JSON.stringify({ count: getCount }), {
                    status: 200,
                    headers: { "content-type": "application/json" },
                });
            }
            return new Response(JSON.stringify({ created: true }), {
                status: 201,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;

        const eac = new EasyAPIConsumer({ baseURL: "https://api.example.com" });

        const first = await eac.api.get<{ count: number }>("/users", { useCache: true });
        const second = await eac.api.get<{ count: number }>("/users", { useCache: true });
        assert.equal(first.count, 1);
        assert.equal(second.count, 1);
        assert.equal(getCount, 1);

        // Operação de escrita invalida cache relacionado
        await eac.api.post("/users", { name: "Bob" });

        const third = await eac.api.get<{ count: number }>("/users", { useCache: true });
        assert.equal(third.count, 2);
        assert.equal(getCount, 2);
    });

    it("funções utilitárias existentes devem continuar funcionando corretamente", () => {
        assert.deepEqual(toSnakeCase({ firstName: "Ana", userAge: 30 }), {
            first_name: "Ana",
            user_age: 30,
        });
        assert.deepEqual(toCamelCase({ first_name: "Ana", user_age: 30 }), {
            firstName: "Ana",
            userAge: 30,
        });
        assert.deepEqual(ensureArray("x"), ["x"]);
        assert.deepEqual(ensureArray(null), []);
    });
});
