import type { DeviceType } from "./src/types/deviceType.ts";
import type { DevicePlatform } from "./src/types/devicePlatform.ts";
import type { IAuthConfig, ITokenPair, ITokenStorage } from "./src/interfaces/IAuthConfig.ts";
import type {
    ErrorInterceptorHandler,
    IErrorContext,
    IInterceptorEntry,
    IInterceptorOptions,
    IRequestConfig,
    IResponseContext,
    RequestInterceptorHandler,
    ResponseInterceptorHandler,
} from "./src/interfaces/IInterceptor.ts";
import type { InterceptorManager, InterceptorRegistry } from "./src/interceptors/InterceptorManager.ts";
import type { TokenManager } from "./src/token/TokenManager.ts";

declare module "easy-api-consumer" {
    export type {
        DeviceType,
        DevicePlatform,
        IAuthConfig,
        ITokenPair,
        ITokenStorage,
        IRequestConfig,
        IResponseContext,
        IErrorContext,
        RequestInterceptorHandler,
        ResponseInterceptorHandler,
        ErrorInterceptorHandler,
        IInterceptorOptions,
        IInterceptorEntry,
    };

    export const EAC_VERSION: string;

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
        includesDeviceType?: boolean;
        includesDeviceIpAddress?: boolean;

        /**
         * Habilita o cache da resposta no SessionStorage.
         * Não utilize em endpoints que retornam dados sensíveis (PII, tokens, dados financeiros).
         */
        useCache?: boolean;
        /** Tempo máximo de vida do cache em milissegundos (padrão: 15 000 ms) */
        maxCacheAge?: number;
        /** Política de envio de cookies/credentials nas requisições (padrão: 'same-origin') */
        credentials?: RequestCredentials;

        /** Desabilita a tentativa automática de refresh token em caso de 401 */
        skipAuthRefresh?: boolean;
        /** Invalida entradas de cache relacionadas após operações de escrita (padrão: true) */
        invalidateCacheOnMutation?: boolean;
        interceptors?: InterceptorRegistry;
        authManager?: TokenManager;
    }

    export interface ICacheEntry<T = unknown> {
        data: T;
        timestamp: number;
        maxAge: number;
    }

    export interface IApiConfig {
        baseURL: string;
        auth?: IAuthConfig;
        headers?: Record<string, string>;
        timeout?: number;
        credentials?: RequestCredentials;
    }

    export type IConfig = IApiConfig;

    export interface IApi {
        get<T = unknown>(
            path: string,
            options?: IRequestOptions
        ): Promise<T>;

        post<T = unknown>(
            path: string,
            body?: unknown,
            options?: IRequestOptions
        ): Promise<T>;

        put<T = unknown>(
            path: string,
            body?: unknown,
            options?: IRequestOptions
        ): Promise<T>;

        patch<T = unknown>(
            path: string,
            body?: unknown,
            options?: IRequestOptions
        ): Promise<T>;

        delete<T = unknown>(
            path: string,
            options?: IRequestOptions
        ): Promise<T>;
    }

    export function createApi(config: IApiConfig): IApi;
    export function createInterceptors(): InterceptorRegistry;

    export const noAuth: {
        auth: false;
    };

    export function request<T = unknown>(
        method: string,
        path: string,
        options?: IRequestOptions
    ): Promise<T>;

    export function getAuthToken(): string | null;
    export function setAuthToken(token: string): void;
    export function clearAuthToken(): void;
    export function getRefreshToken(): string | null;
    export function setRefreshToken(token: string): void;
    export function clearRefreshToken(): void;

    export function snakeToCamel(value: string): string;
    export function toCamelCase<T = unknown>(obj: T): T;
    export function toSnakeCase<T = unknown>(obj: T): T;
    export function ensureArray<T>(
        value: T | T[] | null | undefined
    ): T[];

    export function transformKeys(
        obj: unknown,
        transform: (key: string) => string
    ): unknown;

    export function getDeviceType(): DeviceType;
    export function getDeviceIpAddress(): Promise<string>;
    export function getDevicePlatform(): DevicePlatform;

    export function clearAllCacheEntries(): void;
    export function invalidateRelatedCache(url: string): void;

    export { InterceptorManager, InterceptorRegistry, TokenManager };

    export class EasyAPIConsumer {
        api: IApi;
        noAuth: typeof noAuth;
        readonly version: string;
        readonly interceptors: InterceptorRegistry;
        readonly authManager: TokenManager;

        constructor(config: IApiConfig);

        request: typeof request;

        token: {
            getAuthToken: typeof getAuthToken;
            setAuthToken: typeof setAuthToken;
            clearAuthToken: typeof clearAuthToken;
            getRefreshToken: typeof getRefreshToken;
            setRefreshToken: typeof setRefreshToken;
            clearRefreshToken: typeof clearRefreshToken;
        };

        functions: {
            snakeToCamel: typeof snakeToCamel;
            toCamelCase: typeof toCamelCase;
            toSnakeCase: typeof toSnakeCase;
            ensureArray: typeof ensureArray;
            transformKeys: typeof transformKeys;
        };

        utils: {
            getDeviceType: typeof getDeviceType;
            getDeviceIpAddress: typeof getDeviceIpAddress;
            getDevicePlatform: typeof getDevicePlatform;
        };

        cache: {
            clearAll: typeof clearAllCacheEntries;
            invalidateRelated: typeof invalidateRelatedCache;
        };
    }
}
