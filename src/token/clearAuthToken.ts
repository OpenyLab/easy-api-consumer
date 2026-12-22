import { AUTH_TOKEN_KEY } from "../constants.ts";

export function clearAuthToken(): void {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    localStorage.removeItem(AUTH_TOKEN_KEY);
}
