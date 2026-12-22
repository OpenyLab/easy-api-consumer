import type { IRequestOptions } from "./IRequestOptions.ts";

export interface IRequestConfig extends IRequestOptions {
    method: string;
    url: string;
    headers: Record<string, string>;
    params?: Record<string, string | number | boolean | null | undefined>;
}

export interface IResponseContext {
    response: Response;
    config: IRequestConfig;
    status: number;
    headers: Headers;
}

export interface IErrorContext {
    config: IRequestConfig;
    response?: Response;
    status?: number;
    retry: () => Promise<unknown>;
}

export type RequestInterceptorHandler = (
    config: IRequestConfig
) => IRequestConfig | void | Promise<IRequestConfig | void>;

export type ResponseInterceptorHandler<T = unknown> = (
    data: T,
    context: IResponseContext
) => T | void | Promise<T | void>;

export type ErrorInterceptorHandler = (
    error: unknown,
    context: IErrorContext
) => unknown | Promise<unknown>;

export interface IInterceptorOptions {
    /** Define se o interceptor inicia ativo (padrão: true) */
    enabled?: boolean;
}

export interface IInterceptorEntry<THandler> {
    id: number;
    handler: THandler;
    enabled: boolean;
}
