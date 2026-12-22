import type { IAuthConfig } from "./IAuthConfig.ts";

export interface IApiConfig {
    baseURL: string;
    /** Configurações de autenticação, armazenamento e refresh automático de tokens */
    auth?: IAuthConfig;
    /** Headers padrão aplicados a todas as requisições desta instância */
    headers?: Record<string, string>;
    /** Timeout padrão em milissegundos (padrão: 30000) */
    timeout?: number;
    /** Política padrão de credenciais (padrão: 'same-origin') */
    credentials?: RequestCredentials;
}
