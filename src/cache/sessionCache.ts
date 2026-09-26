import { ICacheEntry } from "../interfaces/ICacheEntry.ts";

const CACHE_PREFIX = "eac:cache:";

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
 * Remove todas as entradas de cache criadas por este módulo.
 * Não afeta outros dados do SessionStorage.
 */
export function clearAllCacheEntries(): void {
    const keysToRemove: string[] = [];

    for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key?.startsWith(CACHE_PREFIX)) {
            keysToRemove.push(key);
        }
    }

    keysToRemove.forEach((key) => sessionStorage.removeItem(key));
}
