import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** R4 · Detalle de incidente — actions 1–5 + contents + back-end calls. */
describe('R4 · Detalle de incidente', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('responder');
    // Open it from R3 so "Back" has R3 in history.
    await fireEvent.press(await screen.findByTestId('tab-incidentes'));
    await fireEvent.press(await screen.findByTestId('incident-inc-041'));
    await screen.findByText('Excursionista lesionada');
  });

  it('shows severity & status tags, description, location with GPS precision, mini-map, team and timeline', async () => {
    expect(screen.getByText('Alta · Rescate')).toBeTruthy();
    expect(screen.getByText('En ruta')).toBeTruthy();
    expect(screen.getByText(/Lesión de tobillo/)).toBeTruthy();
    expect(screen.getByText(/Precisión GPS ±8 m/)).toBeTruthy();
    expect(screen.getByTestId('detail-map')).toBeTruthy();
    expect(await screen.findByText('Brigada Bravo')).toBeTruthy();
    expect(await screen.findByText('Misión asignada a Bravo')).toBeTruthy();
    expect(screen.getByText('Brigada en ruta')).toBeTruthy();
    await waitFor(() => expect(env.server.called('GET', '/brigades/b-bravo/position')).toBe(true));
    expect(env.server.called('GET', '/incidents/inc-041/timeline')).toBe(true);
  });

  it('1 · Ver mapa → R2 Mapa operativo', async () => {
    await pressRole('Ver mapa');
    await waitFor(() => expect(screen).toHavePathname('/responder/mapa'));
    expect(screen).toHaveSearchParams({ incidente: 'inc-041' });
  });

  it('2a · Actualizar estado → status changes (PATCH /incidents/{id}/status)', async () => {
    await fireEvent.press(screen.getByTestId('update-status'));
    await pressRole('En atención');
    expect(await screen.findByText('Estado actualizado: En atención.')).toBeTruthy();
    expect(env.server.db.incidents.find((i) => i.id === 'inc-041')!.status).toBe('en_atencion');
  });

  it('2b · Actualizar estado offline → queued, nothing lost', async () => {
    env.goOffline();
    await fireEvent.press(screen.getByTestId('update-status'));
    await pressRole('Cerrado');
    expect(await screen.findByText(/el cambio de estado se guardó/)).toBeTruthy();
    const queue = await env.services.sync.queue.list();
    expect(queue).toHaveLength(1);
    expect(queue[0]).toMatchObject({ kind: 'incident.status', payload: { incidentId: 'inc-041', status: 'cerrado' } });
    expect(env.server.db.incidents.find((i) => i.id === 'inc-041')!.status).toBe('en_ruta');
  });

  it('3 · Añadir avance → new timeline event (POST /incidents/{id}/events)', async () => {
    await pressRole('Añadir avance');
    await fireEvent.changeText(await screen.findByLabelText('¿Qué ocurrió?'), 'Paciente estabilizada en sitio');
    await pressRole('Guardar avance');
    expect(await screen.findByText('Paciente estabilizada en sitio')).toBeTruthy();
    expect(env.server.called('POST', '/incidents/inc-041/events')).toBe(true);
  });

  it('3b · Añadir avance offline → shown locally and queued', async () => {
    env.goOffline();
    await pressRole('Añadir avance');
    await fireEvent.changeText(await screen.findByLabelText('¿Qué ocurrió?'), 'Sin señal en la cañada');
    await pressRole('Guardar avance');
    expect(await screen.findByText('Sin señal en la cañada')).toBeTruthy();
    expect(screen.getByText('Pendiente de sincronizar')).toBeTruthy();
    expect(await env.services.sync.pendingCount()).toBe(1);
  });

  it('4 · Back (←) → R3 Lista de incidentes', async () => {
    await pressRole('Volver');
    await waitFor(() => expect(screen).toHavePathname('/responder/incidentes'));
  });

  it('5 · Edit without permission (RBAC) → E2 Acceso denegado', async () => {
    await pressRole('Corregir registro');
    await fireEvent.press(await screen.findByTestId('save-edit'));
    await waitFor(() => expect(screen).toHavePathname('/acceso-denegado'));
    expect(await screen.findByText('SEG-403')).toBeTruthy();
    // The record was not modified.
    expect(env.server.db.incidents.find((i) => i.id === 'inc-041')!.title).toBe('Excursionista lesionada');
  });
});
