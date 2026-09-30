# Easy API Consumer - A Node.js library for simplified HTTP requests, authentication, and API communication.

> Oficial Repo: https://github.com/OpenyLab/easy-api-consumer

---

## Resources

- HTTP Client — Simplified interface for making GET, POST, PUT, PATCH and DELETE requests.
- Session Storage Cache — Built-in client-side caching with custom TTL (`maxCacheAge`), tab isolation, and automatic quota cleanup.
- Security Hardening — Safe `same-origin` default credentials, Prototype Pollution mitigation, IPv4/IPv6 validation with timeouts, and idempotent-only slash retries.
- Authentication — Built-in authentication token management with helpers to get, set and clear tokens.
- Authenticated Requests — Easily enable or disable authentication on individual requests.
- Device Information — Utilities for detecting the device type and retrieving the client's validated IPv4 or IPv6 address.
- Flexible Configuration — Configure a base API URL and customize request behavior according to your application's needs.
- Reusable API Layer — Organize and reuse API endpoints without repeating request configuration.
- Strict TypeScript Support — Fully typed API interface (`IRequestOptions`, `ICacheEntry`) for strong compile-time validation.
- Lightweight & Simple — Designed to provide the features you need without unnecessary complexity.
- Centralized API Management — Keep authentication, API configuration, caching, and request handling in one place.

## Installation

```bash
npm install easy-api-consumer
```

## Example Usage

### 1. Define your request interfaces

Create interfaces for the authentication payloads:

```ts
// @/interfaces/ILogin.ts

export interface ILoginBody {
  email: string;
  password: string;
}

export interface IRegisterBody {
  username: string;
  email: string;
  password: string;
}
```

---

### 2. Configure the API client

Initialize `EasyAPIConsumer` with your API's base URL and expose the utilities you need throughout your application:

```ts
// @/lib/api.ts

import { EasyAPIConsumer } from "easy-api-consumer";

const easyApi = new EasyAPIConsumer({
  baseURL: "https://api.site.com",
});

const { api, noAuth, utils, token, cache } = easyApi;

const { getDeviceType, getDeviceIpAddress } = utils;

const {
  getAuthToken,
  setAuthToken,
  clearAuthToken,
} = token;

const { clearAll: clearCache } = cache;

export {
  api,
  noAuth,
  getAuthToken,
  setAuthToken,
  clearAuthToken,
  getDeviceType,
  getDeviceIpAddress,
  clearCache,
};
```

> `EasyAPIConsumer` handles API configuration, authentication token management, session caching, and device information utilities for you.

---

### 3. Create your API endpoints

You can organize your endpoints by feature. For example, authentication-related requests can be grouped into an `authApi` object:

```ts
// @/lib/endpoints/auth.ts

import { api } from "../api";
import {
  ILoginBody,
  IRegisterBody,
} from "@/interfaces/ILogin";

export const authApi = {
  login: (body: ILoginBody) =>
    api.post(
      "/auth/login",
      body,
      {
        includesDeviceIpAddress: true,
        includesDeviceType: true,
        auth: false,
      }
    ),

  register: (body: IRegisterBody) =>
    api.post(
      "/auth/register",
      body,
      {
        auth: false,
      }
    ),

  me: () =>
    api.get(
      "/auth/me",
      {
        includesDeviceIpAddress: true,
      }
    ),

  logout: () =>
    api.post(
      "/auth/logout",
      {
        includesDeviceIpAddress: true,
      }
    ),
};
```

### 4. Using the endpoints

Once the endpoints are defined, requests can be made directly from your application:

```ts
import { authApi } from "@/lib/endpoints/auth";

const login = async () => {
  const response = await authApi.login({
    email: "user@example.com",
    password: "password",
  });

  console.log(response);
};
```

This approach keeps the API layer organized and makes it easier to maintain and scale as your application grows.

---

## Session Storage Cache

Starting in v1.3.0, `easy-api-consumer` includes a client-side caching mechanism based on the browser's `sessionStorage`.

### Features
- **Tab Isolation:** Cached data lives only within the current browser tab/session and is automatically discarded when the tab or browser is closed.
- **Prefix Isolation:** All cache keys use the `eac:cache:` prefix to avoid collisions with other data in `sessionStorage`.
- **Custom TTL (`maxCacheAge`):** Configure cache expiration on a per-request basis (default: `15000` ms / 15 seconds). Expired entries are automatically evicted upon read.
- **Storage Quota Recovery:** If a `QuotaExceededError` occurs, the library automatically purges cached entries to reclaim space.

> **Security Warning:** Do not enable caching on endpoints returning sensitive data (PII, tokens, financial or confidential records).

### Cache Usage Example

```ts
import { EasyAPIConsumer } from "easy-api-consumer";

const easyApi = new EasyAPIConsumer({
  baseURL: "https://api.example.com",
});

const { api } = easyApi;

// Request with default cache duration (15 seconds)
const users = await api.get("/users", {
  useCache: true,
});

// Request with custom cache duration (1 minute / 60,000 ms)
const categories = await api.get("/categories", {
  useCache: true,
  maxCacheAge: 60_000,
});
```

### Clearing the Cache

You can manually clear all library cache entries from `sessionStorage` at any time:

```ts
// Via EasyAPIConsumer instance
easyApi.cache.clearAll();

// Or via standalone utility function
import { clearAllCacheEntries } from "easy-api-consumer";
clearAllCacheEntries();
```

---

## Security & Best Practices (v1.3.0+)

### Cross-Origin Credentials Policy
- **Default:** `credentials: 'same-origin'` (changed from `'include'` in v1.3.0 for enhanced security against cross-origin cookie leakage).
- If your application communicates with a backend hosted on another origin or subdomain and requires cookies or authorization headers to be included, set `credentials: "include"` explicitly:

```ts
const profile = await api.get("/profile", {
  credentials: "include",
});
```

### Strict TypeScript Options
All HTTP methods (`api.get`, `api.post`, `api.put`, `api.patch`, `api.delete`) are strictly typed to `options?: IRequestOptions`. Arbitrary parameters will trigger TypeScript compile-time errors.

### Safe Retries
Automatic trailing slash retries (`skipSlashRetry`) are restricted exclusively to idempotent HTTP methods (`GET`, `HEAD`, `OPTIONS`) to prevent accidental duplicate mutation requests (`POST`, `PUT`, `PATCH`, `DELETE`).

### Prototype Pollution Mitigation
Object key transformation functions (`toCamelCase`, `toSnakeCase`, `transformKeys`) safely ignore dangerous prototype keys (`__proto__`, `constructor`, `prototype`).

---

## Request Options (`IRequestOptions`)

All request methods accept an optional `IRequestOptions` configuration object:

| Option | Type | Default | Description |
|---|:---:|:---:|---|
| `auth` | `boolean` | `true` | When `true`, automatically sends the bearer token in the `Authorization` header. |
| `useCache` | `boolean` | `false` | When `true`, caches response data in `sessionStorage`. Do not use for sensitive data. |
| `maxCacheAge` | `number` | `15000` | Lifetime of cached response in milliseconds (e.g. `60000` for 1 minute). |
| `credentials` | `RequestCredentials` | `'same-origin'` | Cookie/credential transmission policy (`'same-origin'`, `'include'`, `'omit'`). |
| `includesDeviceIpAddress` | `boolean` | `false` | Retrieves and attaches the client's validated IPv4 or IPv6 address in the `Device-Ip-Address` header with a 5-second timeout safeguard. |
| `includesDeviceType` | `boolean` | `false` | Attaches the client device type in the `Device-Type` header. |
| `headers` | `Record<string, string>` | `{}` | Custom HTTP headers to merge into the request. |
| `signal` | `AbortSignal` | `undefined` | Custom signal to cancel the request. |
| `timeout` | `number` | `undefined` | Request timeout duration in milliseconds. |
| `silent401` | `boolean` | `false` | When `true`, suppresses automatic token clearance or errors on 401 Unauthorized responses. |
| `camelCase` | `boolean` | `true` | Automatically converts response payload keys from snake_case to camelCase. |
| `bodyAsIs` | `boolean` | `false` | Sends body as-is without automatic snake_case serialization. |
| `skipSlashRetry` | `boolean` | `false` | Prevents retrying the request with/without a trailing slash on 404/405 (only applied to idempotent methods). |

---

### `includesDeviceIpAddress?: boolean`

Whether to include the client's IP address (IPv4 or IPv6) in the request headers. When enabled, the IP address is validated against standard IPv4/IPv6 formats and sent via the `Device-Ip-Address` header. Includes an internal 5-second timeout to protect against hung network requests.

---

### `includesDeviceType?: boolean`

An optional boolean setting that determines whether the client's device type should be included in the request headers.

When enabled, the device type is added to the `Device-Type` header. The value is an array containing one or more of the following device types:

* `android`
* `ios`
* `windows`
* `macos`
* `linux`
* `unknown`

The supported device types are defined by the `DeviceType` type:
```ts
export type DeviceType = "android" | "ios" | "windows" | "macos" | "linux" | "unknown";
```
---

## License

This project is licensed under the GPL-3.0 License.

## Credits

The implementation of `request.ts` was based on code originally created by [SorPuti](https://github.com/SorPuti).

The code was adapted for this project.

> The original code did not specify a usage license. This credit is provided as attribution to the original author.

## Author

Copyright (c) 2026 Davi de Sousa