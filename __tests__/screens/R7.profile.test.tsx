import { REFRESH_TOKEN_KEY } from '@/services/auth/authService';
import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** R7 · Mi perfil — actions 1–4 + contents + back-end calls. */
describe('R7 · Mi perfil', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('responder');
    await fireEvent.press(await screen.findByTestId('tab-perfil'));
    await screen.findByText('Preferencias operativas');
  });

  it('shows identity, role and brigade, preference toggles, sync & maps, accessibility, language and security (GET /me)', async () => {
    expect(screen.getByText('Ana Torres')).toBeTruthy();
    expect(screen.getByText('ana.torres@brigadas.demo')).toBeTruthy();
    expect(screen.getByText('Rescatista')).toBeTruthy();
    expect(screen.getByText('Bravo')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Notificaciones de misión' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Compartir ubicación en misión' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Descargar con datos móviles' })).toBeTruthy();
    expect(screen.getByText('Español')).toBeTruthy();
    expect(screen.getByText('Seguridad de la cuenta')).toBeTruthy();
    expect(env.server.called('GET', '/me')).toBe(true);
  });

  it('1 · Sincronización y mapas → R8 Sincronización', async () => {
    await pressRole('Sincronización y mapas');
    await waitFor(() => expect(screen).toHavePathname('/responder/perfil/sincronizacion'));
  });

  it('2 · Admin-only function (roles) → E2 Acceso denegado (API answers 403)', async () => {
    await pressRole('Funciones de administración');
    await waitFor(() => expect(screen).toHavePathname('/acceso-denegado'));
    expect(env.server.called('GET', '/stats/admin')).toBe(true);
    // Session is kept.
    expect(env.services.auth.getSession()).not.toBeNull();
  });

  it('3 · Cerrar sesión → A1 Inicio de sesión (POST /auth/logout revokes tokens)', async () => {
    const refresh = env.services.auth.getSession()!.refreshToken;
    await pressRole('Cerrar sesión');
    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(env.server.called('POST', '/auth/logout')).toBe(true);
    expect(env.server.db.revokedRefreshTokens.has(refresh)).toBe(true);
    expect(await env.secure.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  it('4 · Toggle preferences → saved instantly (PATCH /me/preferences)', async () => {
    const sw = screen.getByRole('switch', { name: 'Compartir ubicación en misión' });
    expect(sw.props.value).toBe(true);
    await fireEvent(sw, 'valueChange', false);
    expect(screen.getByRole('switch', { name: 'Compartir ubicación en misión' }).props.value).toBe(false);
    await waitFor(() => expect(env.server.db.users[0].preferences.shareLocation).toBe(false));
    expect(env.server.called('PATCH', '/me/preferences')).toBe(true);
  });

  it('DEVICE · accessibility high-contrast toggle is persisted', async () => {
    await fireEvent(screen.getByRole('switch', { name: 'Accesibilidad · Alto contraste' }), 'valueChange', true);
    await waitFor(() => expect(env.server.db.users[0].preferences.highContrast).toBe(true));
  });
});
