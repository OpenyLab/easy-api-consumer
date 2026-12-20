export interface ITokenPair {
    accessToken: string;
    refreshToken?: string;
}

export interface ITokenStorage {
    /** Recupera o access_token armazenado */
    getAccessToken: () => string | null | Promise<string | null>;
    /** Armazena o access_token */
    setAccessToken: (token: string) => void | Promise<void>;
    /** Recupera o refresh_token armazenado */
    getRefreshToken?: () => string | null | Promise<string | null>;
    /** Armazena o refresh_token */
    setRefreshToken?: (token: string) => void | Promise<void>;
    /** Remove todas as credenciais armazenadas */
    clearTokens: () => void | Promise<void>;
}

export interface IAuthConfig {
    /** Estratégia customizada de armazenamento e recuperação de tokens */
    tokenStorage?: ITokenStorage;
    /** Endpoint responsável pela renovação do access_token (relativo ao baseURL ou URL absoluta) */
    refreshEndpoint?: string;
    /** Método HTTP utilizado na requisição de refresh (padrão: 'POST') */
    refreshMethod?: string;
    /** Função customizada para executar a renovação do token */
    onRefreshToken?: (refreshToken: string) => Promise<ITokenPair | string>;
    /** Extrator customizado dos tokens a partir da resposta do refreshEndpoint */
    extractTokens?: (responseData: unknown) => ITokenPair;
    /** Callback executado quando a renovação falha ou não há refresh_token disponível */
    onAuthFailure?: (error: unknown) => void | Promise<void>;
    /** Habilita ou desabilita a renovação automática em respostas 401 (padrão: true quando refreshEndpoint ou onRefreshToken está configurado) */
    autoRefresh?: boolean;
}
