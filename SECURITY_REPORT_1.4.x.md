# Relatório de Auditoria de Segurança e Análise Técnica — `easy-api-consumer`

**Data da Auditoria:** 21/12/2026  
**Versão Analisada:** `1.4.0` (`package.json`)  
**Escopo:** Inspeção estática integral do código-fonte, configurações, testes e dependências (sem alteração de arquivos do projeto).  
> **Status:** Em andamento.  
> **Previsão:** v1.4.2 - v1.4.3.  

---

## 1. Resumo Executivo

O projeto **`easy-api-consumer`** é uma biblioteca TypeScript/ESM voltada para consumo de APIs HTTP com suporte a gerenciamento de tokens (`access_token` e `refresh_token`), cache em `sessionStorage`, interceptors e utilitários de transformação de dados e detecção de dispositivo.

A auditoria analisou **100% dos arquivos de código-fonte (`src/`), pontos de entrada (`index.ts`, `index.d.ts`), suíte de testes (`tests/`) e arquivos de configuração/CI**. Embora a biblioteca não apresente vulnerabilidades clássicas de backend (como SQL Injection ou RCE direto, por ser um cliente HTTP), foram identificadas **9 vulnerabilidades/riscos de segurança** (sendo **2 High / P1**, **3 Medium / P2**, **3 Low / P3** e **1 Informational / P4**), **10 erros técnicos de qualidade/lógica/tipagem** e **6 gargalos de desempenho e estabilidade**.

Os riscos mais críticos concentram-se em:
1. **Exposição de credenciais via `localStorage` por padrão (`P1`)**: `access_token` e `refresh_token` são armazenados em `localStorage`, ficando expostos a qualquer script executado na origem (XSS).
2. **Ausência de validação de origem e protocolo antes de enviar `Authorization: Bearer` (`P1`)**: tokens e credenciais podem ser enviados para URLs absolutas arbitrárias ou conexões HTTP sem TLS.
3. **Cache em `sessionStorage` sem isolamento de sessão (`P2`)** e **validação insuficiente de URLs/caminhos (`P2`)**.
4. **Erro de lógica confirmado na desserialização JSON (`ERR-01`)**: `src/request.ts` aplica `toSnakeCase(data)` na resposta JSON em vez de `toCamelCase(data)` e apresenta comportamento divergente entre *cache hit* e *cache miss*.

---

## 2. Escopo e Metodologia da Auditoria

### 2.1. Metodologia
- **Inspeção estática manual**: leitura linha a linha de todos os módulos em `src/`, `index.ts`, `index.d.ts`, `package.json`, `package-lock.json`, `.npmrc`, `.npmignore`, `SECURITY.md` e `.github/`.
- **Execução controlada de testes e auditoria de dependências**:
  - `node --test tests/*.test.ts` (15/15 testes passando em Node.js `v24.20.0`).
  - `npm.cmd audit --json` (0 vulnerabilidades reportadas no lockfile atual).
- **Critério de evidência**: todas as ocorrências listadas neste relatório foram verificadas diretamente no código-fonte. Nenhum comportamento foi presumido sem evidência, e cenários sem aplicabilidade arquitetural (ex.: SQL Injection em cliente HTTP sem banco de dados) foram explicitamente descartados.

### 2.2. Superfícies Não Aplicáveis
Por se tratar de uma biblioteca cliente HTTP (sem servidor HTTP próprio, motor de templates HTML ou banco de dados), vulnerabilidades exclusivamente server-side como SQL Injection, CSRF server-side e exposição de stack traces de servidor não se aplicam diretamente ao código da biblioteca — cabendo apenas a análise de como o cliente envia credenciais (`credentials`, `Authorization`) e trata respostas.

---

## 3. Tecnologias e Componentes Analisados

| Componente | Arquivos | Responsabilidade |
|---|---|---|
| Núcleo HTTP | `src/request.ts`, `src/api.ts`, `src/noAuth.ts`, `src/types/api.ts` | Execução de `fetch`, headers, timeout, retry, tratamento de erros (`ApiError`) |
| Autenticação e Tokens | `src/token/TokenManager.ts`, `getAuthToken.ts`, `setAuthToken.ts`, `clearAuthToken.ts`, `refreshToken.ts` | Armazenamento de tokens, fila de refresh 401 e eventos `auth:unauthorized` |
| Cache de Sessão | `src/cache/sessionCache.ts`, `src/interfaces/ICacheEntry.ts` | Cache de `GET` em `sessionStorage` e invalidação em mutações |
| Interceptors | `src/interceptors/InterceptorManager.ts`, `src/interfaces/IInterceptor.ts` | Registro e execução FIFO de handlers de request, response e error |
| Transformação de Dados | `src/functions/transformKeys.ts`, `toCamelCase.ts`, `toSnakeCase.ts`, `camelToSnake.ts`, `snakeToCamel.ts`, `ensureArray.ts` | Conversão de chaves de objetos e proteção contra prototype pollution |
| Utilitários de Dispositivo | `src/utils/getDeviceIpAddress.ts`, `getDevicePlatform.ts`, `getDeviceType.ts` | Identificação de plataforma/SO e consulta externa de IP (`api.ipify.org`) |
| Configuração e Empacotamento | `package.json`, `package-lock.json`, `.npmrc`, `.npmignore`, `index.ts`, `index.d.ts`, `SECURITY.md`, `.github/` | Metadados, tipos, dependências e automação CI |

---

## 4. Resumo Quantitativo dos Problemas Encontrados

| Categoria | P0 (Critical) | P1 (High) | P2 (Medium) | P3 (Low) | P4 (Info) | Total |
|---|---|---|---|---|---|---|
| **Vulnerabilidades de Segurança** | 0 | 2 | 3 | 3 | 1 | **9** |
| **Erros Técnicos (Código/Tipo/Config)** | — | — | — | — | — | **10** |
| **Problemas de Desempenho e Estabilidade** | — | — | — | — | — | **6** |

---

## 5. Vulnerabilidades de Segurança

### VULN-01 — Armazenamento padrão de `access_token` e `refresh_token` em `localStorage`
- **Identificação:** `VULN-01` | **Categoria:** Vazamento de credenciais e tokens / Session Hijacking | **Criticidade:** `P1 (High)`
- **Localização:** `src/token/TokenManager.ts` (`defaultTokenStorage`, L11-19), `src/token/getAuthToken.ts` (L3-9), `src/token/setAuthToken.ts` (L7-10), `src/token/clearAuthToken.ts` (L3-6), `src/token/refreshToken.ts` (L3-20).
- **Descrição técnica:** Quando o consumidor não fornece um `tokenStorage` customizado em `IApiConfig.auth`, a biblioteca utiliza `localStorage` por padrão para persistir tanto o `access_token` quanto o `refresh_token` (`AUTH_TOKEN_KEY = 'access_token'`, `REFRESH_TOKEN_KEY = 'refresh_token'`). Qualquer script JavaScript executado na mesma origem (XSS ou dependência de terceiros comprometida) pode ler diretamente ambos os tokens via `localStorage.getItem(...)`.
- **Impacto:** Comprometimento completo da sessão do usuário (sequestro de sessão e renovação contínua via `refresh_token`), mesmo após o fechamento da aba.
- **Recomendação:**
  - Adotar armazenamento em memória (variável privada na instância de `TokenManager`) ou delegação explícita a `httpOnly` cookies gerenciados pelo backend como padrão seguro.
  - Exigir opt-in explícito para uso de `localStorage` e emitir aviso em ambiente de desenvolvimento quando `localStorage` for utilizado para `refresh_token`.
- **Validação:** Verificar em testes unitários com mock de `localStorage` se a configuração padrão da instância `EasyAPIConsumer` persiste tokens em `localStorage` sem opt-in; após a correção, confirmar que `localStorage` permanece vazio por padrão.

---

### VULN-02 — Envio de `Authorization: Bearer` sem validação de origem ou HTTPS
- **Identificação:** `VULN-02` | **Categoria:** Vazamento de credenciais e tokens | **Criticidade:** `P1 (High)`
- **Localização:** `src/request.ts` (L68-75, L146-153), `src/api.ts` (L27-40), `src/token/TokenManager.ts` (L21-26, L113-118).
- **Descrição técnica:**
  1. Em `src/request.ts` (L68-75), sempre que `auth !== false`, o header `Authorization: Bearer <token>` é anexado independentemente do destino da URL (`path`). Como `request()` aceita URLs absolutas diretamente e `createApi()` apenas concatena `config.baseURL + path`, uma URL externa ou `http://` (sem TLS) receberá o token `Bearer` do usuário.
  2. Em `src/token/TokenManager.ts` (L117), `isRefreshUrl()` verifica `cleanTarget.endsWith(this.config.refreshEndpoint)`, permitindo que URLs de outros domínios com o mesmo sufixo sejam confundidas com o endpoint de refresh.
- **Impacto:** Exposição do token de autenticação para domínios de terceiros ou interceptação em trânsito caso uma URL `http://` seja chamada.
- **Recomendação:**
  - Validar que o envio automático de `Authorization` e `credentials` ocorra apenas quando a URL resolvida pertencer à mesma origem de `baseURL` (ou a uma `allowedOrigins` configurada explicitamente).
  - Em `isRefreshUrl()`, comparar `url.origin + url.pathname` com a URL resolvida do `refreshEndpoint` usando `new URL()`.
- **Validação:** Executar teste unitário chamando `eac.request('GET', 'https://terceiro.example/dados')` e verificar que o header `Authorization` não é incluído automaticamente.

---

### VULN-03 — Propagação ausente de `credentials` e `timeout` na requisição de Refresh Token
- **Identificação:** `VULN-03` | **Categoria:** Autenticação e Autorização / CSRF & Sessão | **Criticidade:** `P2 (Medium)`
- **Localização:** `src/token/TokenManager.ts` (`executeRefresh`, L156-166).
- **Descrição técnica:** O `fetch(refreshUrl, ...)` dentro de `TokenManager.executeRefresh()` não repassa a política `credentials` configurada em `IApiConfig` (ex.: `'include'` ou `'same-origin'`) nem configura `AbortController`/timeout.
- **Impacto:** Falha de consistência na política de cookies durante a renovação de sessão e possível bloqueio indefinido da fila de requisições em caso de indisponibilidade do endpoint de refresh.
- **Recomendação:** Repassar `credentials` e `timeout` a partir de `IApiConfig` para `TokenManager`, aplicando `AbortController` na chamada `fetch` de refresh.
- **Validação:** Testar `TokenManager` com mock de `fetch` inspecionando `init.credentials` e simulando atraso superior ao `timeout` configurado.

---

### VULN-04 — Cache em `sessionStorage` sem particionamento por usuário/contexto e sem limpeza automática no logout
- **Identificação:** `VULN-04` | **Categoria:** Exposição de informações sensíveis / Broken Access Control | **Criticidade:** `P2 (Medium)`
- **Localização:** `src/cache/sessionCache.ts` (L12-14, L20-71), `src/request.ts` (L135-138, L183-189, L215-218).
- **Descrição técnica:** A chave de cache é gerada exclusivamente por `eac:cache:${url}` (`buildKey`). Não há vínculo com o token/usuário autenticado nem com headers de variação. Além disso, quando ocorre erro `401` e `clearTokens()` é executado (`request.ts` L183-189 ou `TokenManager.handleAuthFailure`), `clearAllCacheEntries()` não é chamado automaticamente.
- **Impacto:** Se um usuário encerrar sessão (ou tiver sessão expirada) e outro usuário autenticar na mesma aba, requisições com `useCache: true` podem retornar dados em cache pertencentes ao usuário anterior.
- **Recomendação:** Chamar `clearAllCacheEntries()` automaticamente em `handleAuthFailure()` e no fluxo de limpeza de sessão em `401`; considerar incluir um identificador/hash de escopo de sessão na chave de cache.
- **Validação:** Simular sequência login Usuário A -> `GET /perfil` (`useCache: true`) -> resposta `401` (limpeza de sessão) -> login Usuário B -> `GET /perfil` (`useCache: true`), verificando que os dados de A não são servidos para B.

---

### VULN-05 — Falta de normalização de `path` e `baseURL` (Path Traversal de URL e manipulação de query/fragment)
- **Identificação:** `VULN-05` | **Categoria:** Falhas de validação e sanitização de dados | **Criticidade:** `P2 (Medium)`
- **Localização:** `src/api.ts` (L28-40), `src/request.ts` (L17-31, L115).
- **Descrição técnica:** `createApi` utiliza concatenação direta `config.baseURL + path`. Caminhos contendo `../`, `//host`, `@host` ou `#fragment` não são normalizados antes da chamada. Adicionalmente, `appendQueryParams` verifica apenas `url.includes('?')` e concatena ao final da string, o que insere parâmetros após `#` caso a URL possua fragmento.
- **Impacto:** Entrada não sanitizada passada como `path` pode redirecionar a requisição para outro endpoint ou alterar a origem efetiva (caso `baseURL` seja relativa ou vazia).
- **Recomendação:** Resolver URLs com `new URL(path, baseURL)` quando `baseURL` for absoluta, validar que `resolved.origin === base.origin` e anexar `params` via `resolved.searchParams`.
- **Validação:** Testar `createApi({ baseURL: 'https://api.example.com/v1' })` com caminhos contendo `../` e `//evil.example`, garantindo rejeição ou normalização segura na mesma origem.

---

### VULN-06 — Coleta automática de IP público via serviço externo (`api.ipify.org`) e regex permissiva
- **Identificação:** `VULN-06` | **Categoria:** Exposição de informações sensíveis / Dependência externa | **Criticidade:** `P3 (Low)`
- **Localização:** `src/utils/getDeviceIpAddress.ts` (L1-29), `src/request.ts` (L58-61).
- **Descrição técnica:** Quando `includesDeviceIpAddress: true` é habilitado, o cliente realiza requisição externa para `https://api.ipify.org/?format=json` sem opção de endpoint próprio. Além disso, as regexes `IP_V4_REGEX` e `IP_V6_REGEX` validam apenas formato superficial (aceitando `999.999.999.999` ou `:::`).
- **Impacto:** Vazamento de metadados de rede do usuário para terceiro externo e envio de header `device-ip-address` potencialmente malformado caso o serviço retorne formato inesperado.
- **Recomendação:** Permitir configurar URL customizada de resolução de IP (ou desabilitar serviço externo por padrão) e validar IPs com parser estrito.
- **Validação:** Testar `getDeviceIpAddress()` com retorno `999.999.999.999` e `:::` para confirmar rejeição após correção.

---

### VULN-07 — Envio incondicional de headers customizados (`ngrok-skip-browser-warning`, `eac-version`, `device-platform`)
- **Identificação:** `VULN-07` | **Categoria:** Configurações de CORS / Exposição de informações internas | **Criticidade:** `P3 (Low)`
- **Localização:** `src/request.ts` (L42-51), `src/token/TokenManager.ts` (L159-163).
- **Descrição técnica:** Toda requisição inclui `ngrok-skip-browser-warning: '1'`, `api-consumer: 'Easy-API-Consumer'`, `device-platform` e `eac-version`. Em navegadores, esses headers não-simples forçam *preflight* CORS (`OPTIONS`) mesmo em `GET` simples e expõem a versão exata da biblioteca a qualquer servidor contactado.
- **Impacto:** Degradação de latência por preflights desnecessários, falhas em servidores sem CORS configurado para esses headers customizados e *fingerprinting* da versão da biblioteca.
- **Recomendação:** Tornar headers de telemetria/ngrok configuráveis (opt-in) em `IApiConfig`.
- **Validação:** Verificar em testes que requisições com telemetria desabilitada não enviam headers não-solicitados.

---

### VULN-08 — `SECURITY.md` desatualizado (template) e `.github/dependabot.yml` inválido
- **Identificação:** `VULN-08` | **Categoria:** Ausência de políticas de segurança / Infraestrutura CI | **Criticidade:** `P3 (Low)`
- **Localização:** `SECURITY.md` (L8-21), `.github/dependabot.yml` (L8).
- **Descrição técnica:** `SECURITY.md` mantém a tabela de exemplo do GitHub (`5.1.x`, `4.0.x`) incompatível com a versão real (`1.4.0`) e sem endereço de reporte. `.github/dependabot.yml` possui `package-ecosystem: ""`, desativando atualizações automáticas de segurança.
- **Impacto:** Ausência de canal claro para divulgação responsável de vulnerabilidades e falta de alertas automatizados de dependências.
- **Recomendação:** Atualizar `SECURITY.md` com versões suportadas (`1.4.x`) e e-mail/canal de contato; definir `package-ecosystem: "npm"` em `.github/dependabot.yml`.
- **Validação:** Validar sintaxe do `dependabot.yml` no GitHub Actions/Dependabot e revisar `SECURITY.md`.

---

### VULN-09 — Dessincronização de manifesto/lockfile e ausência de build JS para publicação
- **Identificação:** `VULN-09` | **Categoria:** Configurações de build / Higiene de Supply Chain | **Criticidade:** `P4 (Informational)`
- **Localização:** `package.json` (L3, L5), `package-lock.json` (L3, L7-15), `.npmignore`.
- **Descrição técnica:** `package.json` está na versão `1.4.0` sem `dependencies`, enquanto `package-lock.json` registra versão `1.3.1`/`1.2.4` e mantém `dotenv@^16.6.1`. O campo `"main": "index.ts"` aponta diretamente para TypeScript sem etapa de build.
- **Impacto:** Risco de inconsistência de dependências em instalações com `npm ci` e incompatibilidade em ambientes Node.js sem suporte nativo a TypeScript.
- **Recomendação:** Regenerar `package-lock.json` (`npm install --package-lock-only`) e configurar build de distribuição (`tsc` / `tsup`) gerando `.js` + `.d.ts`.
- **Validação:** Executar `npm ci` em ambiente limpo após atualização do lockfile.

---

## 6. Erros e Problemas Técnicos

*(Nota: Categorias sem ocorrência aplicável na arquitetura atual — como `Database Errors` — estão indicadas como N/A).*

| ID | Classificação | Status | Arquivo e Localização | Descrição Técnica e Causa | Impacto | Solução Recomendada | Prioridade |
|---|---|---|---|---|---|---|---|
| **ERR-01** | Logic Error | **Comprovado** | `src/request.ts` (L135-138, L220) | Ao receber resposta JSON (`response.ok`), o código executa `resultData = toSnakeCase(data) as T;` em vez de `toCamelCase(data)`, contrariando o padrão JS/TS e ignorando `camelCase`. Além disso, em *cache hit* (L137), retorna `cached` bruto sem conversão, gerando formatos diferentes entre cache hit e cache miss. | Dados retornados em `snake_case` inesperado e inconsistência de chaves quando `useCache: true`. | Aplicar `toCamelCase(data)` (ou respeitar opção explícita de transformação) de forma uniforme antes de retornar ou após ler do cache. | **Alta** |
| **ERR-02** | Logic Error | **Comprovado** | `src/request.ts` (L156-163) | No fallback de 404/405 (`!skipSlashRetry`), o código chama `doFetch(reqConfig.url)` em vez de `doFetch(finalUrl)`, descartando toda a query string (`params`), além de não alternar a barra final (`/`). | Perda silenciosa de parâmetros de consulta na retentativa. | Usar `finalUrl` (ou construir URL alternando barra final preservando `searchParams`). | **Média** |
| **ERR-03** | Runtime / Logic Error | **Comprovado** | `src/request.ts` (L172-181) | Após renovar o token em 401, `request()` chama recursivamente `request(..., reqConfig)` com o objeto `reqConfig` já modificado pelos `request` interceptors, executando todos os interceptors novamente. | Duplicação de headers/params ou efeitos colaterais em interceptors não idempotentes. | Separar a execução do `fetch` da fase de interceptors de request, ou clonar o config original pré-interceptors para o retry. | **Média** |
| **ERR-04** | Logic Error | **Comprovado** | `src/request.ts` (L249) | `errorContext.retry()` no bloco `catch` também reenvia `reqConfig` já mutado para `request()`. | Mesmo efeito de reexecução de interceptors sobre config já mutado. | Manter snapshot imutável da configuração inicial para `retry()`. | **Baixa** |
| **ERR-05** | Runtime Error | **Comprovado** | `src/token/TokenManager.ts` (L156-174) | `executeRefresh()` executa `fetch(refreshUrl, ...)` sem `AbortController`/timeout. | Requisições autenticadas concorrentes podem ficar travadas indefinidamente aguardando `refreshPromise`. | Adicionar `AbortController` com timeout configurável no `fetch` de refresh. | **Alta** |
| **ERR-06** | Type Error | **Comprovado** | `index.d.ts` (L98) vs `src/api.ts` (L12) e `index.ts` | `index.d.ts` omite o 2º argumento `context` de `createApi`, não exporta `ApiError` e usa `declare module "easy-api-consumer"` manual em vez de declarações geradas por `tsc`. | Erros de tipagem ou símbolos faltantes para consumidores TypeScript. | Gerar `.d.ts` automaticamente via `tsc --emitDeclarationOnly` ou alinhar `index.d.ts` com `index.ts`. | **Média** |
| **ERR-07** | API Error | **Comprovado** | `src/request.ts` (L196-223) | Apenas `contentType?.includes('application/json')` é parseado como JSON. Respostas `204 No Content` ou `application/problem+json` retornam `string` (`response.text()`). | Quebra de tipagem (`T` esperado como objeto/void recebe `""`) e erros RFC 7807 não parseados. | Tratar status `204`/`205` retornando `undefined` e suportar `+json` (`/\bjson\b/i` ou `application/.*\+json`). | **Média** |
| **ERR-08** | Configuration Error | **Comprovado** | `package.json` vs `package-lock.json` | Lockfile desatualizado (`1.3.1`/`1.2.4` com `dotenv`) em relação ao `package.json` (`1.4.0` sem `dotenv`). | Divergência em builds reprodutíveis (`npm ci`). | Atualizar `package-lock.json`. | **Baixa** |
| **ERR-09** | Compatibility Error | **Comprovado** | `package.json` (L5) | `"main": "index.ts"` sem campo `"engines"` nem build JS compilado. | Incompatibilidade com Node.js <= 20 e bundlers que não compilam `.ts` dentro de `node_modules`. | Adicionar build para `dist/*.js` e definir `"engines": { "node": ">=18.0.0" }`. | **Média** |
| **ERR-10** | Logic Error | **Comprovado** | `src/utils/getDeviceIpAddress.ts` (L1-2, L19) | `IP_V4_REGEX` e `IP_V6_REGEX` aceitam valores inválidos (ex.: `999.999.999.999`, `:::`). | Aceitação de IPs inválidos no header `device-ip-address`. | Utilizar validação estrita de octetos IPv4 e blocos IPv6. | **Baixa** |
| — | Database Errors | N/A | — | Biblioteca cliente HTTP sem camada de banco de dados. | — | — | — |

---

## 7. Problemas de Desempenho e Estabilidade

| ID | Área | Localização | Descrição Técnica | Cenário de Degradação / Indisponibilidade | Recomendação |
|---|---|---|---|---|---|
| **PERF-01** | CPU / Storage ($O(N)$) | `src/cache/sessionCache.ts` (L97-127) | `invalidateRelatedCache()` e `clearAllCacheEntries()` percorrem todas as chaves de `sessionStorage` em toda requisição de mutação (`POST`, `PUT`, `PATCH`, `DELETE`). | Lentidão na thread principal da UI se o `sessionStorage` contiver centenas de chaves. | Manter índice em memória das chaves `eac:cache:` ativas na sessão. |
| **PERF-02** | Recursão / Crash | `src/functions/transformKeys.ts` (L3-17) | `transformKeys()` é recursiva sem limite de profundidade nem detecção de ciclos (`WeakSet`). | `RangeError: Maximum call stack size exceeded` ao receber ou enviar objetos com referência circular ou aninhamento extremo. | Adicionar `WeakSet` para referências circulares e limite máximo de profundidade. |
| **PERF-03** | Cache Stampede | `src/cache/sessionCache.ts` (L59-69) | Em `QuotaExceededError`, `setCacheEntry()` chama `clearAllCacheEntries()`, apagando todo o cache de uma só vez. | Perda abrupta de toda a taxa de acerto de cache e pico súbito de requisições à API. | Implementar remoção seletiva (entradas expiradas primeiro, depois mais antigas - FIFO/LRU). |
| **PERF-04** | Concorrência / Hang | `src/token/TokenManager.ts` (L156-166) | `executeRefresh()` sem timeout trava todas as Promises pendentes em `this.refreshPromise`. | Paralisação completa das chamadas autenticadas se o servidor de autenticação ficar lento/travado. | Configurar `AbortController` com timeout em `executeRefresh()`. |
| **PERF-05** | Memory Leak | `src/request.ts` (L128-130) | `signal.addEventListener('abort', () => controller.abort(), { once: true })` não é removido no `finally` caso a requisição conclua normalmente. | Acúmulo de listeners e referências a `controller` se um mesmo `AbortSignal` de longa vida for reutilizado em muitas requisições. | Armazenar o handler e chamar `signal.removeEventListener('abort', onAbort)` no bloco `finally`. |
| **PERF-06** | Latência de Rede | `src/request.ts` (L58-61), `src/utils/getDeviceIpAddress.ts` | `includesDeviceIpAddress: true` consulta `api.ipify.org` (timeout de 5s) a cada requisição, sem cache local. | Aumento de latência em todas as chamadas e falha silenciosa para `::1` sob rate limit da `ipify`. | Cachear o IP em memória por período configurável (TTL) durante a sessão. |

---

## 8. Análise de Dependências

A execução de `npm.cmd audit --json` sobre o estado atual reportou **0 vulnerabilidades conhecidas** (`critical: 0, high: 0, moderate: 0, low: 0`).

| Pacote | Tipo | Versão no `package.json` | Versão no `package-lock.json` | Status / Observação |
|---|---|---|---|---|
| `dotenv` | Produção (apenas lockfile) | *Não declarado* | `^16.6.1` | Órfão no `package-lock.json`; não é importado em `src/`. |
| `@types/node` | Desenvolvimento (apenas lockfile) | *Não declarado* | `^25.6.0` | Utilizado para tipagem Node nos testes; ausente em `devDependencies` do `package.json`. |
| `undici-types` | Transitiva (`@types/node`) | — | `7.19.2` | Sem vulnerabilidades reportadas. |

**Políticas de instalação (`.npmrc`):**
- `ignore-scripts=true`, `min-release-age=7`, `allow-git=none` — boas práticas de mitigação contra ataques de *supply chain* (scripts `postinstall` maliciosos e pacotes recém-publicados).

---

## 9. Recomendações Técnicas

1. **Autenticação e Tokens:**
   - Migrar o armazenamento padrão de tokens em `TokenManager` para memória ou `httpOnly` cookies, mantendo `localStorage` apenas por configuração explícita.
   - Restringir o envio automático do header `Authorization` à origem configurada em `baseURL` (ou `allowedOrigins`).
   - Adicionar `AbortController` com timeout e propagação de `credentials` no `fetch` de `TokenManager.executeRefresh()`.
2. **Cache e Isolamento:**
   - Vincular a invalidação total do cache (`clearAllCacheEntries()`) à limpeza de tokens/logout e evento `auth:unauthorized`.
3. **Correções de Fluxo HTTP:**
   - Corrigir `toSnakeCase(data)` para `toCamelCase(data)` em `src/request.ts` (L220) e uniformizar o retorno em cache hit.
   - Usar `new URL()` para resolver `baseURL + path` e `params`, prevenindo *path traversal* de URL e perda de query params em fragmento/retry.
   - Remover listener de `AbortSignal` no `finally` de `request.ts`.

---

## 10. Plano de Correção Priorizado

### 10.1. Correções Críticas (Imediato)
*Não há vulnerabilidades `P0 (Critical)`, porém as falhas `P1` abaixo exigem ação imediata antes de uso em produção:*
- **[VULN-01]** Substituir `localStorage` como armazenamento padrão de `access_token`/`refresh_token` por armazenamento em memória ou cookies `httpOnly`.
- **[VULN-02]** Restringir envio automático de `Authorization: Bearer` à mesma origem de `baseURL` e corrigir comparação de `isRefreshUrl()`.

### 10.2. Correções Prioritárias (Alto Impacto)
- **[ERR-01]** Corrigir `toSnakeCase(data)` para `toCamelCase(data)` na leitura da resposta JSON em `src/request.ts` e alinhar o comportamento de cache hit.
- **[ERR-05 / PERF-04]** Adicionar `AbortController`/timeout e `credentials` em `TokenManager.executeRefresh()`.
- **[VULN-04]** Limpar `sessionCache` automaticamente ao limpar tokens (`clearTokens` / `handleAuthFailure`).
- **[VULN-05]** Normalizar e validar origem em `baseURL + path` usando `new URL()`.

### 10.3. Melhorias Necessárias (Impacto Moderado)
- **[ERR-02 / ERR-03]** Preservar `finalUrl` no retry e evitar reexecução de `request` interceptors em retries internos (`_isAuthRetry` / `errorContext.retry`).
- **[ERR-06 / ERR-09]** Gerar build `.js` + `.d.ts` via `tsc` e sincronizar `index.d.ts` com `index.ts`.
- **[ERR-07]** Tratar `204 No Content` e content-types `+json` em `src/request.ts`.
- **[PERF-02 / PERF-05]** Proteger `transformKeys()` contra ciclos/profundidade e remover listener de `AbortSignal` no `finally`.

### 10.4. Melhorias Preventivas (Boas Práticas)
- **[VULN-06 / PERF-06]** Tornar `getDeviceIpAddress` configurável e com cache em memória (TTL).
- **[VULN-07]** Tornar headers de telemetria (`eac-version`, `device-platform`, `ngrok-skip-browser-warning`) opt-in.
- **[VULN-08 / VULN-09 / ERR-08]** Atualizar `SECURITY.md`, corrigir `.github/dependabot.yml` (`package-ecosystem: "npm"`) e sincronizar `package-lock.json` com `package.json`.

---

## 11. Conclusão e Avaliação Geral de Segurança

A arquitetura do `easy-api-consumer` apresenta boas iniciativas de defesa em profundidade já implementadas — como proteção contra *Prototype Pollution* em `transformKeys.ts`, controle de concorrência no refresh de tokens (`refreshPromise`), configuração restritiva em `.npmrc` (`ignore-scripts=true`, `min-release-age=7`) e uso de `credentials: 'same-origin'` por padrão.

Contudo, os padrões atuais de **persistência de tokens em `localStorage` (`VULN-01`)**, **envio irrestrito de `Authorization` para qualquer URL (`VULN-02`)** e o **bug lógico de conversão `toSnakeCase` na resposta JSON (`ERR-01`)** impedem a recomendação da versão `1.4.0` para uso em produção sensível sem a aplicação das correções críticas e prioritárias listadas na Seção 10.

### Indicadores Finais

| Indicador | Resultado |
|---|---|
| **Total de vulnerabilidades encontradas** | **9** |
| **Quantidade por nível de criticidade** | `P0`: 0 \| `P1`: 2 \| `P2`: 3 \| `P3`: 3 \| `P4`: 1 |
| **Total de erros técnicos** | **10** (todos comprovados por inspeção estática) |
| **Quantidade de problemas de desempenho / estabilidade** | **6** |
| **Componentes mais vulneráveis** | `src/token/*` (`TokenManager.ts`, `setAuthToken.ts`, `refreshToken.ts`), `src/request.ts`, `src/cache/sessionCache.ts` |
| **Principais riscos identificados** | Sequestro de sessão via XSS em `localStorage`; vazamento de `Bearer` token para URLs fora da origem; travamento de fila no refresh sem timeout; inconsistência de cache entre sessões |
| **Percentual de componentes efetivamente analisados** | **100%** dos arquivos de código-fonte (`src/`, `index.ts`, `index.d.ts`), testes (`tests/`) e configurações (`package.json`, `.npmrc`, `.github/`) |
