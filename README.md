# Easy API Consumer - A Node.js library for simplified HTTP requests, authentication, interceptors, and API communication.

> Official Repo: https://github.com/OpenyLab/easy-api-consumer

---

## Resources

- **HTTP Client** — Simplified interface for making `GET`, `POST`, `PUT`, `PATCH` and `DELETE` requests with query `params` support.
- **Interceptors Pipeline** — Native `request`, `response`, and `error` interceptors with predictable FIFO execution, dynamic `enable`/`disable`, and `eject`/`remove`.
- **Automatic Refresh Token** — Detects `401 Unauthorized`, queues concurrent requests under a single refresh call, updates stored credentials, and retries pending requests without infinite loops.
- **Centralized Token Management** — Automatic `Authorization: Bearer {access_token}` injection with pluggable storage (`ITokenStorage`) and per-request opt-out (`noAuth`).
- **Automatic Client Headers** — Injects `device-platform` (`Phone` | `Tablet` | `Desktop`) and `eac-version` (`MAJOR.MINOR.PATCH`) on every request (overridable per request).
- **Smart Session Storage Cache** — Built-in client-side caching with custom TTL (`maxCacheAge`), tab isolation, quota cleanup, and automatic invalidation on write operations (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Security Hardening** — Safe `same-origin` default credentials, Prototype Pollution mitigation, IPv4/IPv6 validation with timeouts, and idempotent-only slash retries.
- **Strict TypeScript Support** — Fully typed API (`IApiConfig`, `IAuthConfig`, `IRequestOptions`, `IRequestConfig`, `ICacheEntry`) and Node.js ESM compatibility.

---

## Installation

```bash
npm install easy-api-consumer
```

---

## Quick Setup (Recommended)

Get up and running in seconds with a centralized client, automatic token refresh, and interceptors:

```ts
// @/lib/api.ts
import { EasyAPIConsumer, ApiError } from "easy-api-consumer";

export const easyApi = new EasyAPIConsumer({
  baseURL: "https://api.site.com",
  timeout: 15_000,
  auth: {
    refreshEndpoint: "/auth/refresh",
    onAuthFailure: () => {
      // Redirect to login or clear session state
      window.location.href = "/login";
    },
  },
});

// Optional: attach a global error interceptor
easyApi.interceptors.error.use((error, ctx) => {
  if (error instanceof ApiError) {
    console.error(`[HTTP ${error.status}] ${ctx.config.url}:`, error.detail);
  }
});

export const { api, noAuth, token, cache, utils, interceptors } = easyApi;
```

Then use `api` anywhere in your app:

```ts
import { api, noAuth } from "@/lib/api";

// Public request (skips Authorization header)
const health = await api.get("/health", noAuth);

// Authenticated request (auto-injects Bearer token, device-platform, and eac-version)
const users = await api.get("/users", {
  params: { page: 1, limit: 20 },
  useCache: true,
});

// Mutation automatically invalidates related /users cache entries
await api.post("/users", { name: "Alice" });
```

---

## Interceptors (v1.4.0+)

Each `EasyAPIConsumer` instance exposes `interceptors` with three isolated channels (`request`, `response`, `error`) executed in predictable FIFO registration order:

```ts
// 1. Request Interceptor: modify headers, params, or config before sending
const reqId = easyApi.interceptors.request.use((config) => {
  config.headers["x-request-id"] = crypto.randomUUID();
  config.params = { ...config.params, locale: "en-US" };
  return config;
});

// 2. Response Interceptor: inspect or transform response data
easyApi.interceptors.response.use((data, context) => {
  console.log(`Status ${context.status} from ${context.config.url}`);
  return data;
});

// 3. Error Interceptor: centralize error logging or return a fallback value
easyApi.interceptors.error.use((error, context) => {
  if (context.status === 503) {
    return { fallback: true }; // Recovers from error
  }
  // Returning undefined keeps propagating the error
});

// Manage interceptors dynamically
easyApi.interceptors.request.disable(reqId);
easyApi.interceptors.request.enable(reqId);
easyApi.interceptors.request.eject(reqId);
```

---

## Automatic Refresh Token & Token Management (v1.4.0+)

Configure `auth` in `EasyAPIConsumer` to handle `401 Unauthorized` responses automatically:

- **Concurrency Control:** If multiple requests fail with `401` simultaneously, only **one** refresh request is sent. All pending requests wait for that promise and are retried with the new `access_token`.
- **Loop Prevention:** The refresh endpoint never intercepts itself, and retried requests (`_isAuthRetry`) will not trigger infinite refresh cycles.
- **Custom Storage (`ITokenStorage`):** Works with `localStorage` by default in browsers, or any custom sync/async storage (memory, `sessionStorage`, SecureStore, Redis, etc.) for Node.js/SSR/Mobile.

```ts
import { EasyAPIConsumer, type ITokenStorage } from "easy-api-consumer";

let accessToken: string | null = null;
let refreshToken: string | null = null;

const memoryStorage: ITokenStorage = {
  getAccessToken: () => accessToken,
  setAccessToken: (t) => { accessToken = t; },
  getRefreshToken: () => refreshToken,
  setRefreshToken: (t) => { refreshToken = t; },
  clearTokens: () => { accessToken = null; refreshToken = null; },
};

const easyApi = new EasyAPIConsumer({
  baseURL: "https://api.site.com",
  auth: {
    tokenStorage: memoryStorage,
    refreshEndpoint: "/auth/refresh",
    // Or use a custom handler:
    // onRefreshToken: async (rt) => ({ accessToken: "...", refreshToken: "..." }),
    onAuthFailure: (err) => {
      console.error("Session expired:", err);
    },
  },
});
```

---

## Automatic Headers (`device-platform` & `eac-version`) (v1.4.0+)

Every request automatically includes:
- `device-platform`: Automatically detected as `'Phone'`, `'Tablet'`, or `'Desktop'` via `getDevicePlatform()`.
- `eac-version`: Centralized package version in `MAJOR.MINOR.PATCH` format (e.g., `1.4.0` via `EAC_VERSION`).

Both can be manually overridden per request:

```ts
await api.get("/metrics", {
  headers: {
    "device-platform": "Tablet",
    "eac-version": "1.4.0",
  },
});
```

---

## Session Storage Cache (v1.3.0+ / Enhanced in v1.4.0)

- **Tab Isolation & Prefixing:** Cached data is stored in `sessionStorage` under the `eac:cache:` prefix and cleared when the tab closes.
- **Custom TTL (`maxCacheAge`):** Default `15000` ms (15 seconds).
- **Smart Mutation Invalidation (v1.4.0+):** Successful `POST`, `PUT`, `PATCH`, and `DELETE` requests automatically invalidate related cached `GET` entries (disable per request with `invalidateCacheOnMutation: false`).
- **Storage Quota Recovery:** Automatically purges library cache entries if `QuotaExceededError` occurs.

> **Security Warning:** Do not enable caching on endpoints returning sensitive data (PII, tokens, financial or confidential records).

```ts
// Cached for 1 minute
const categories = await api.get("/categories", {
  useCache: true,
  maxCacheAge: 60_000,
});

// Clear all library cache entries manually
easyApi.cache.clearAll();
```

---

## Security & Best Practices

- **Cross-Origin Credentials:** Defaults to `credentials: 'same-origin'`. Pass `credentials: 'include'` explicitly when cross-origin cookies are required.
- **Safe Retries:** Trailing-slash retries (`skipSlashRetry`) are restricted to idempotent methods (`GET`, `HEAD`, `OPTIONS`).
- **Prototype Pollution Mitigation:** `toCamelCase`, `toSnakeCase`, and `transformKeys` ignore `__proto__`, `constructor`, and `prototype`.

---

## Request Options (`IRequestOptions`)

| Option | Type | Default | Description |
|---|:---:|:---:|---|
| `params` | `Record<string, string \| number \| boolean \| null \| undefined>` | `undefined` | Query string parameters appended to the URL. |
| `auth` | `boolean` | `true` | Automatically injects `Authorization: Bearer {access_token}`. |
| `skipAuthRefresh` | `boolean` | `false` | Disables automatic refresh token attempt on `401` for this request. |
| `silent401` | `boolean` | `false` | Suppresses automatic token clearance and `auth:unauthorized` event on `401`. |
| `useCache` | `boolean` | `false` | Caches `GET` responses in `sessionStorage`. |
| `maxCacheAge` | `number` | `15000` | Cache TTL in milliseconds. |
| `invalidateCacheOnMutation` | `boolean` | `true` | Invalidates related cache entries after `POST`, `PUT`, `PATCH`, `DELETE`. |
| `credentials` | `RequestCredentials` | `'same-origin'` | Cookie/credential policy (`'same-origin'`, `'include'`, `'omit'`). |
| `includesDeviceIpAddress` | `boolean` | `false` | Attaches validated IPv4/IPv6 in `device-ip-address` header (5s timeout). |
| `includesDeviceType` | `boolean` | `false` | Attaches `DeviceType` (`android`, `ios`, `windows`, `macos`, `linux`, `unknown`) in `device-type`. |
| `headers` | `Record<string, string>` | `{}` | Custom HTTP headers (can override `device-platform` and `eac-version`). |
| `signal` | `AbortSignal` | `undefined` | Custom signal to cancel the request. |
| `timeout` | `number` | `30000` | Request timeout in milliseconds. |
| `camelCase` | `boolean` | `false` | Sends body without `toSnakeCase` conversion when `true`. |
| `bodyAsIs` | `boolean` | `false` | Sends raw body without key transformation. |
| `skipSlashRetry` | `boolean` | `false` | Disables trailing-slash retry on 404/405 for idempotent methods. |

---

## Documentation (v1.4.0)

- [Release Notes (UPDATE_1_4.md)](./docs/versions/UPDATE_1_4.md)
- [Practical Examples (EXAMPLE_1_4.md)](./docs/examples/EXAMPLE_1_4.md)
- [Changelog (CHANGELOG_1_4.md)](./docs/changelog/CHANGELOG_1_4.md)

---

## License

This project is licensed under the GPL-3.0 License.

## Credits

The implementation of `request.ts` was based on code originally created by [SorPuti](https://github.com/SorPuti).

> The original code did not specify a usage license. This credit is provided as attribution to the original author.

## Author

Copyright (c) 2026 Davi de Sousa
