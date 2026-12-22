export class ApiError extends Error {
    readonly status: number;
    readonly detail: string | Record<string, unknown> | null;
    readonly response: Response;

    constructor(
        status: number,
        detail: string | Record<string, unknown> | null,
        response: Response
    ) {
        const message =
            typeof detail === 'string'
                ? detail
                : detail && typeof detail === 'object' && 'message' in detail
                    ? String((detail as { message?: unknown }).message)
                    : `Request failed with status ${status}`;
        super(message, {
            cause: message
        });
        this.status = status;
        this.detail = detail;
        this.response = response;
        this.name = 'ApiError';
        Object.setPrototypeOf(this, ApiError.prototype);
    }

    get isNotFound(): boolean {
        return this.status === 404;
    }

    get isInternalServerError(): boolean {
        return this.status === 500;
    }

    get isUnauthorized(): boolean {
        return this.status === 401;
    }

    get isForbidden(): boolean {
        return this.status === 403;
    }
}
