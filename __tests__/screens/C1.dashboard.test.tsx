import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** C1 · Resumen operativo — actions 1–5 + contents + back-end calls. */
describe('C1 · Resumen operativo', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('coordinator');
    await screen.findByTestId('kpi-active');
  });

  it('shows KPIs (active incidents, brigades in field, reports, avg. response), bar chart, donut and available brigades', async () => {
    expect(screen.getByLabelText('Incidentes activos: 12')).toBeTruthy();
    expect(screen.getByLabelText('Brigadas en campo: 4 / 6')).toBeTruthy();
    expect(screen.getByLabelText('Reportados en el periodo: 48')).toBeTruthy();
    expect(screen.getByLabelText('Respuesta promedio: 18 min')).toBeTruthy();
    expect(screen.getByTestId('bar-chart')).toBeTruthy();
    expect(screen.getByTestId('donut-chart')).toBeTruthy();
    expect(screen.getByLabelText('Cerrados: 36')).toBeTruthy();
    expect(await screen.findByText('2 brigadas disponibles')).toBeTruthy();
    expect(screen.getByText(/Charlie y Foxtrot/)).toBeTruthy();
    expect(screen.queryByTestId('data-confidence-alert')).toBeNull();
  });

  it('calls API GET /stats/summary?from=&to= and GET /brigades?status=available', () => {
    const summary = env.server.requestLog.find((r) => r.path === '/stats/summary');
    expect(summary?.query).toMatchObject({ from: expect.any(String), to: expect.any(String) });
    expect(env.server.requestLog.some((r) => r.path === '/brigades' && r.query?.status === 'available')).toBe(true);
  });

  it('1 · Comparar → C2 Comparación histórica', async () => {
    await pressRole('Comparar →');
    await waitFor(() => expect(screen).toHavePathname('/coordinador/comparacion'));
  });

  it('2 · Asignar → (available brigades) → C4 Brigadas y misiones', async () => {
    await fireEvent.press(screen.getByTestId('available-brigades'));
    await waitFor(() => expect(screen).toHavePathname('/coordinador/brigadas'));
  });

  it('3 · Tab Zonas → C3 Zonas críticas', async () => {
    await fireEvent.press(screen.getByTestId('tab-zonas'));
    await waitFor(() => expect(screen).toHavePathname('/coordinador/zonas'));
  });

  it('4 · Tab Informes → C5 Reportes', async () => {
    await fireEvent.press(screen.getByTestId('tab-informes'));
    await waitFor(() => expect(screen).toHavePathname('/coordinador/informes'));
  });

  it('5 · Too little data → data-confidence alert', async () => {
    await pressRole('Hoy', 'radio');
    expect(await screen.findByTestId('data-confidence-alert')).toBeTruthy();
    expect(screen.getByText(/El periodo tiene 6 registros/)).toBeTruthy();
  });

  it('coordinators can sign out from the header', async () => {
    await pressRole('Cerrar sesión');
    await waitFor(() => expect(screen).toHavePathname('/login'));
  });
});
