import { AUTH_EVENTS } from "../constants.ts";
import type { IAuthConfig, ITokenPair, ITokenStorage } from "../interfaces/IAuthConfig.ts";
import { ApiError } from "../types/api.ts";
import { getDevicePlatform } from "../utils/getDevicePlatform.ts";
import { EAC_VERSION } from "../version.ts";
import { clearAuthToken } from "./clearAuthToken.ts";
import { getAuthToken } from "./getAuthToken.ts";
import { clearRefreshToken, getRefreshToken, setRefreshToken } from "./refreshToken.ts";
import { setAuthToken } from "./setAuthToken.ts";

const defaultTokenStorage: ITokenStorage = {
    getAccessToken: () => getAuthToken(),
    setAccessToken: (token: string) => setAuthToken(token),
    getRefreshToken: () => getRefreshToken(),
    setRefreshToken: (token: string) => setRefreshToken(token),
    clearTokens: () => {
        clearAuthToken();
        clearRefreshToken();
    },
};

function joinUrl(baseURL: string, endpoint: string): string {
    if (/^https?:\/\//i.test(endpoint)) return endpoint;
    const cleanBase = baseURL.replace(/\/+$/, '');
    const cleanEndpoint = endpoint.replace(/^\/+/, '');
    return cleanBase ? `${cleanBase}/${cleanEndpoint}` : endpoint;
}

function defaultExtractTokens(data: unknown): ITokenPair {
    if (!data || typeof data !== 'object') {
        return { accessToken: '' };
    }
    const record = data as Record<string, unknown>;
    const nested =
        record.data && typeof record.data === 'object'
            ? (record.data as Record<string, unknown>)
            : record;

    const accessToken =
        typeof nested.access_token === 'string'
            ? nested.access_token
            : typeof nested.accessToken === 'string'
                ? nested.accessToken
                : '';

    const refreshToken =
        typeof nested.refresh_token === 'string'
            ? nested.refresh_token
            : typeof nested.refreshToken === 'string'
                ? nested.refreshToken
                : undefined;

    return { accessToken, refreshToken };
}

function dispatchUnauthorizedEvent(detail: unknown): void {
    if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
        window.dispatchEvent(new CustomEvent(AUTH_EVENTS.UNAUTHORIZED, { detail }));
    }
}

/**
 * Gerenciador centralizado de credenciais (`access_token` e `refresh_token`)
 * com controle de concorrência para renovação automática de tokens.
 */
export class TokenManager {
    private readonly baseURL: string;
    private readonly config: IAuthConfig;
    private readonly storage: ITokenStorage;
    private refreshPromise: Promise<string> | null = null;

    constructor(baseURL = '', config: IAuthConfig = {}) {
        this.baseURL = baseURL;
        this.config = config;
        this.storage = config.tokenStorage ?? defaultTokenStorage;
    }

    async getAccessToken(): Promise<string | null> {
        return await this.storage.getAccessToken();
    }

    async setAccessToken(token: string): Promise<void> {
        await this.storage.setAccessToken(token);
    }

    async getRefreshToken(): Promise<string | null> {
        if (!this.storage.getRefreshToken) return null;
        return await this.storage.getRefreshToken();
    }

    async setRefreshToken(token: string): Promise<void> {
        if (this.storage.setRefreshToken) {
            await this.storage.setRefreshToken(token);
        }
    }

    async setTokens(tokens: ITokenPair): Promise<void> {
        await this.storage.setAccessToken(tokens.accessToken);
        if (tokens.refreshToken && this.storage.setRefreshToken) {
            await this.storage.setRefreshToken(tokens.refreshToken);
        }
    }

    async clearTokens(): Promise<void> {
        await this.storage.clearTokens();
    }

    /**
     * Indica se o refresh automático está habilitado e configurado.
     */
    canRefresh(): boolean {
        const autoRefresh = this.config.autoRefresh ?? true;
        return autoRefresh && Boolean(this.config.refreshEndpoint || this.config.onRefreshToken);
    }

    /**
     * Verifica se a URL corresponde ao endpoint de refresh para evitar auto-interceptação e loops.
     */
    isRefreshUrl(url: string): boolean {
        if (!this.config.refreshEndpoint) return false;
        const resolvedRefreshUrl = joinUrl(this.baseURL, this.config.refreshEndpoint);
        const cleanTarget = url.split('?')[0].replace(/\/+$/, '');
        const cleanRefresh = resolvedRefreshUrl.split('?')[0].replace(/\/+$/, '');
        return cleanTarget === cleanRefresh || cleanTarget.endsWith(this.config.refreshEndpoint);
    }

    /**
     * Executa a renovação do `access_token` garantindo que requisições simultâneas
     * compartilhem a mesma Promise de refresh.
     */
    async refreshAccessToken(): Promise<string> {
        if (this.refreshPromise) {
            return this.refreshPromise;
        }

        this.refreshPromise = this.executeRefresh().finally(() => {
            this.refreshPromise = null;
        });

        return this.refreshPromise;
    }

    async handleAuthFailure(error: unknown): Promise<void> {
        await this.clearTokens();
        if (this.config.onAuthFailure) {
            await this.config.onAuthFailure(error);
        }
        dispatchUnauthorizedEvent(error);
    }

    private async executeRefresh(): Promise<string> {
        try {
            const refreshToken = await this.getRefreshToken();
            if (!refreshToken) {
                throw new Error('Refresh token não disponível.');
            }

            let tokenPair: ITokenPair;

            if (this.config.onRefreshToken) {
                const result = await this.config.onRefreshToken(refreshToken);
                tokenPair = typeof result === 'string' ? { accessToken: result } : result;
            } else if (this.config.refreshEndpoint) {
                const refreshUrl = joinUrl(this.baseURL, this.config.refreshEndpoint);
                const response = await fetch(refreshUrl, {
                    method: this.config.refreshMethod ?? 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'api-consumer': 'Easy-API-Consumer',
                        'device-platform': getDevicePlatform(),
                        'eac-version': EAC_VERSION,
                    },
                    body: JSON.stringify({ refresh_token: refreshToken }),
                });

                if (!response.ok) {
                    const detail = await response.text().catch(() => null);
                    throw new ApiError(response.status, detail, response);
                }

                const data: unknown = await response.json();
                tokenPair = this.config.extractTokens
                    ? this.config.extractTokens(data)
                    : defaultExtractTokens(data);
            } else {
                throw new Error('Nenhum endpoint ou handler de refresh token configurado.');
            }

            if (!tokenPair.accessToken) {
                throw new Error('Access token inválido retornado na renovação.');
            }

            await this.setTokens(tokenPair);
            return tokenPair.accessToken;
        } catch (error) {
            await this.handleAuthFailure(error);
            throw error;
        }
    }
}
