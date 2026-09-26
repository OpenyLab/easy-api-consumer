import { AUTH_TOKEN_KEY } from "../constants.js";

/**
 * SECURITY: Token armazenado em localStorage é acessível via JavaScript (XSS).
 * Para maior segurança, prefira httpOnly cookies configurados no backend.
 */
export function setAuthToken(token: string): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(AUTH_TOKEN_KEY, token);
};