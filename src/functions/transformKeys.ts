const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function transformKeys(
    obj: unknown,
    transform: (key: string) => string
): unknown {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj))
        return obj.map((item) => transformKeys(item, transform));
    return Object.fromEntries(
        Object.entries(obj as Record<string, unknown>)
            .filter(([k]) => !DANGEROUS_KEYS.has(k))
            .map(([k, v]) => [
                transform(k),
                transformKeys(v, transform),
            ])
    );
}