import { ACCOUNTS, createTestEnv, fillLogin, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** C4 · Brigadas y misiones — actions 1–3 + contents + back-end calls. */
describe('C4 · Brigadas y misiones', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('coordinator');
    await fireEvent.press(await screen.findByTestId('tab-brigadas'));
    await screen.findByText('4 en campo');
  });

  it('shows availability (4 in field, 2 available), the new-assignment form and field tracking cards', async () => {
    expect(screen.getByText('2 disponibles')).toBeTruthy();
    expect(screen.getByText('24 integrantes')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Asignar misión a Charlie' })).toBeTruthy();
    expect(screen.getByTestId('brigade-card-b-bravo')).toBeTruthy();
    expect(screen.getByTestId('brigade-card-b-alfa')).toBeTruthy();
    expect(screen.getByText('En ruta · Llegada en 12 min')).toBeTruthy();
    expect(screen.getAllByText(/GPS \d\d:\d\d/).length).toBeGreaterThan(0);
    expect(env.server.called('GET', '/brigades/positions')).toBe(true);
    expect(env.server.requestLog.some((r) => r.path === '/incidents' && r.query?.status === 'pendientes')).toBe(true);
  });

  it('validates the instruction before assigning', async () => {
    await fireEvent.press(await screen.findByTestId('assign-mission'));
    expect(await screen.findByText(/Escribe una instrucción clara/)).toBeTruthy();
    expect(env.server.called('POST', '/missions')).toBe(false);
  });

  it('1 · Asignar misión → POST /missions (+ push) and the brigade appears in the field', async () => {
    await screen.findByRole('button', { name: 'Asignar misión a Charlie' });
    await fireEvent.changeText(screen.getByTestId('mission-instruction'), 'Verificar desde un punto seguro e informar.');
    await fireEvent.press(screen.getByTestId('assign-mission'));
    expect(await screen.findByText(/Misión asignada a Brigada Charlie/)).toBeTruthy();
    expect(await screen.findByText('5 en campo')).toBeTruthy();
    expect(screen.getByText('1 disponibles')).toBeTruthy();
    const charlie = env.server.db.brigades.find((b) => b.id === 'b-charlie')!;
    expect(charlie.status).toBe('in_field');
    expect(env.server.db.incidents.find((i) => i.id === charlie.mission!.incidentId)!.status).toBe('asignado');
  });

  it('1 · (system-triggered) the assigned brigade sees the mission on R1', async () => {
    await screen.findByRole('button', { name: 'Asignar misión a Charlie' });
    await fireEvent.changeText(screen.getByTestId('mission-instruction'), 'Verificar humo en la ladera poniente.');
    await fireEvent.press(screen.getByTestId('assign-mission'));
    await screen.findByText(/Misión asignada a Brigada Charlie/);

    // Elisa (Brigada Charlie) opens the app.
    await env.services.auth.logout();
    await fillLogin(ACCOUNTS.responderCharlie);
    await waitFor(() => expect(screen).toHavePathname('/responder'));
    expect(await screen.findByTestId('mission-card')).toBeTruthy();
    expect(screen.getByText(/INC-026-049/)).toBeTruthy();
  });

  it('2 · Ver mapa → C3 Zonas críticas', async () => {
    await pressRole('Ver mapa');
    await waitFor(() => expect(screen).toHavePathname('/coordinador/zonas'));
  });

  it('3 · Tab Informes → C5 Reportes', async () => {
    await fireEvent.press(screen.getByTestId('tab-informes'));
    await waitFor(() => expect(screen).toHavePathname('/coordinador/informes'));
  });
});
