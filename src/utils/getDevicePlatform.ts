import type { DevicePlatform } from "../types/devicePlatform.ts";

/**
 * Identifica automaticamente a categoria do dispositivo cliente:
 * `Phone`, `Tablet` ou `Desktop`.
 */
export function getDevicePlatform(): DevicePlatform {
    if (typeof navigator === 'undefined') {
        return 'Desktop';
    }

    const ua = navigator.userAgent || '';
    const maxTouchPoints = navigator.maxTouchPoints || 0;

    // Tablets: iPad, iPadOS (Macintosh + touch), Android sem "Mobile", Kindle/Silk/PlayBook
    if (
        /ipad|tablet|playbook|silk/i.test(ua) ||
        (/macintosh/i.test(ua) && maxTouchPoints > 1) ||
        (/android/i.test(ua) && !/mobile/i.test(ua))
    ) {
        return 'Tablet';
    }

    // Smartphones e dispositivos móveis compactos
    if (/mobi|iphone|ipod|android.*mobile|windows phone|blackberry|opera mini|iemobile/i.test(ua)) {
        return 'Phone';
    }

    return 'Desktop';
}
