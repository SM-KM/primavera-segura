import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** C3 · Zonas críticas — actions 1–3 + contents + back-end calls. */
describe('C3 · Zonas críticas', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('coordinator');
    await fireEvent.press(await screen.findByTestId('tab-zonas'));
    await screen.findByTestId('zone-z-a');
  });

  it('shows filters, severity polygons and markers, legend and the A–C priority list', async () => {
    expect(screen.getByRole('radio', { name: 'Severidad' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Concentración' })).toBeTruthy();
    expect(screen.getByTestId('zone-z-b')).toBeTruthy();
    expect(screen.getByTestId('zone-z-c')).toBeTruthy();
    expect(await screen.findByTestId('pin-inc-041')).toBeTruthy();
    expect(screen.getByLabelText('Leyenda de severidad')).toBeTruthy();
    expect(screen.getByText('Zona A')).toBeTruthy();
    expect(screen.getByText('Zona B')).toBeTruthy();
    expect(screen.getByText('Zona C')).toBeTruthy();
    expect(env.server.requestLog.find((r) => r.path === '/zones/hotspots')?.query?.metric).toBe('severity');
    expect(env.server.called('GET', '/geo/incidents')).toBe(true);
  });

  it('1a · Tap marker → R4 Detalle de incidente', async () => {
    await fireEvent.press(await screen.findByTestId('pin-inc-038'));
    await waitFor(() => expect(screen).toHavePathname('/incidentes/inc-038'));
  });

  it('1b · Tap zone → R4 of the most severe incident in that zone', async () => {
    await screen.findByTestId('pin-inc-041');
    await fireEvent.press(screen.getByTestId('zone-z-a'));
    await waitFor(() => expect(screen).toHavePathname('/incidentes/inc-041'));
  });

  it('2 · Filters, zoom, layers → map updates', async () => {
    expect(screen.queryByTestId('brigade-b-bravo')).toBeNull();
    await pressRole('Brigadas', 'radio');
    expect(await screen.findByTestId('brigade-b-bravo')).toBeTruthy();
    expect(env.server.requestLog.some((r) => r.path === '/zones/hotspots' && r.query?.metric === 'brigades')).toBe(true);
    await pressRole('Acercar');
    await pressRole('Capas');
    await fireEvent(await screen.findByRole('switch', { name: 'Senderos' }), 'valueChange', false);
    await waitFor(() => expect(screen.queryByTestId('layer-t-1')).toBeNull());
  });

  it('3 · Tab Brigadas → C4 Brigadas y misiones', async () => {
    await fireEvent.press(screen.getByTestId('tab-brigadas'));
    await waitFor(() => expect(screen).toHavePathname('/coordinador/brigadas'));
  });
});
