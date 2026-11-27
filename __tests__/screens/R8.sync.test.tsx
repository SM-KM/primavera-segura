import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

async function openSync() {
  await fireEvent.press(await screen.findByTestId('tab-perfil'));
  await pressRole('Sincronización y mapas');
  await screen.findByTestId('connection-card');
}

/** R8 · Sincronización — actions 1–4 + contents + back-end calls. */
describe('R8 · Sincronización', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('responder');
    await env.services.sync.queue.enqueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title: 'Llegada al punto' } });
    await env.services.sync.queue.enqueue({ kind: 'incident.status', payload: { incidentId: 'inc-041', status: 'en_atencion' } });
    await env.services.sync.queue.enqueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title: 'Paciente estable' } });
    await openSync();
  });

  it('shows connection mode, last sync, pending queue (3), map packages and storage usage (x / 500 MB)', async () => {
    expect(screen.getByText('Con conexión')).toBeTruthy();
    expect(screen.getByText(/Última sincronización/)).toBeTruthy();
    expect(await screen.findByText('Cambios pendientes (3)')).toBeTruthy();
    expect(screen.getAllByText('Avance de misión')).toHaveLength(2);
    expect(screen.getByText('Cambio de estado')).toBeTruthy();
    expect(await screen.findByText('Las Planillas · Los Toboganes')).toBeTruthy();
    expect(screen.getByTestId('storage-usage').props.children.join('')).toMatch(/\/ 500 MB/);
    expect(env.server.called('GET', '/tiles/packages')).toBe(true);
  });

  it('1 · Comprobar conexión y sincronizar (ok) → queue emptied (POST /sync/batch)', async () => {
    await fireEvent.press(screen.getByTestId('sync-now'));
    expect(await screen.findByText('Sincronizado: 3 cambios enviados.')).toBeTruthy();
    expect(await env.services.sync.pendingCount()).toBe(0);
    expect(await screen.findByText('Cambios pendientes (0)')).toBeTruthy();
    expect(env.server.called('POST', '/sync/batch')).toBe(true);
    expect(env.server.db.incidents.find((i) => i.id === 'inc-041')!.status).toBe('en_atencion');
    expect(env.server.db.timeline.some((e) => e.title === 'Paciente estable')).toBe(true);
  });

  it('2 · Sync fails / signal lost → E1 Error recuperable, queue kept', async () => {
    env.goOffline();
    await fireEvent.press(screen.getByTestId('sync-now'));
    await waitFor(() => expect(screen).toHavePathname('/error-sincronizacion'));
    expect(await env.services.sync.pendingCount()).toBe(3);
  });

  it('3 · Gestionar mapas → download / delete packs', async () => {
    await pressRole('Descargar El Colli');
    expect(await screen.findByRole('button', { name: 'Eliminar El Colli' })).toBeTruthy();
    expect(screen.getByText('26 MB · Disponible sin conexión')).toBeTruthy();
    expect(env.server.called('GET', '/tiles/packages/pk-colli')).toBe(true);
    await pressRole('Eliminar El Colli');
    expect(await screen.findByRole('button', { name: 'Descargar El Colli' })).toBeTruthy();
  });

  it('4 · Back (←) → R7 Mi perfil', async () => {
    await pressRole('Volver');
    await waitFor(() => expect(screen).toHavePathname('/responder/perfil'));
  });

  it('demo · "Simular sin señal" switches to offline mode', async () => {
    await fireEvent(screen.getByRole('switch', { name: 'Simular sin señal (demo)' }), 'valueChange', true);
    expect(await screen.findByText('Sin conexión')).toBeTruthy();
    expect(env.services.connectivity.isOnline()).toBe(false);
  });
});
