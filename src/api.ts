import { request } from "./request.ts";
import type { IApiConfig } from "./interfaces/IApiConfig.ts";
import type { IRequestOptions } from "./interfaces/IRequestOptions.ts";
import type { InterceptorRegistry } from "./interceptors/InterceptorManager.ts";
import type { TokenManager } from "./token/TokenManager.ts";

export interface ICreateApiContext {
    interceptors?: InterceptorRegistry;
    authManager?: TokenManager;
}

export const createApi = (config: IApiConfig, context: ICreateApiContext = {}) => {
    const mergeOptions = (options?: IRequestOptions): IRequestOptions => ({
        ...(config.timeout !== undefined ? { timeout: config.timeout } : {}),
        ...(config.credentials !== undefined ? { credentials: config.credentials } : {}),
        ...options,
        headers: {
            ...(config.headers ?? {}),
            ...(options?.headers ?? {}),
        },
        interceptors: options?.interceptors ?? context.interceptors,
        authManager: options?.authManager ?? context.authManager,
    });

    return {
        get: <T = unknown>(path: string, options?: IRequestOptions) =>
            request<T>("GET", config.baseURL + path, mergeOptions(options)),

        post: <T = unknown>(path: string, body?: unknown, options?: IRequestOptions) =>
            request<T>("POST", config.baseURL + path, mergeOptions({ ...options, body })),

        put: <T = unknown>(path: string, body?: unknown, options?: IRequestOptions) =>
            request<T>("PUT", config.baseURL + path, mergeOptions({ ...options, body })),

        patch: <T = unknown>(path: string, body?: unknown, options?: IRequestOptions) =>
            request<T>("PATCH", config.baseURL + path, mergeOptions({ ...options, body })),

        delete: <T = unknown>(path: string, options?: IRequestOptions) =>
            request<T>("DELETE", config.baseURL + path, mergeOptions(options)),
    };
};
