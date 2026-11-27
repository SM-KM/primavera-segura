import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** E2 · Acceso denegado SEG-403 — actions 1–2 + contents. */
describe('E2 · Acceso denegado', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('responder');
    await fireEvent.press(await screen.findByTestId('tab-perfil'));
    await pressRole('Funciones de administración');
    await waitFor(() => expect(screen).toHavePathname('/acceso-denegado'));
  });

  it('shows the shield, code SEG-403, current user and role, what the role can do and guidance', async () => {
    expect(await screen.findByText('SEG-403')).toBeTruthy();
    expect(screen.getByText('Esta función requiere otro rol')).toBeTruthy();
    expect(screen.getByText('Ana Torres')).toBeTruthy();
    expect(screen.getByText('Rescatista')).toBeTruthy();
    expect(screen.getByText('Registrar incidentes con ubicación y evidencia')).toBeTruthy();
    expect(screen.getByText(/solicita una revisión de rol/)).toBeTruthy();
  });

  it('keeps the session (no logout on 403)', () => {
    expect(env.services.auth.getSession()?.role).toBe('responder');
  });

  it('1 · Volver a mi inicio operativo → R1 Inicio del rescatista', async () => {
    await pressRole('Volver a mi inicio operativo');
    await waitFor(() => expect(screen).toHavePathname('/responder'));
  });

  it('2 · Contactar a coordinación → message to coordinator (POST /access-requests)', async () => {
    await pressRole('Contactar a coordinación');
    expect(await screen.findByTestId('access-request-sent')).toBeTruthy();
    expect(env.server.db.accessRequests).toHaveLength(1);
    expect(env.server.db.accessRequests[0].userId).toBe('u-res-1');
  });
});
