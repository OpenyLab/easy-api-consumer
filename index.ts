import { createApi } from "./src/api.ts";
import { request as baseRequest } from "./src/request.ts";
import { noAuth } from "./src/noAuth.ts";

import { getAuthToken } from "./src/token/getAuthToken.ts";
import { setAuthToken } from "./src/token/setAuthToken.ts";
import { clearAuthToken } from "./src/token/clearAuthToken.ts";
import {
    getRefreshToken,
    setRefreshToken,
    clearRefreshToken,
} from "./src/token/refreshToken.ts";
import { TokenManager } from "./src/token/TokenManager.ts";

import { InterceptorManager, InterceptorRegistry, createInterceptors } from "./src/interceptors/InterceptorManager.ts";

import { snakeToCamel } from "./src/functions/snakeToCamel.ts";
import { toCamelCase } from "./src/functions/toCamelCase.ts";
import { toSnakeCase } from "./src/functions/toSnakeCase.ts";
import { ensureArray } from "./src/functions/ensureArray.ts";
import { transformKeys } from "./src/functions/transformKeys.ts";

import { getDeviceType } from "./src/utils/getDeviceType.ts";
import { getDeviceIpAddress } from "./src/utils/getDeviceIpAddress.ts";
import { getDevicePlatform } from "./src/utils/getDevicePlatform.ts";
import { clearAllCacheEntries, invalidateRelatedCache } from "./src/cache/sessionCache.ts";
import { ApiError } from "./src/types/api.ts";
import { EAC_VERSION } from "./src/version.ts";
import type { IApiConfig } from "./src/interfaces/IApiConfig.ts";
import type { IRequestOptions } from "./src/interfaces/IRequestOptions.ts";

export {
    createApi,
    baseRequest as request,
    noAuth,
    getAuthToken,
    setAuthToken,
    clearAuthToken,
    getRefreshToken,
    setRefreshToken,
    clearRefreshToken,
    TokenManager,
    InterceptorManager,
    InterceptorRegistry,
    createInterceptors,
    snakeToCamel,
    toCamelCase,
    toSnakeCase,
    ensureArray,
    transformKeys,
    getDeviceType,
    getDeviceIpAddress,
    getDevicePlatform,
    clearAllCacheEntries,
    invalidateRelatedCache,
    ApiError,
    EAC_VERSION,
};

export class EasyAPIConsumer {
    api;
    noAuth = noAuth;
    readonly version = EAC_VERSION;
    readonly interceptors: InterceptorRegistry;
    readonly authManager: TokenManager;

    constructor(config: IApiConfig) {
        this.interceptors = new InterceptorRegistry();
        this.authManager = new TokenManager(config.baseURL, config.auth);
        this.api = createApi(config, {
            interceptors: this.interceptors,
            authManager: this.authManager,
        });
    }

    request = <T = unknown>(
        method: string,
        path: string,
        options: IRequestOptions = {}
    ): Promise<T> =>
        baseRequest<T>(method, path, {
            interceptors: this.interceptors,
            authManager: this.authManager,
            ...options,
        });

    token = {
        getAuthToken,
        setAuthToken,
        clearAuthToken,
        getRefreshToken,
        setRefreshToken,
        clearRefreshToken,
    };

    functions = {
        snakeToCamel,
        toCamelCase,
        toSnakeCase,
        ensureArray,
        transformKeys,
    };

    utils = {
        getDeviceType,
        getDeviceIpAddress,
        getDevicePlatform,
    };

    cache = {
        clearAll: clearAllCacheEntries,
        invalidateRelated: invalidateRelatedCache,
    };
}
