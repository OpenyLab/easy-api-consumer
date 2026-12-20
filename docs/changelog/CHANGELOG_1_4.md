# Changelog — Versão 1.4.0 (`CHANGELOG_1_4.md`)

Todas as mudanças notáveis da versão **1.4.0** estão documentadas neste arquivo.

## [1.4.0] - 2026-12-20

### Adicionado
- **Sistema de Interceptors (`src/interceptors/InterceptorManager.ts`):**
  - Suporte a interceptors de `request`, `response` e `error` em ordem previsível (FIFO).
  - Métodos `use`, `eject`/`remove`, `enable`, `disable`, `isEnabled` e `clear`.
  - Suporte a `params` (query string) em `IRequestOptions` e `IRequestConfig`.
- **Refresh Token Automático e Controle de Concorrência (`src/token/TokenManager.ts`):**
  - Detecção automática de `401 Unauthorized` com renovação via `refreshEndpoint` ou `onRefreshToken`.
  - Fila única (`refreshPromise`) para evitar múltiplas chamadas simultâneas ao endpoint de refresh.
  - Reexecução automática das requisições pendentes após renovação bem-sucedida.
  - Prevenção contra loops infinitos (`_isAuthRetry`, `skipAuthRefresh`, `isRefreshUrl`).
  - Limpeza de sessão e execução de `onAuthFailure` / `auth:unauthorized` em caso de falha.
- **Gerenciamento Desacoplado de Tokens (`src/interfaces/IAuthConfig.ts`, `src/token/refreshToken.ts`):**
  - Interface `ITokenStorage` para estratégias customizadas de armazenamento.
  - Funções utilitárias `getRefreshToken`, `setRefreshToken` e `clearRefreshToken`.
- **Headers Automáticos:**
  - `device-platform` (`Phone` | `Tablet` | `Desktop`) via `getDevicePlatform()` (`src/utils/getDevicePlatform.ts`).
  - `eac-version` (`1.4.0`) centralizada em `src/version.ts` (`EAC_VERSION`).
- **Cache Inteligente:**
  - Função `invalidateRelatedCache` em `src/cache/sessionCache.ts` para invalidar cache relacionado após `POST`, `PUT`, `PATCH` e `DELETE`.
- **Testes Automatizados (`tests/`):**
  - Suíte completa cobrindo interceptors, refresh token, concorrência, prevenção de loops, headers automáticos, cache e utilitários.

### Alterado
- `package.json`: versão atualizada para `1.4.0` e script `test` configurado com `node --test tests/*.test.ts`.
- `.npmignore`: adicionados `docs`, `tests`, `*.test.ts`, `tsconfig.json` e `.vscode` para não serem publicados no NPM.
- `src/request.ts` e `src/api.ts`: integrados com `InterceptorRegistry`, `TokenManager`, headers automáticos, query `params` e invalidação de cache.
- `src/types/api.ts`, `src/functions/toSnakeCase.ts`, `src/functions/toCamelCase.ts`, `src/token/*.ts` e `src/utils/getDeviceType.ts`: compatibilidade plena com Node.js ESM nativo e ambientes sem DOM (`window`/`navigator`/`sessionStorage` indefinidos).
- `index.ts` e `index.d.ts`: exportação e tipagem estrita de todos os novos módulos, interfaces e utilitários.
