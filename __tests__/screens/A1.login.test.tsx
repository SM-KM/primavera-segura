import { REFRESH_TOKEN_KEY } from '@/services/auth/authService';
import { createServices, setServices } from '@/services/container';
import { ACCOUNTS, createTestEnv, fillLogin, fireEvent, pressRole, relaunchApp, renderApp, screen, waitFor, type TestEnv } from '../helpers/testApp';

/** A1 · Inicio de sesión — actions 1–5 + contents + back-end calls. */
describe('A1 · Inicio de sesión', () => {
  let env: TestEnv;
  beforeEach(() => {
    env = createTestEnv();
  });

  it('shows institutional e-mail, password with show/hide, remember session and the demo disclaimer', async () => {
    await renderApp('/');
    expect(await screen.findByText('Bienvenido de nuevo')).toBeTruthy();
    expect(screen.getByLabelText('Correo institucional')).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Recordar sesión' })).toBeTruthy();
    expect(screen.getByText('ENTORNO DE DEMOSTRACIÓN')).toBeTruthy();
    expect(screen.getByTestId('login-password').props.secureTextEntry).toBe(true);
    await pressRole('Mostrar contraseña');
    expect(screen.getByTestId('login-password').props.secureTextEntry).toBe(false);
  });

  it('1 · signs in as Field Responder → R1 Inicio del rescatista', async () => {
    await renderApp('/login');
    await fillLogin(ACCOUNTS.responder);
    await waitFor(() => expect(screen).toHavePathname('/responder'));
    expect(await screen.findByText(/Ana/)).toBeTruthy();
  });

  it('2 · signs in as Coordinator → C1 Resumen operativo', async () => {
    await renderApp('/login');
    await fillLogin(ACCOUNTS.coordinator);
    await waitFor(() => expect(screen).toHavePathname('/coordinador'));
    expect(await screen.findByText('Resumen operativo')).toBeTruthy();
  });

  it('3 · signs in as Administrator → AD1 Inicio del administrador', async () => {
    await renderApp('/login');
    await fillLogin(ACCOUNTS.admin);
    await waitFor(() => expect(screen).toHavePathname('/admin'));
    expect(await screen.findByText(/Hola, Elena/)).toBeTruthy();
  });

  it('4a · wrong credentials → inline error, stays on A1', async () => {
    await renderApp('/login');
    await fillLogin(ACCOUNTS.responder, 'incorrecta');
    expect(await screen.findByTestId('login-error')).toBeTruthy();
    expect(screen.getByText(/Correo o contraseña incorrectos/)).toBeTruthy();
    expect(screen).toHavePathname('/login');
  });

  it('4b · locked account → inline error', async () => {
    await renderApp('/login');
    await fillLogin(ACCOUNTS.locked);
    expect(await screen.findByText(/Tu cuenta está bloqueada/)).toBeTruthy();
    expect(screen).toHavePathname('/login');
  });

  it('validates required fields before calling AUTH', async () => {
    await renderApp('/login');
    await fillLogin('', '');
    expect(await screen.findByText('Ingresa tu correo institucional.')).toBeTruthy();
    expect(screen.getByText('Ingresa tu contraseña.')).toBeTruthy();
    expect(env.server.called('POST', '/auth/authorize')).toBe(false);
  });

  it('5 · Recuperar acceso → reset e-mail sent (POST /auth/recover)', async () => {
    await renderApp('/login');
    await screen.findByTestId('login-email');
    await fireEvent.changeText(screen.getByTestId('login-email'), ACCOUNTS.responder);
    await pressRole('Recuperar acceso');
    expect(await screen.findByTestId('login-notice')).toBeTruthy();
    expect(env.server.db.recoverRequests).toContain(ACCOUNTS.responder);
  });

  it('uses OAuth 2.0 + PKCE and the JWT carries the role claim', async () => {
    await renderApp('/login');
    await fillLogin(ACCOUNTS.coordinator);
    await waitFor(() => expect(env.services.auth.getSession()).not.toBeNull());
    const authorize = env.server.requestLog.find((r) => r.path === '/auth/authorize')!.body as Record<string, string>;
    const token = env.server.requestLog.find((r) => r.path === '/auth/token')!.body as Record<string, string>;
    expect(authorize.code_challenge_method).toBe('S256');
    expect(authorize.code_challenge).toBeTruthy();
    expect(token.grant_type).toBe('authorization_code');
    expect(token.code_verifier).toBeTruthy();
    expect(env.services.auth.getSession()!.claims.role).toBe('coordinator');
  });

  it('DEVICE · "Recordar sesión" keeps the refresh token in secure storage; unchecked does not', async () => {
    await renderApp('/login');
    await fillLogin(ACCOUNTS.responder);
    await waitFor(() => expect(screen).toHavePathname('/responder'));
    expect(await env.secure.getItem(REFRESH_TOKEN_KEY)).toBeTruthy();
  });

  it('DEVICE · without "Recordar sesión" nothing is persisted', async () => {
    await renderApp('/login');
    await pressRole('Recordar sesión', 'checkbox');
    await fillLogin(ACCOUNTS.responder);
    await waitFor(() => expect(screen).toHavePathname('/responder'));
    expect(await env.secure.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  it('restores a remembered session at launch and skips A1', async () => {
    await renderApp('/login');
    await fillLogin(ACCOUNTS.admin);
    await waitFor(() => expect(screen).toHavePathname('/admin'));
    const stored = await env.secure.getItem(REFRESH_TOKEN_KEY);
    // New app launch with the same device storage.
    setServices(createServices({ mockServer: env.server, storage: env.storage, secure: env.secure, connectivity: env.services.connectivity }));
    expect(stored).toBeTruthy();
    await relaunchApp('/');
    await waitFor(() => expect(screen).toHavePathname('/admin'));
  });
});
