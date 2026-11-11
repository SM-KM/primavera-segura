export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** HTTP 403 from the RBAC check → E2 · Acceso denegado (SEG-403). */
export class ForbiddenError extends ApiError {
  constructor(message = 'Esta función requiere otro rol.', public permission?: string) {
    super(403, 'SEG-403', message);
    this.name = 'ForbiddenError';
  }
}

export class UnauthorizedError extends ApiError {
  constructor(message = 'Tu sesión expiró.', code = 'unauthorized') {
    super(401, code, message);
    this.name = 'UnauthorizedError';
  }
}

/** No signal / request never reached the server → work offline, queue writes. */
export class NetworkError extends Error {
  constructor(message = 'Sin conexión') {
    super(message);
    this.name = 'NetworkError';
  }
}

/** Request exceeded its time budget (spatial queries / comparisons < 5 s). */
export class TimeoutError extends Error {
  constructor(public timeoutMs: number) {
    super(`La consulta superó ${timeoutMs / 1000} s`);
    this.name = 'TimeoutError';
  }
}

export const isNetworkError = (e: unknown): e is NetworkError => e instanceof NetworkError || e instanceof TimeoutError;
export const isForbidden = (e: unknown): e is ForbiddenError => e instanceof ForbiddenError;
