import { createHttpClient } from '@/services/http/client';
import { ApiError, ForbiddenError, NetworkError, TimeoutError, UnauthorizedError } from '@/services/http/errors';
import type { Transport } from '@/services/http/transport';
import { buildQuery } from '@/services/http/transport';

describe('HTTP client · JWT, RBAC 403, refresh, timeouts', () => {
  it('every API call carries the JWT from A1', async () => {
    const transport = jest.fn<ReturnType<Transport>, Parameters<Transport>>(async () => ({ status: 200, body: { ok: true } }));
    const http = createHttpClient(transport, { getAccessToken: () => 'jwt-123', refresh: async () => null });
    await http.get('/incidents');
    expect(transport.mock.calls[0][0].headers.Authorization).toBe('Bearer jwt-123');
  });

  it('anonymous calls (login/recover) do not send the token', async () => {
    const transport = jest.fn<ReturnType<Transport>, Parameters<Transport>>(async () => ({ status: 200, body: {} }));
    const http = createHttpClient(transport, { getAccessToken: () => 'jwt-123', refresh: async () => null });
    await http.post('/auth/recover', { email: 'a@b.c' }, { anonymous: true });
    expect(transport.mock.calls[0][0].headers.Authorization).toBeUndefined();
  });

  it('403 → ForbiddenError (SEG-403) and a "forbidden" event so the app shows E2', async () => {
    const http = createHttpClient(async () => ({ status: 403, body: { message: 'Sin permiso', permission: 'users:manage' } }));
    const listener = jest.fn();
    http.events.on('forbidden', listener);
    await expect(http.get('/users')).rejects.toBeInstanceOf(ForbiddenError);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ path: '/users', method: 'GET' }));
  });

  it('401 → refreshes once and retries with the new token', async () => {
    let calls = 0;
    const transport: Transport = async (req) => {
      calls++;
      return req.headers.Authorization === 'Bearer new' ? { status: 200, body: 'ok' } : { status: 401, body: {} };
    };
    const refresh = jest.fn(async () => 'new');
    const http = createHttpClient(transport, { getAccessToken: () => 'old', refresh });
    await expect(http.get('/me')).resolves.toBe('ok');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(calls).toBe(2);
  });

  it('401 after a failed refresh → UnauthorizedError + "unauthorized" event (session ends)', async () => {
    const http = createHttpClient(async () => ({ status: 401, body: {} }), { getAccessToken: () => 'old', refresh: async () => null });
    const listener = jest.fn();
    http.events.on('unauthorized', listener);
    await expect(http.get('/me')).rejects.toBeInstanceOf(UnauthorizedError);
    expect(listener).toHaveBeenCalled();
  });

  it('other errors → ApiError with code and message', async () => {
    const http = createHttpClient(async () => ({ status: 422, body: { code: 'validation_error', message: 'Faltan campos' } }));
    await expect(http.post('/incidents', {})).rejects.toMatchObject({ status: 422, code: 'validation_error', message: 'Faltan campos' });
    await expect(http.post('/incidents', {})).rejects.toBeInstanceOf(ApiError);
  });

  it('network failures propagate as NetworkError (offline-first callers queue the write)', async () => {
    const http = createHttpClient(async () => {
      throw new NetworkError();
    });
    await expect(http.get('/incidents')).rejects.toBeInstanceOf(NetworkError);
  });

  it('enforces a time budget: requests over timeoutMs fail with TimeoutError', async () => {
    jest.useFakeTimers();
    const http = createHttpClient(() => new Promise(() => undefined));
    const p = http.get('/stats/compare', { timeoutMs: 5000 });
    jest.advanceTimersByTime(5001);
    await expect(p).rejects.toBeInstanceOf(TimeoutError);
    jest.useRealTimers();
  });

  it('serialises query strings and skips empty values', () => {
    expect(buildQuery({ status: 'activos', q: '', page: 1, x: undefined })).toBe('?status=activos&page=1');
  });
});
