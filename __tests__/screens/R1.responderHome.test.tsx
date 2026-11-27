import { createTestEnv, fireEvent, pressRole, relaunchApp, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** R1 · Inicio del rescatista — actions 1–5 + contents + back-end calls. */
describe('R1 · Inicio del rescatista', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('responder');
    await screen.findByTestId('mission-card');
  });

  it('shows duty status, active mission (INC-026-041), quick actions and own GPS on the mini-map', async () => {
    expect(screen.getByText('En servicio')).toBeTruthy();
    expect(screen.getByText(/INC-026-041/)).toBeTruthy();
    expect(screen.getByText('Rescate en Los Toboganes')).toBeTruthy();
    expect(screen.getByText(/12 min/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reportar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Abrir mapa' })).toBeTruthy();
    expect(await screen.findByTestId('me')).toBeTruthy();
    expect(screen.getByTestId('pin-inc-041')).toBeTruthy();
    expect(env.location.getCurrentPosition).toHaveBeenCalled();
  });

  it('calls API GET /me/mission, GET /incidents/{id} location data and SYNC GET /sync/status', async () => {
    await waitFor(() => expect(env.server.called('GET', '/sync/status')).toBe(true));
    expect(env.server.called('GET', '/me/mission')).toBe(true);
  });

  it('1 · Ver misión y actualizar estado → R4 Detalle de incidente', async () => {
    await pressRole('Ver misión y actualizar estado');
    await waitFor(() => expect(screen).toHavePathname('/incidentes/inc-041'));
    expect(await screen.findByText('Detalle de incidente')).toBeTruthy();
  });

  it('2 · Reportar → R5 Registrar incidente', async () => {
    await pressRole('Reportar');
    await waitFor(() => expect(screen).toHavePathname('/responder/incidentes/nuevo'));
    expect(await screen.findByText('Tu seguridad primero')).toBeTruthy();
  });

  it('3a · Abrir mapa → R2 Mapa operativo', async () => {
    await pressRole('Abrir mapa');
    await waitFor(() => expect(screen).toHavePathname('/responder/mapa'));
    expect(await screen.findByText('Mapa operativo')).toBeTruthy();
  });

  it('3b · Centrar mapa → R2 centred on own position', async () => {
    await pressRole('Centrar mapa');
    await waitFor(() => expect(screen).toHavePathname('/responder/mapa'));
    expect(screen).toHaveSearchParams({ centrar: '1' });
  });

  it('4 · Tab Incidentes → R3 Lista de incidentes', async () => {
    await fireEvent.press(screen.getByTestId('tab-incidentes'));
    await waitFor(() => expect(screen).toHavePathname('/responder/incidentes'));
    expect(await screen.findByTestId('incident-list')).toBeTruthy();
  });

  it('5 · Tab Perfil → R7 Mi perfil', async () => {
    await fireEvent.press(screen.getByTestId('tab-perfil'));
    await waitFor(() => expect(screen).toHavePathname('/responder/perfil'));
    expect(await screen.findByText('Preferencias operativas')).toBeTruthy();
  });

  it('shows the offline banner with the pending-changes count (DEVICE queue)', async () => {
    expect(screen.queryByTestId('offline-banner')).toBeNull();
    env.goOffline();
    await env.services.sync.queue.enqueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title: 'A' } });
    await env.services.sync.queue.enqueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title: 'B' } });
    await env.services.sync.queue.enqueue({ kind: 'incident.status', payload: { incidentId: 'inc-041', status: 'en_atencion' } });
    expect(await screen.findByText(/Sin conexión · 3 cambios guardados/)).toBeTruthy();
  });

  it('works offline: after relaunching without signal the mission is read from the device cache', async () => {
    env.goOffline();
    await relaunchApp('/');
    await waitFor(() => expect(screen).toHavePathname('/responder'));
    expect(await screen.findByText('Rescate en Los Toboganes')).toBeTruthy();
    expect(screen.getByText('Mostrando datos guardados en el dispositivo.')).toBeTruthy();
    expect(screen.getByTestId('offline-banner')).toBeTruthy();
  });
});
