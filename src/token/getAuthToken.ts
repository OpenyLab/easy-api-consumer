import { AUTH_TOKEN_KEY } from "../constants.ts";

export function getAuthToken(): string | null {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;

    const localStorageToken = localStorage.getItem(AUTH_TOKEN_KEY);
    if (localStorageToken) return localStorageToken;

    return null;
}
