# Exemplos Práticos — EAC 1.4.0 (`EXAMPLE_1_4.md`)

Este guia reúne exemplos práticos de uso das funcionalidades introduzidas na versão **1.4.0** do `easy-api-consumer`.

---

## 1. Instância Completa com Refresh Token Automático e Storage Customizado

```typescript
import { EasyAPIConsumer, type ITokenStorage } from "easy-api-consumer";

// Exemplo de storage em memória (ideal para Node.js, SSR ou testes)
let accessToken: string | null = "token-inicial";
let refreshToken: string | null = "refresh-inicial";

const memoryStorage: ITokenStorage = {
    getAccessToken: () => accessToken,
    setAccessToken: (token) => {
        accessToken = token;
    },
    getRefreshToken: () => refreshToken,
    setRefreshToken: (token) => {
        refreshToken = token;
    },
    clearTokens: () => {
        accessToken = null;
        refreshToken = null;
    },
};

const eac = new EasyAPIConsumer({
    baseURL: "https://api.exemplo.com",
    auth: {
        tokenStorage: memoryStorage,
        refreshEndpoint: "/auth/refresh",
        onAuthFailure: () => {
            console.warn("Sessão expirada. Redirecionando para login...");
        },
    },
});

// Requisição autenticada (injeta Authorization, device-platform e eac-version)
const profile = await eac.api.get("/me");

// Requisição pública sem token
const health = await eac.api.get("/health", eac.noAuth);
```

---

## 2. Usando `onRefreshToken` Customizado

```typescript
const eac = new EasyAPIConsumer({
    baseURL: "https://api.exemplo.com",
    auth: {
        onRefreshToken: async (currentRefreshToken) => {
            const res = await fetch("https://auth.exemplo.com/oauth/token", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    grant_type: "refresh_token",
                    refresh_token: currentRefreshToken,
                }),
            });
            const data = await res.json();
            return {
                accessToken: data.access_token,
                refreshToken: data.refresh_token,
            };
        },
    },
});
```

---

## 3. Interceptors de Request, Response e Error

```typescript
import { EasyAPIConsumer, ApiError } from "easy-api-consumer";

const eac = new EasyAPIConsumer({ baseURL: "https://api.exemplo.com" });

// Request Interceptor: adiciona header de rastreio e query param padrão
const traceId = eac.interceptors.request.use((config) => {
    config.headers["x-request-id"] = crypto.randomUUID();
    config.params = { ...config.params, locale: "pt-BR" };
    return config;
});

// Response Interceptor: normaliza ou enriquece dados recebidos
eac.interceptors.response.use((data, context) => {
    console.log(`Status ${context.status} em ${context.config.url}`);
    return data;
});

// Error Interceptor: centraliza logs de erro sem engolir a exceção
eac.interceptors.error.use((error, context) => {
    if (error instanceof ApiError) {
        console.error(`[HTTP ${error.status}] ${context.config.url}:`, error.detail);
    }
    // Retornar undefined mantém a propagação do erro para o chamador
});

// Desativar temporariamente ou remover um interceptor
eac.interceptors.request.disable(traceId);
eac.interceptors.request.enable(traceId);
eac.interceptors.request.eject(traceId);
```

---

## 4. Sobrescrevendo Headers Automáticos e Usando Cache com Invalidação

```typescript
// Sobrescrita manual de device-platform e eac-version
await eac.api.get("/metrics", {
    headers: {
        "device-platform": "Tablet",
        "eac-version": "1.4.0",
    },
});

// Cache automático em GET e invalidação automática após POST
const users = await eac.api.get("/users", { useCache: true, maxCacheAge: 30_000 });
await eac.api.post("/users", { name: "Maria" }); // Invalida cache de /users automaticamente
```
