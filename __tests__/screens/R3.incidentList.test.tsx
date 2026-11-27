import { createTestEnv, fireEvent, pressRole, relaunchApp, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** R3 · Lista de incidentes — actions 1–4 + contents + back-end calls. */
describe('R3 · Lista de incidentes', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('responder');
    await fireEvent.press(await screen.findByTestId('tab-incidentes'));
    await screen.findByTestId('incident-list');
  });

  it('shows search, filter chips with counts (Activos 12 / Misiones 1 / Cerrados 36) and prioritised cards', async () => {
    expect(screen.getByLabelText('Buscar por nombre, folio o zona')).toBeTruthy();
    expect(await screen.findByRole('radio', { name: 'Activos 12' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Misiones 1' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Cerrados 36' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Prioridad' })).toBeTruthy();
    // Priority sort: high severity first, with owner shown.
    expect(screen.getAllByText(/Alta ·/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Brigada Bravo').length).toBeGreaterThan(0);
    const call = env.server.requestLog.find((r) => r.path === '/incidents');
    expect(call?.query).toMatchObject({ status: 'activos', sort: 'priority', page: 1 });
  });

  it('1 · Tap incident card → R4 Detalle de incidente', async () => {
    await fireEvent.press(screen.getByTestId('incident-inc-038'));
    await waitFor(() => expect(screen).toHavePathname('/incidentes/inc-038'));
  });

  it('2 · Registrar incidente → R5', async () => {
    await pressRole('Registrar incidente');
    await waitFor(() => expect(screen).toHavePathname('/responder/incidentes/nuevo'));
  });

  it('3a · Search → list re-queried by folio, name or zone', async () => {
    await fireEvent.changeText(screen.getByTestId('incident-search'), 'Colli');
    await waitFor(() => expect(screen.queryByTestId('incident-inc-041')).toBeNull());
    expect(await screen.findByTestId('incident-inc-029')).toBeTruthy();
    expect(env.server.requestLog.some((r) => r.path === '/incidents' && r.query?.q === 'Colli')).toBe(true);
  });

  it('3b · Filters → Misiones shows only my mission, Cerrados shows closed cases', async () => {
    await pressRole('Misiones 1', 'radio');
    await waitFor(() => expect(screen.queryByTestId('incident-inc-038')).toBeNull());
    expect(await screen.findByTestId('incident-inc-041')).toBeTruthy();
    await pressRole('Cerrados 36', 'radio');
    expect((await screen.findAllByText(/Incidente cerrado/)).length).toBe(20); // first page
  });

  it('3c · Sort by most recent re-queries the API', async () => {
    await pressRole('Más recientes', 'radio');
    expect(await screen.findByTestId('incident-list')).toBeTruthy();
    await waitFor(() => expect(env.server.requestLog.some((r) => r.path === '/incidents' && r.query?.sort === 'recent')).toBe(true));
  });

  it('4 · Tab Mapa → R2 Mapa operativo', async () => {
    await fireEvent.press(screen.getByTestId('tab-mapa'));
    await waitFor(() => expect(screen).toHavePathname('/responder/mapa'));
  });

  it('DEVICE · cached list for offline reading', async () => {
    env.goOffline();
    await relaunchApp('/responder/incidentes');
    expect(await screen.findByText('Sin conexión · lista guardada en el dispositivo.')).toBeTruthy();
    expect(screen.getByTestId('incident-inc-041')).toBeTruthy();
  });
});
