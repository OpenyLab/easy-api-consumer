import { REFRESH_TOKEN_KEY } from "../constants.ts";

export function getRefreshToken(): string | null {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;
    return localStorage.getItem(REFRESH_TOKEN_KEY);
}

/**
 * SECURITY: Refresh token armazenado em localStorage é acessível via JavaScript (XSS).
 * Para maior segurança, prefira httpOnly cookies configurados no backend.
 */
export function setRefreshToken(token: string): void {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    localStorage.setItem(REFRESH_TOKEN_KEY, token);
}

export function clearRefreshToken(): void {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    localStorage.removeItem(REFRESH_TOKEN_KEY);
}
