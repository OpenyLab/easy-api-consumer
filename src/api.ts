import { request } from "./request";
import { IApiConfig } from "./interfaces/IApiConfig";
import { IRequestOptions } from "./interfaces/IRequestOptions";

export const createApi = (config: IApiConfig) => ({
    get: <T = unknown>(path: string, options?: IRequestOptions) =>
        request<T>("GET", config.baseURL + path, options),

    post: <T = unknown>(path: string, body?: unknown, options?: IRequestOptions) =>
        request<T>("POST", config.baseURL + path, { ...options, body }),

    put: <T = unknown>(path: string, body?: unknown, options?: IRequestOptions) =>
        request<T>("PUT", config.baseURL + path, { ...options, body }),

    patch: <T = unknown>(path: string, body?: unknown, options?: IRequestOptions) =>
        request<T>("PATCH", config.baseURL + path, { ...options, body }),

    delete: <T = unknown>(path: string, options?: IRequestOptions) =>
        request<T>("DELETE", config.baseURL + path, options),
});