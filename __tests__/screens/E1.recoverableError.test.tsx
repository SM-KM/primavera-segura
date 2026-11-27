import { config } from '@/constants/config';
import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** E1 · Error recuperable CON-02 — actions 1–3 + contents. */
describe('E1 · Error recuperable', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('responder');
    for (const title of ['A', 'B', 'C']) await env.services.sync.queue.enqueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title } });
    await fireEvent.press(await screen.findByTestId('tab-perfil'));
    await pressRole('Sincronización y mapas');
    env.goOffline();
    await fireEvent.press(await screen.findByTestId('sync-now'));
    await waitFor(() => expect(screen).toHavePathname('/error-sincronizacion'));
  });

  it('explains the failure (CON-02), shows 3 protected changes, last attempt and safety advice', async () => {
    expect(await screen.findByText('CON-02')).toBeTruthy();
    expect(await screen.findByText('3 cambios protegidos')).toBeTruthy();
    expect(screen.getByText(/Último intento/)).toBeTruthy();
    expect(screen.getByText('Recomendación de seguridad')).toBeTruthy();
  });

  it('1 · Reintentar sincronización (signal back) → R8 with the queue emptied', async () => {
    env.goOnline();
    await pressRole('Reintentar sincronización');
    await waitFor(() => expect(screen).toHavePathname('/responder/perfil/sincronizacion'));
    expect(await env.services.sync.pendingCount()).toBe(0);
  });

  it('1b · Reintentar sin señal → stays on E1, data still protected', async () => {
    await pressRole('Reintentar sincronización');
    expect(await screen.findByTestId('still-failing')).toBeTruthy();
    expect(await env.services.sync.pendingCount()).toBe(3);
  });

  it('2 · Continuar sin conexión → R1 Inicio del rescatista', async () => {
    await pressRole('Continuar sin conexión');
    await waitFor(() => expect(screen).toHavePathname('/responder'));
  });

  it('3 · Consultar ayuda → help article', async () => {
    await pressRole('Consultar ayuda');
    expect(env.linker.openUrl).toHaveBeenCalledWith(config.helpUrl);
  });
});
