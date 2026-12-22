import type { IRequestOptions } from "./interfaces/IRequestOptions.ts";
import type { IRequestConfig } from "./interfaces/IInterceptor.ts";
import { toSnakeCase } from "./functions/toSnakeCase.ts";
import { clearAuthToken } from "./token/clearAuthToken.ts";
import { getAuthToken } from "./token/getAuthToken.ts";
import { AUTH_EVENTS } from "./constants.ts";
import { ApiError } from "./types/api.ts";
import { getDeviceType } from "./utils/getDeviceType.ts";
import { getDeviceIpAddress } from "./utils/getDeviceIpAddress.ts";
import { getDevicePlatform } from "./utils/getDevicePlatform.ts";
import { getCacheEntry, invalidateRelatedCache, setCacheEntry } from "./cache/sessionCache.ts";
import { EAC_VERSION } from "./version.ts";

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SAFE_RETRY_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function hasHeaderCaseInsensitive(headers: Record<string, string>, target: string): boolean {
    const lower = target.toLowerCase();
    return Object.keys(headers).some((k) => k.toLowerCase() === lower);
}

function appendQueryParams(
    url: string,
    params?: Record<string, string | number | boolean | null | undefined>
): string {
    if (!params) return url;
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
            searchParams.append(key, String(value));
        }
    }
    const query = searchParams.toString();
    if (!query) return url;
    return url.includes('?') ? `${url}&${query}` : `${url}?${query}`;
}

export async function request<T = unknown>(
    method: string,
    path: string,
    options: IRequestOptions = {}
): Promise<T> {
    const {
        headers = {},
        auth = true,
        interceptors,
        authManager,
    } = options;

    const initialHeaders: Record<string, string> = {
        // ? v1.4.1 - Opcional, mas recomendado para identificar a plataforma do dispositivo.
        ...(options.includesDevicePlatform && !hasHeaderCaseInsensitive(headers, 'device-platform')
            ? { 'device-platform': getDevicePlatform() }
            : {}),

        // ? v1.4.1 - Recomendado apenas para fins de rastreamento e análise, não deve ser usado para autenticação ou autorização.
        ...(options.showEACVersion && !hasHeaderCaseInsensitive(headers, 'eac-version')
            ? { 'eac-version': EAC_VERSION }
            : {}),

        // ! v1.4.1 - Opcional, recomendado apenas para debug e rastreamento, não deve ser usado para autenticação ou autorização.
        ...(options.ngrokSkipBrowserWarning && !hasHeaderCaseInsensitive(headers, 'ngrok-skip-browser-warning')
            ? { 'ngrok-skip-browser-warning': '1' }
            : {}),

        // ? v1.2.x
        ...(options.includesDeviceIpAddress && !hasHeaderCaseInsensitive(headers, 'device-ip-address')
            ? { 'device-ip-address': await getDeviceIpAddress() }
            : {}),

        // ? v1.2.x
        ...(options.includesDeviceType && !hasHeaderCaseInsensitive(headers, 'device-type')
            ? { 'device-type': getDeviceType() }
            : {}),

        ...headers,
    };

    const isInitialFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    if (!isInitialFormData && !hasHeaderCaseInsensitive(initialHeaders, 'content-type')) {
        initialHeaders['Content-Type'] = 'application/json';
    }

    if (auth !== false && !hasHeaderCaseInsensitive(initialHeaders, 'authorization')) {
        const token = authManager
            ? await authManager.getAccessToken()
            : getAuthToken();
        if (token) {
            initialHeaders['Authorization'] = `Bearer ${token}`;
        }
    }

    let reqConfig: IRequestConfig = {
        ...options,
        method: method.toUpperCase(),
        url: path,
        headers: initialHeaders,
    };

    try {
        // Executa Request Interceptors em ordem de registro (FIFO)
        if (interceptors) {
            for (const handler of interceptors.request.getActiveHandlers()) {
                const updated = await handler(reqConfig);
                if (updated) {
                    reqConfig = updated;
                }
            }
        }

        const {
            body,
            signal,
            timeout = 30000,
            auth: finalAuth = true,
            silent401 = false,
            camelCase = false,
            bodyAsIs = false,
            skipSlashRetry = false,
            useCache = false,
            credentials = 'same-origin',
            skipAuthRefresh = false,
            invalidateCacheOnMutation = true,
            _isAuthRetry = false,
        } = reqConfig;

        const finalUrl = appendQueryParams(reqConfig.url, reqConfig.params);
        const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

        const serializedBody =
            body != null && !isFormData
                ? JSON.stringify(
                    bodyAsIs ? body : camelCase ? body : toSnakeCase(body)
                )
                : undefined;

        const controller = new AbortController();
        const timeoutId =
            timeout > 0
                ? setTimeout(() => controller.abort(), timeout)
                : undefined;
        if (signal) {
            signal.addEventListener('abort', () => controller.abort(), { once: true });
        }
        const combinedSignal = timeout > 0 ? controller.signal : signal;

        try {
            if (useCache && reqConfig.method === 'GET') {
                const cached = getCacheEntry<T>(finalUrl);
                if (cached !== null) return cached;
            }

            const doFetch = (href: string): Promise<Response> =>
                fetch(href, {
                    method: reqConfig.method,
                    credentials,
                    headers: reqConfig.headers,
                    body: isFormData
                        ? (body as FormData)
                        : serializedBody,
                    signal: combinedSignal,
                });

            let response = await doFetch(finalUrl);

            if (
                !skipSlashRetry &&
                SAFE_RETRY_METHODS.has(reqConfig.method) &&
                (response.status === 404 || response.status === 405) &&
                reqConfig.url.startsWith('/')
            ) {
                response = await doFetch(reqConfig.url);
            }

            if (response.status === 401 && finalAuth !== false) {
                const canAutoRefresh = Boolean(
                    authManager &&
                    authManager.canRefresh() &&
                    !skipAuthRefresh &&
                    !_isAuthRetry &&
                    !authManager.isRefreshUrl(finalUrl)
                );

                if (canAutoRefresh && authManager) {
                    const newAccessToken = await authManager.refreshAccessToken();
                    return await request<T>(reqConfig.method, reqConfig.url, {
                        ...reqConfig,
                        headers: {
                            ...reqConfig.headers,
                            Authorization: `Bearer ${newAccessToken}`,
                        },
                        _isAuthRetry: true,
                    });
                }

                if (!silent401) {
                    if (authManager) {
                        await authManager.clearTokens();
                    } else {
                        clearAuthToken();
                    }
                    if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
                        window.dispatchEvent(
                            new CustomEvent(AUTH_EVENTS.UNAUTHORIZED, { detail: response })
                        );
                    }
                }
            }

            let detail: string | Record<string, unknown> | null = null;
            const contentType = response.headers.get('content-type');

            if (!response.ok) {
                if (contentType?.includes('application/json')) {
                    try {
                        const data = await response.json();
                        detail =
                            data.detail != null
                                ? data.detail
                                : data.message != null
                                    ? data.message
                                    : data;
                        if (typeof detail !== 'string' && typeof detail === 'object')
                            detail = detail as Record<string, unknown>;
                    } catch {
                        detail = await response.text();
                    }
                } else {
                    detail = await response.text();
                }

                throw new ApiError(response.status, detail, response);
            }

            let resultData: T;

            if (contentType?.includes('application/json')) {
                const data = await (response.json() as Promise<unknown>);

                if (useCache && reqConfig.method === 'GET') {
                    setCacheEntry(finalUrl, data, reqConfig.maxCacheAge ?? 15_000);
                }

                resultData = toSnakeCase(data) as T;
            } else {
                resultData = (await response.text()) as unknown as T;
            }

            if (invalidateCacheOnMutation && MUTATION_METHODS.has(reqConfig.method)) {
                invalidateRelatedCache(finalUrl);
            }

            // Executa Response Interceptors em ordem de registro (FIFO)
            if (interceptors) {
                for (const handler of interceptors.response.getActiveHandlers()) {
                    const transformed = await handler(resultData, {
                        response,
                        config: reqConfig,
                        status: response.status,
                        headers: response.headers,
                    });
                    if (transformed !== undefined) {
                        resultData = transformed as T;
                    }
                }
            }

            return resultData;
        } finally {
            if (timeoutId != null) clearTimeout(timeoutId);
        }
    } catch (error) {
        if (interceptors) {
            const errorHandlers = interceptors.error.getActiveHandlers();
            if (errorHandlers.length > 0) {
                let currentError: unknown = error;
                const errorContext = {
                    config: reqConfig,
                    response: error instanceof ApiError ? error.response : undefined,
                    status: error instanceof ApiError ? error.status : undefined,
                    retry: () => request<T>(reqConfig.method, reqConfig.url, reqConfig),
                };

                for (const handler of errorHandlers) {
                    try {
                        const recovered = await handler(currentError, errorContext);
                        if (recovered !== undefined) {
                            return recovered as T;
                        }
                    } catch (nextError) {
                        currentError = nextError;
                    }
                }

                throw currentError;
            }
        }
        throw error;
    }
}
