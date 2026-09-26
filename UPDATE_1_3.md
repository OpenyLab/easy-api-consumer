# Changelog & Notas de Atualização — Versão 1.3.0 (`UPDATE_1_3.md`)

Este documento consolida todas as novidades, melhorias de arquitetura, atualizações de segurança e alterações de tipagem introduzidas na versão **1.3.0** da biblioteca `easy-api-consumer`. Utilize este material como base técnica para atualizar a documentação oficial (`README.md`, guias de uso e documentação de API).

---

## Sumário Executivo

A versão **1.3.0** introduz dois pilares principais:
1. **Sistema de Cache em `sessionStorage`:** Otimização de performance com controle fino de validade (`maxCacheAge`), isolamento por aba e limpeza automática ao fechar a sessão do navegador.
2. **Hardening de Segurança e Resiliência (Security Patch):** Resolução completa de vulnerabilidades identificadas em auditoria estática (mitigação de Prototype Pollution, correção de vazamento de cookies cross-origin, timeouts defensivos com validação de formato de IP, prevenção de memory leaks e tipagem estrita no TypeScript).

---

## 1. Novo Sistema de Cache (`sessionStorage`)

### 1.1 Objetivo e Regras de Negócio
- **Armazenamento Não Persistente:** O cache é gravado exclusivamente no `sessionStorage` da janela/aba ativa. Ao fechar a aba ou o navegador, os dados são descartados automaticamente pelo browser.
- **Prefixação Padronizada:** Todas as chaves do cache utilizam o prefixo `eac:cache:` (ex: `eac:cache:https://api.site.com/products`), impedindo conflito com outros dados da aplicação.
- **Estrutura de Entrada (`ICacheEntry`):**
  - `data`: Payload retornado pela API.
  - `timestamp`: Timestamp numérico em milissegundos da criação do cache (`Date.now()`).
  - `maxAge`: Duração de validade em milissegundos.
- **Invalidação e Expiração:** Leituras em chaves com idade superior a `maxAge` removem o item automaticamente e realizam uma nova requisição à rede.
- **Tratamento de Cota de Armazenamento:** Em caso de `QuotaExceededError`, o cache de requisições da biblioteca é purgado automaticamente para recuperar espaço.

### 1.2 Novas Propriedades em `IRequestOptions`

```typescript
export interface IRequestOptions {
  // ... propriedades anteriores
  /**
   * Habilita o cache da resposta no SessionStorage.
   * Não utilize em endpoints que retornam dados sensíveis (PII, tokens, dados financeiros).
   */
  useCache?: boolean;

  /**
   * Tempo máximo de vida do cache em milissegundos (padrão: 15.000 ms / 15 segundos).
   */
  maxCacheAge?: number;
}
```

### 1.3 Nova Interface `ICacheEntry`

```typescript
export interface ICacheEntry<T = unknown> {
  data: T;
  timestamp: number;
  maxAge: number;
}
```

### 1.4 Utilitário de Limpeza de Cache

Disponível diretamente na instância de `EasyAPIConsumer` ou via importação utilitária:

```typescript
// Via instância da classe
easyApi.cache.clearAll();

// Ou via função avulsa
import { clearAllCacheEntries } from "easy-api-consumer";
clearAllCacheEntries();
```

---

## 2. Hardening de Segurança & Correções de Vulnerabilidades

| ID / Vetor | Gravidade | Arquivo(s) Afetado(s) | Resolução Implementada |
|---|:---:|---|---|
| **Prototype Pollution** | 🟡 Média | `src/functions/transformKeys.ts` | Adicionado filtro preventivo para ignorar chaves perigosas (`__proto__`, `constructor`, `prototype`) durante transformações recursivas de objetos. |
| **Vazamento de Cookies Cross-Origin** | 🟡 Média | `src/request.ts`, `IRequestOptions.ts` | O valor padrão de `credentials` foi alterado de `'include'` para `'same-origin'`. Adicionado suporte a `credentials?: RequestCredentials` em `IRequestOptions` para controle explícito pelo desenvolvedor. |
| **Bypass de Tipagem (`any`)** | 🔴 Alta | `src/api.ts` | Removido `options?: any` dos métodos `get`, `post`, `put`, `patch` e `delete`. Substituído por `options?: IRequestOptions`, garantindo validação estrita em tempo de compilação. |
| **Validação e Timeout no IP do Dispositivo** | 🟡 Média | `src/utils/getDeviceIpAddress.ts` | Adicionado `AbortController` com timeout de 5.000 ms contra requisições pendentes. Implementada validação de regex para IPv4 e IPv6 antes de propagar o IP no header HTTP `device-ip-address`. |
| **Retries Indesejados de Mutações** | 🟡 Média | `src/request.ts` | Restringido o retry de barra (`skipSlashRetry`) exclusivamente para métodos idempotentes (`GET`, `HEAD`, `OPTIONS`), prevenindo reexecução de `POST`, `PUT`, `PATCH` ou `DELETE` em caso de 404/405. |
| **Memory Leak em Timeout e AbortSignal** | 🔵 Baixa | `src/request.ts` | O cancelamento do timer de timeout foi movido para um bloco `finally` (garantindo limpeza mesmo em erros prévios). Event listener de `AbortSignal` configurado com `{ once: true }`. |
| **Sincronização de Declaração de Tipos** | 🔵 Baixa | `index.d.ts` | Sincronizados todos os novos tipos (`useCache`, `maxCacheAge`, `credentials`, `ICacheEntry`, `clearAllCacheEntries`, módulo `cache`) para consumidores da biblioteca. |
| **Recomendações de Autenticação** | Documental | `src/token/setAuthToken.ts` | Incluído aviso explícito no JSDoc alertando sobre os riscos de XSS no armazenamento de tokens em `localStorage` e recomendando o uso de `httpOnly cookies` no backend. |

---

## 3. Breaking Changes & Guia de Migração

### 3.1 Política de Envio de Cookies (`credentials`)
- **Antes (v1.2.x):** Toda chamada usava `credentials: 'include'`, enviando cookies de sessão em qualquer chamada cross-origin por padrão.
- **Agora (v1.3.0):** O padrão é `credentials: 'same-origin'`. Se sua aplicação consome um backend em domínio/subdomínio diferente e depende do envio automático de cookies de sessão, configure explicitamente:
  ```typescript
  api.get("/me", { credentials: "include" });
  ```

### 3.2 Tipagem Estrita em `api.*`
- **Antes (v1.2.x):** O parâmetro `options` era tipado como `any`, aceitando qualquer propriedade arbitrária sem validação.
- **Agora (v1.3.0):** Passar propriedades que não pertençam a `IRequestOptions` resultará em erro do compilador TypeScript (`Type '{ ... }' has no properties in common with type 'IRequestOptions'`).

---

## 4. Snippets Prontos para a Nova Documentação

### Snippet A: Utilizando o Sistema de Cache

```typescript
import { EasyAPIConsumer } from "easy-api-consumer";

const easyApi = new EasyAPIConsumer({
  baseURL: "https://api.exemplo.com",
});

const { api } = easyApi;

// Requisição com cache de 15 segundos (padrão)
const users = await api.get("/users", {
  useCache: true,
});

// Requisição com cache personalizado de 1 minuto (60.000 ms)
const categories = await api.get("/categories", {
  useCache: true,
  maxCacheAge: 60_000,
});
```

### Snippet B: Limpando o Cache Manualmente

```typescript
// Limpa todas as entradas de cache mantidas pela biblioteca no SessionStorage
easyApi.cache.clearAll();
```

### Snippet C: Configurando Credenciais Cross-Origin de Forma Explícita

```typescript
// Envia cookies e cabeçalhos de autenticação para origens cruzadas
const profile = await api.get("/profile", {
  credentials: "include",
});
```

---

## 5. Lista de Arquivos Criados e Modificados

| Arquivo | Ação | Descrição |
|---|:---:|---|
| `package.json` | Modificado | Versão incrementada para `1.3.0`. |
| `index.ts` | Modificado | Exportada propriedade `cache.clearAll` na classe `EasyAPIConsumer`. |
| `index.d.ts` | Modificado | Definições de tipo atualizadas (`IRequestOptions`, `ICacheEntry`, `clearAllCacheEntries`). |
| `src/cache/sessionCache.ts` | **Criado** | Lógica de persistência, leitura, expiração e limpeza do `sessionStorage`. |
| `src/interfaces/ICacheEntry.ts` | **Criado** | Interface do modelo de entrada de cache (`data`, `timestamp`, `maxAge`). |
| `src/interfaces/IRequestOptions.ts` | Modificado | Inclusão de `useCache`, `maxCacheAge` e `credentials`. |
| `src/api.ts` | Modificado | Tipagem dos métodos alterada de `any` para `IRequestOptions`. |
| `src/request.ts` | Modificado | Integração com cache, `try/finally` para timeout, restrição de retry idempotente, suporte a `credentials`. |
| `src/functions/transformKeys.ts` | Modificado | Proteção contra Prototype Pollution ignorando chaves restritas. |
| `src/utils/getDeviceIpAddress.ts` | Modificado | Validação regex de IP e proteção com `AbortController` timeout de 5s. |
| `src/token/setAuthToken.ts` | Modificado | Documentação JSDoc com alerta de segurança contra XSS. |
| `UPDATE_1_3.md` | **Criado** | Changelog e guia técnico consolidado da versão 1.3.0. |
