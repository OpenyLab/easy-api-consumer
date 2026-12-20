import type {
    ErrorInterceptorHandler,
    IInterceptorEntry,
    IInterceptorOptions,
    RequestInterceptorHandler,
    ResponseInterceptorHandler,
} from "../interfaces/IInterceptor.ts";

/**
 * Gerenciador genérico de interceptors com suporte a registro, remoção,
 * ativação/desativação e execução em ordem previsível (FIFO).
 */
export class InterceptorManager<THandler> {
    private handlers: Map<number, IInterceptorEntry<THandler>> = new Map();
    private nextId = 1;

    /**
     * Registra um novo interceptor e retorna seu ID único.
     */
    use(handler: THandler, options?: IInterceptorOptions): number {
        const id = this.nextId++;
        this.handlers.set(id, {
            id,
            handler,
            enabled: options?.enabled ?? true,
        });
        return id;
    }

    /**
     * Remove um interceptor registrado pelo ID.
     */
    eject(id: number): boolean {
        return this.handlers.delete(id);
    }

    /**
     * Alias semântico para `eject(id)`.
     */
    remove(id: number): boolean {
        return this.eject(id);
    }

    /**
     * Reativa um interceptor previamente desativado.
     */
    enable(id: number): boolean {
        const entry = this.handlers.get(id);
        if (!entry) return false;
        entry.enabled = true;
        return true;
    }

    /**
     * Desativa temporariamente um interceptor sem removê-lo.
     */
    disable(id: number): boolean {
        const entry = this.handlers.get(id);
        if (!entry) return false;
        entry.enabled = false;
        return true;
    }

    /**
     * Verifica se um interceptor está registrado e ativo.
     */
    isEnabled(id: number): boolean {
        return this.handlers.get(id)?.enabled ?? false;
    }

    /**
     * Remove todos os interceptors registrados.
     */
    clear(): void {
        this.handlers.clear();
    }

    /**
     * Retorna os handlers ativos na ordem de registro (FIFO).
     */
    getActiveHandlers(): THandler[] {
        const active: THandler[] = [];
        for (const entry of this.handlers.values()) {
            if (entry.enabled) {
                active.push(entry.handler);
            }
        }
        return active;
    }

    /**
     * Quantidade total de interceptors registrados (ativos e inativos).
     */
    get size(): number {
        return this.handlers.size;
    }
}

/**
 * Registro completo de interceptors de requisição, resposta e erro.
 */
export class InterceptorRegistry {
    readonly request = new InterceptorManager<RequestInterceptorHandler>();
    readonly response = new InterceptorManager<ResponseInterceptorHandler<any>>();
    readonly error = new InterceptorManager<ErrorInterceptorHandler>();

    /**
     * Remove todos os interceptors de request, response e error.
     */
    clearAll(): void {
        this.request.clear();
        this.response.clear();
        this.error.clear();
    }
}

export function createInterceptors(): InterceptorRegistry {
    return new InterceptorRegistry();
}
