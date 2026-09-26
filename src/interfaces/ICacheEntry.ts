export interface ICacheEntry<T = unknown> {
    /** Dados armazenados no cache */
    data: T;
    /** Momento em que o cache foi gravado (Date.now()) */
    timestamp: number;
    /** Tempo máximo de vida do cache em milissegundos */
    maxAge: number;
}
