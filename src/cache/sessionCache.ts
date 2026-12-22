import type { ICacheEntry } from "../interfaces/ICacheEntry.ts";

const CACHE_PREFIX = "eac:cache:";

function hasSessionStorage(): boolean {
    return typeof sessionStorage !== "undefined";
}

/**
 * Gera a chave do cache com prefixo padronizado.
 */
function buildKey(url: string): string {
    return `${CACHE_PREFIX}${url}`;
}

/**
 * Busca um item válido no SessionStorage.
 * Retorna `null` se não existir ou estiver expirado (e remove a entrada expirada).
 */
export function getCacheEntry<T = unknown>(url: string): T | null {
    if (!hasSessionStorage()) return null;

    const key = buildKey(url);
    const raw = sessionStorage.getItem(key);

    if (!raw) return null;

    try {
        const entry: ICacheEntry<T> = JSON.parse(raw);
        const isExpired = Date.now() - entry.timestamp >= entry.maxAge;

        if (isExpired) {
            sessionStorage.removeItem(key);
            return null;
        }

        return entry.data;
    } catch {
        sessionStorage.removeItem(key);
        return null;
    }
}

/**
 * Grava um item no SessionStorage com data, timestamp e maxAge.
 */
export function setCacheEntry<T = unknown>(
    url: string,
    data: T,
    maxAge: number
): void {
    if (!hasSessionStorage()) return;

    const key = buildKey(url);

    const entry: ICacheEntry<T> = {
        data,
        timestamp: Date.now(),
        maxAge,
    };

    try {
        sessionStorage.setItem(key, JSON.stringify(entry));
    } catch {
        // SessionStorage cheio — limpa entradas do cache e tenta novamente
        clearAllCacheEntries();
        try {
            sessionStorage.setItem(key, JSON.stringify(entry));
        } catch {
            // Silencia se ainda falhar (quota excedida com dados de terceiros)
        }
    }
}

/**
 * Remove entradas de cache relacionadas a uma URL após operações de escrita
 * (`POST`, `PUT`, `PATCH`, `DELETE`).
 */
export function invalidateRelatedCache(url: string): void {
    if (!hasSessionStorage()) return;

    const cleanUrl = url.split("?")[0].replace(/\/+$/, "");
    if (!cleanUrl) return;

    // Calcula URL da coleção pai (ex: /users/123 -> /users), preservando a raiz/origem
    let parentUrl: string | null = null;
    const withoutProtocol = cleanUrl.replace(/^https?:\/\/[^/]+/i, "");
    const segments = withoutProtocol.split("/").filter(Boolean);
    if (segments.length > 1) {
        const lastSlash = cleanUrl.lastIndexOf("/");
        if (lastSlash > 0) {
            parentUrl = cleanUrl.slice(0, lastSlash);
        }
    }

    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (!key?.startsWith(CACHE_PREFIX)) continue;

        const cachedUrl = key.slice(CACHE_PREFIX.length).split("?")[0].replace(/\/+$/, "");
        const matchesExact = cachedUrl === cleanUrl;
        const matchesChild = cachedUrl.startsWith(`${cleanUrl}/`);
        const matchesParent = parentUrl !== null && cachedUrl === parentUrl;

        if (matchesExact || matchesChild || matchesParent) {
            keysToRemove.push(key);
        }
    }

    keysToRemove.forEach((key) => sessionStorage.removeItem(key));
}

/**
 * Remove todas as entradas de cache criadas por este módulo.
 * Não afeta outros dados do SessionStorage.
 */
export function clearAllCacheEntries(): void {
    if (!hasSessionStorage()) return;

    const keysToRemove: string[] = [];

    for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key?.startsWith(CACHE_PREFIX)) {
            keysToRemove.push(key);
        }
    }

    keysToRemove.forEach((key) => sessionStorage.removeItem(key));
}
