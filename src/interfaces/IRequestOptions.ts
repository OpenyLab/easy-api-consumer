import type { InterceptorRegistry } from "../interceptors/InterceptorManager.ts";
import type { TokenManager } from "../token/TokenManager.ts";

export interface IRequestOptions {
    body?: unknown;
    headers?: Record<string, string>;
    params?: Record<string, string | number | boolean | null | undefined>;
    signal?: AbortSignal;
    timeout?: number;
    auth?: boolean;
    silent401?: boolean;
    camelCase?: boolean;
    bodyAsIs?: boolean;
    skipSlashRetry?: boolean;

    // ? v1.2.x
    includesDeviceType?: boolean; // device-type Headers
    includesDeviceIpAddress?: boolean; // device-ip-address Headers

    // ? v1.3.x - CACHE Storage (SessionStorage — limpo ao fechar a aba)
    /**
     * Habilita o cache da resposta no SessionStorage.
     * Não utilize em endpoints que retornam dados sensíveis (PII, tokens, dados financeiros).
    */
    useCache?: boolean;
    /** Tempo máximo de vida do cache em milissegundos (padrão: 15 000 ms) */
    maxCacheAge?: number;

    // ? v1.3.x - Security
    /** Política de envio de cookies/credentials nas requisições (padrão: 'same-origin') */
    credentials?: RequestCredentials;

    // ? v1.4.x — Interceptors, Refresh Token & Cache Invalidation
    /** Desabilita a tentativa automática de refresh token em caso de 401 */
    skipAuthRefresh?: boolean;
    /** Invalida entradas de cache relacionadas após operações de escrita (POST, PUT, PATCH, DELETE). Padrão: true */
    invalidateCacheOnMutation?: boolean;
    /** Registro de interceptors associado à requisição */
    interceptors?: InterceptorRegistry;
    /** Gerenciador de tokens associado à requisição */
    authManager?: TokenManager;
    /** @internal Controle interno para evitar loops infinitos de retry após refresh */
    _isAuthRetry?: boolean;

    // ? v1.4.1
    showEACVersion?: boolean;
    ngrokSkipBrowserWarning?: boolean;
    includesDevicePlatform?: boolean; // device-platform Headers
}
