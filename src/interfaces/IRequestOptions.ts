export interface IRequestOptions {
    body?: unknown;
    headers?: Record<string, string>;
    signal?: AbortSignal;
    timeout?: number;
    auth?: boolean;
    silent401?: boolean;
    camelCase?: boolean;
    bodyAsIs?: boolean;
    skipSlashRetry?: boolean;

    // Impl new 1.2 headers
    includesDeviceType?: boolean; // device-type Headers
    includesDeviceIpAddress?: boolean; // device-ip-address Headers

    // Impl CACHE Storage 1.3 (SessionStorage — limpo ao fechar a aba)
    /**
     * Habilita o cache da resposta no SessionStorage.
     * Não utilize em endpoints que retornam dados sensíveis (PII, tokens, dados financeiros).
     */
    useCache?: boolean;
    /** Tempo máximo de vida do cache em milissegundos (padrão: 15 000 ms) */
    maxCacheAge?: number;

    // Impl Security 1.3
    /** Política de envio de cookies/credentials nas requisições (padrão: 'same-origin') */
    credentials?: RequestCredentials;
}
