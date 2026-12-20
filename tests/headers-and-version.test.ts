import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EasyAPIConsumer, EAC_VERSION, getDevicePlatform } from "../index.ts";

describe("Headers automáticos e versão centralizada", () => {
    const originalFetch = globalThis.fetch;
    const originalNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");

    afterEach(() => {
        globalThis.fetch = originalFetch;
        if (originalNavigatorDescriptor) {
            Object.defineProperty(globalThis, "navigator", originalNavigatorDescriptor);
        } else {
            delete (globalThis as Record<string, unknown>).navigator;
        }
    });

    it("EAC_VERSION deve seguir MAJOR.MINOR.PATCH e coincidir com package.json", () => {
        const pkg = JSON.parse(
            readFileSync(new URL("../package.json", import.meta.url), "utf-8")
        ) as { version: string };

        assert.match(EAC_VERSION, /^\d+\.\d+\.\d+$/);
        assert.equal(EAC_VERSION, pkg.version);
    });

    it("deve injetar eac-version e device-platform automaticamente em todas as requisições", async () => {
        let capturedHeaders: Record<string, string> = {};

        globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
            capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
            return new Response(JSON.stringify({ ok: true }), {
                status: 200,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;

        const eac = new EasyAPIConsumer({ baseURL: "https://api.example.com" });
        await eac.api.get("/ping");

        assert.equal(capturedHeaders["eac-version"], EAC_VERSION);
        assert.ok(["Phone", "Tablet", "Desktop"].includes(capturedHeaders["device-platform"]));
    });

    it("deve permitir sobrescrita manual de eac-version e device-platform", async () => {
        let capturedHeaders: Record<string, string> = {};

        globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
            capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
            return new Response(JSON.stringify({ ok: true }), {
                status: 200,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;

        const eac = new EasyAPIConsumer({ baseURL: "https://api.example.com" });
        await eac.api.get("/ping", {
            headers: {
                "eac-version": "9.9.9",
                "device-platform": "Tablet",
            },
        });

        assert.equal(capturedHeaders["eac-version"], "9.9.9");
        assert.equal(capturedHeaders["device-platform"], "Tablet");
    });

    it("getDevicePlatform deve identificar Phone, Tablet e Desktop corretamente", () => {
        const setNav = (userAgent: string, maxTouchPoints = 0) => {
            Object.defineProperty(globalThis, "navigator", {
                configurable: true,
                value: { userAgent, maxTouchPoints },
            });
        };

        setNav("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148");
        assert.equal(getDevicePlatform(), "Phone");

        setNav("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36");
        assert.equal(getDevicePlatform(), "Phone");

        setNav("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15");
        assert.equal(getDevicePlatform(), "Tablet");

        setNav("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5);
        assert.equal(getDevicePlatform(), "Tablet");

        setNav("Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 Safari/537.36");
        assert.equal(getDevicePlatform(), "Tablet");

        setNav("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36");
        assert.equal(getDevicePlatform(), "Desktop");
    });
});
