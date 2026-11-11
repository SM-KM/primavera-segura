import { config } from '@/constants/config';
import { ApiError, ForbiddenError, TimeoutError, UnauthorizedError } from './errors';
import { Emitter, type HttpEvents } from './events';
import type { Transport, TransportRequest } from './transport';

export interface RequestOptions {
  query?: TransportRequest['query'];
  body?: unknown;
  timeoutMs?: number;
  /** Skip the Authorization header (login, recover). */
  anonymous?: boolean;
}

export interface TokenProvider {
  getAccessToken(): string | null;
  /** Try to refresh the access token. Resolves to the new token or null. */
  refresh(): Promise<string | null>;
}

export interface HttpClient {
  request<T>(method: TransportRequest['method'], path: string, opts?: RequestOptions): Promise<T>;
  get<T>(path: string, opts?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  events: Emitter<HttpEvents>;
  setTokenProvider(p: TokenProvider): void;
}

function withTimeout<T>(promise: Promise<T>, ms: number, controller: AbortController): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new TimeoutError(ms));
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Every API call carries the JWT obtained in A1. 401 → one refresh attempt;
 * 403 → ForbiddenError + `forbidden` event (the app routes to E2).
 */
export function createHttpClient(transport: Transport, tokenProvider?: TokenProvider): HttpClient {
  const events = new Emitter<HttpEvents>();
  let tokens = tokenProvider;

  async function send(method: TransportRequest['method'], path: string, opts: RequestOptions, token: string | null) {
    const controller = new AbortController();
    const headers: Record<string, string> = {};
    if (!opts.anonymous && token) headers.Authorization = `Bearer ${token}`;
    return withTimeout(
      transport({ method, path, query: opts.query, body: opts.body, headers, signal: controller.signal }),
      opts.timeoutMs ?? config.defaultTimeoutMs,
      controller,
    );
  }

  async function request<T>(method: TransportRequest['method'], path: string, opts: RequestOptions = {}): Promise<T> {
    let token = opts.anonymous ? null : (tokens?.getAccessToken() ?? null);
    let res = await send(method, path, opts, token);

    if (res.status === 401 && !opts.anonymous && tokens) {
      token = await tokens.refresh();
      if (token) res = await send(method, path, opts, token);
    }

    if (res.status >= 200 && res.status < 300) return res.body as T;

    const body = (res.body ?? {}) as { code?: string; message?: string; permission?: string; details?: unknown };
    if (res.status === 403) {
      const err = new ForbiddenError(body.message, body.permission);
      events.emit('forbidden', { path, method, message: err.message });
      throw err;
    }
    if (res.status === 401) {
      if (!opts.anonymous) events.emit('unauthorized', { path });
      throw new UnauthorizedError(body.message, body.code);
    }
    throw new ApiError(res.status, body.code ?? 'error', body.message ?? 'Ocurrió un error inesperado.', body.details);
  }

  return {
    request,
    get: (path, opts) => request('GET', path, opts),
    post: (path, body, opts) => request('POST', path, { ...opts, body }),
    patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
    put: (path, body, opts) => request('PUT', path, { ...opts, body }),
    events,
    setTokenProvider: (p) => {
      tokens = p;
    },
  };
}
