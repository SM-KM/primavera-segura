import { PERMISSIONS, type PermissionKey } from '@/lib/rbac';
import { createAuthService } from '@/services/auth/authService';
import { createMemoryStore } from '@/services/device/storage';
import { createHttpClient } from '@/services/http/client';
import { ForbiddenError } from '@/services/http/errors';
import { createMockServer } from '@/services/mock/server';
import { DEMO_PASSWORD } from '@/services/mock/seed';
import type { Role } from '@/types/domain';

const EMAIL: Record<Role, string> = {
  responder: 'ana.torres@brigadas.demo',
  coordinator: 'luis.mendez@brigadas.demo',
  admin: 'elena.rosas@brigadas.demo',
};

async function clientFor(role: Role, server = createMockServer()) {
  const http = createHttpClient(server.transport);
  const auth = createAuthService(http, createMemoryStore());
  await auth.login(EMAIL[role], DEMO_PASSWORD, false);
  return { http, auth, server };
}

/** One representative endpoint per permission → the API answers 403 for roles that lack it. */
const PROBES: Partial<Record<PermissionKey, (http: Awaited<ReturnType<typeof clientFor>>['http']) => Promise<unknown>>> = {
  'incidents:edit': (h) => h.patch('/incidents/inc-041', { title: 'x' }),
  'incidents:archive': (h) => h.post('/incidents/inc-047/archive', { reason: 'duplicado' }),
  'missions:read_own': (h) => h.get('/me/mission'),
  'missions:assign': (h) => h.post('/missions', { incidentId: 'inc-049', brigadeId: 'b-charlie', instruction: 'Verificar humo' }),
  'brigades:read': (h) => h.get('/brigades'),
  'stats:read': (h) => h.get('/stats/summary'),
  'reports:generate': (h) => h.get('/reports'),
  'stats:admin': (h) => h.get('/stats/admin'),
  'users:manage': (h) => h.get('/users'),
  'roles:manage': (h) => h.get('/roles'),
  'audit:read': (h) => h.get('/audit'),
};

describe('Mock back-end · RBAC note ("If the role lacks a permission, the API answers 403")', () => {
  for (const role of ['responder', 'coordinator', 'admin'] as Role[]) {
    for (const [perm, probe] of Object.entries(PROBES) as [PermissionKey, NonNullable<(typeof PROBES)[PermissionKey]>][]) {
      const allowed = (PERMISSIONS[perm].roles as readonly Role[]).includes(role);
      it(`${role} · ${perm} → ${allowed ? 'allowed' : '403'}`, async () => {
        const { http } = await clientFor(role);
        if (allowed) await expect(probe(http)).resolves.toBeDefined();
        else await expect(probe(http)).rejects.toBeInstanceOf(ForbiddenError);
      });
    }
  }

  it('requests without a valid JWT get 401', async () => {
    const server = createMockServer();
    const res = await server.transport({ method: 'GET', path: '/incidents', headers: {} });
    expect(res.status).toBe(401);
  });

  it('PKCE: a wrong code_verifier is rejected', async () => {
    const server = createMockServer();
    const http = createHttpClient(server.transport);
    const { code } = await http.post<{ code: string }>(
      '/auth/authorize',
      { email: EMAIL.responder, password: DEMO_PASSWORD, code_challenge: 'abc', code_challenge_method: 'S256' },
      { anonymous: true },
    );
    await expect(http.post('/auth/token', { grant_type: 'authorization_code', code, code_verifier: 'wrong' }, { anonymous: true })).rejects.toMatchObject({ status: 401 });
  });

  it('refresh tokens rotate: a used refresh token cannot be replayed', async () => {
    const { auth, http } = await clientFor('responder');
    const first = auth.getSession()!.refreshToken;
    await auth.refresh();
    await expect(
      http.post('/auth/token', { grant_type: 'refresh_token', refresh_token: first }, { anonymous: true }),
    ).rejects.toMatchObject({ status: 401 });
  });
});
