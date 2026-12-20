# Notas de Atualização — Versão 1.4.0 (`UPDATE_1_4.md`)

Este documento apresenta as novidades, decisões arquiteturais, interfaces públicas e guia de migração da versão **1.4.0** da biblioteca `easy-api-consumer` (EAC).

---

## Sumário Executivo

A versão **1.4.0** evolui a arquitetura do EAC com quatro pilares principais:
1. **Sistema de Interceptors (`request`, `response`, `error`):** Pipeline extensível com registro múltiplo, ordem previsível (FIFO), ativação/desativação dinâmica (`enable`/`disable`) e remoção (`eject`/`remove`).
2. **Refresh Token Automático com Controle de Concorrência:** Detecção de `401 Unauthorized`, fila única de renovação (`refreshPromise`) para requisições simultâneas, reexecução automática com novo `access_token` e prevenção contra loops infinitos.
3. **Gerenciamento Centralizado de Tokens (`TokenManager` e `ITokenStorage`):** Desacoplamento da estratégia de persistência, suporte a `access_token` e `refresh_token`, injeção automática de `Authorization: Bearer {access_token}` e opt-out por requisição (`noAuth` / `auth: false`).
4. **Injeção Automática de Headers (`device-platform` e `eac-version`) + Invalidação Inteligente de Cache:** Identificação de plataforma (`Phone` | `Tablet` | `Desktop`), versão centralizada (`EAC_VERSION` sincronizada com `package.json`) e invalidação automática de cache em mutações (`POST`, `PUT`, `PATCH`, `DELETE`).

---

## 1. Sistema de Interceptors

Cada instância de `EasyAPIConsumer` possui seu próprio registro isolado em `eac.interceptors`, com três canais:
- `eac.interceptors.request`: executados antes do envio da requisição, em ordem FIFO. Permitem alterar `headers`, `params`, `body` e demais propriedades de `IRequestConfig`.
- `eac.interceptors.response`: executados após o sucesso da requisição, em ordem FIFO. Recebem `(data, context)` e podem transformar o payload retornado.
- `eac.interceptors.error`: executados em caso de erro HTTP ou falha de rede/refresh. Recebem `(error, context)` com acesso a `context.retry()`. Se retornarem `undefined`, a propagação do erro continua; se retornarem um valor definido, recuperam o fluxo; se lançarem outro erro, substituem o erro propagado.

Métodos disponíveis em cada `InterceptorManager`:
- `use(handler, options?) => number`
- `eject(id)` / `remove(id) => boolean`
- `enable(id)` / `disable(id) => boolean`
- `isEnabled(id) => boolean`
- `clear() => void`

---

## 2. Gerenciamento de Tokens e Refresh Token Automático

### 2.1 Configuração (`IApiConfig.auth` / `IAuthConfig`)
```typescript
export interface IAuthConfig {
    tokenStorage?: ITokenStorage;
    refreshEndpoint?: string;
    refreshMethod?: string; // padrão: 'POST'
    onRefreshToken?: (refreshToken: string) => Promise<ITokenPair | string>;
    extractTokens?: (responseData: unknown) => ITokenPair;
    onAuthFailure?: (error: unknown) => void | Promise<void>;
    autoRefresh?: boolean; // padrão: true quando refreshEndpoint ou onRefreshToken está definido
}
```

### 2.2 Fluxo de Concorrência e Prevenção de Loops
1. A primeira requisição que recebe `401` inicia `authManager.refreshAccessToken()`.
2. Requisições simultâneas que também recebem `401` aguardam a mesma `Promise` de renovação (apenas 1 chamada ao endpoint de refresh).
3. Após sucesso, todas as requisições pendentes são reexecutadas com o novo `access_token` e a flag interna `_isAuthRetry: true`.
4. Em caso de falha no refresh, os tokens são limpos, `onAuthFailure` é invocado, o evento `auth:unauthorized` é disparado (em ambiente browser) e todas as requisições pendentes recebem o erro.
5. O endpoint de refresh (`isRefreshUrl`) não intercepta a si mesmo, e uma requisição já reexecutada (`_isAuthRetry: true`) ou marcada com `skipAuthRefresh: true` não dispara novo refresh.

---

## 3. Headers Automáticos

- **`device-platform`:** Injetado automaticamente com os valores `'Phone'`, `'Tablet'` ou `'Desktop'` via `getDevicePlatform()`.
- **`eac-version`:** Injetado automaticamente a partir da constante centralizada `EAC_VERSION` (`'1.4.0'`), no formato `MAJOR.MINOR.PATCH`.
- Ambos permitem sobrescrita manual via `options.headers`.

---

## 4. Invalidação de Cache em Mutações e Compatibilidade Node.js

- Operações `POST`, `PUT`, `PATCH` e `DELETE` invalidam automaticamente entradas relacionadas no `sessionStorage` (`invalidateCacheOnMutation: true` por padrão).
- Adicionadas guardas para `window`, `localStorage`, `sessionStorage`, `navigator` e `CustomEvent`, tornando o EAC compatível com Node.js (v24+ ESM) e SSR.

---

## 5. Compatibilidade e Breaking Changes

- **Retrocompatibilidade:** A API pública existente (`EasyAPIConsumer`, `createApi`, `request`, `noAuth`, `token.*`, `functions.*`, `utils.*`, `cache.clearAll`) foi integralmente preservada.
- **Alterações potencialmente incompatíveis:**
  - `IApiConfig.baseURL` agora é obrigatório na assinatura de `createApi` e `EasyAPIConsumer` (compatível com o uso padrão).
  - Todas as requisições passam a enviar os headers `device-platform` e `eac-version` por padrão; caso seu backend possua validação estrita de CORS (`Access-Control-Allow-Headers`), inclua esses dois headers na lista permitida do servidor.
