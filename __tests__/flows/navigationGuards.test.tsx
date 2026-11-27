import { ACCOUNTS, createTestEnv, deepLink, fillLogin, renderApp, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** Route-level RBAC and session handling across the three role areas. */
describe('Navigation guards & session', () => {
  let env: TestEnv;
  beforeEach(() => {
    env = createTestEnv();
  });

  it('signed-out users opening a protected route land on A1', async () => {
    await renderApp('/responder/incidentes');
    await waitFor(() => expect(screen).toHavePathname('/login'));
  });

  it('a responder cannot open the admin area by deep link', async () => {
    await signInAs('responder');
    await deepLink('/admin/usuarios');
    await waitFor(() => expect(screen).toHavePathname('/responder'));
    expect(env.server.called('GET', '/users')).toBe(false);
  });

  it('a coordinator cannot open the admin or responder areas', async () => {
    await signInAs('coordinator');
    await deepLink('/admin');
    await waitFor(() => expect(screen).toHavePathname('/coordinador'));
    await deepLink('/responder/perfil');
    await waitFor(() => expect(screen).toHavePathname('/coordinador'));
  });

  it('signed-in users are kept out of A1', async () => {
    await signInAs('admin');
    await deepLink('/login');
    await waitFor(() => expect(screen).toHavePathname('/admin'));
  });

  it('a revoked session (account suspended by an admin) sends the user back to A1', async () => {
    await renderApp('/login');
    await fillLogin(ACCOUNTS.responder);
    await waitFor(() => expect(screen).toHavePathname('/responder'));
    // Admin suspends Ana on the server → her JWT and refresh token stop working.
    env.server.db.users.find((u) => u.id === 'u-res-1')!.status = 'suspended';
    await env.services.api.me.get().catch(() => undefined);
    await waitFor(() => expect(screen).toHavePathname('/login'));
  });
});
