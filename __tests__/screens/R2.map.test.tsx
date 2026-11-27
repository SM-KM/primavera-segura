import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** R2 · Mapa operativo — actions 1–5 + contents + back-end calls. */
describe('R2 · Mapa operativo', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('responder');
    await fireEvent.press(await screen.findByTestId('tab-mapa'));
    await screen.findByText('Mapa operativo');
    await screen.findByTestId('pin-inc-041');
  });

  it('shows search, base layers, pins by type & severity, controls, legend and the selected-incident card', async () => {
    expect(screen.getByLabelText('Buscar sendero, zona o incidente')).toBeTruthy();
    expect(screen.getByTestId('pin-inc-038')).toBeTruthy();
    expect(screen.getByTestId('layer-t-1')).toBeTruthy(); // trail
    expect(screen.getByTestId('layer-s-1')).toBeTruthy(); // stream
    expect(screen.getByTestId('layer-f-1')).toBeTruthy(); // forest
    expect(screen.getByLabelText('Leyenda de severidad')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Acercar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Capas' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mi ubicación' })).toBeTruthy();
    expect(await screen.findByTestId('selected-incident')).toBeTruthy();
    expect(env.server.called('GET', '/geo/incidents')).toBe(true);
  });

  it('1 · Tap pin / Ver detalle → R4 Detalle de incidente', async () => {
    await fireEvent.press(screen.getByTestId('pin-inc-041'));
    await pressRole('Ver detalle');
    await waitFor(() => expect(screen).toHavePathname('/incidentes/inc-041'));
  });

  it('2 · Pin of another incident → R3 Lista de incidentes', async () => {
    await fireEvent.press(screen.getByTestId('pin-inc-038'));
    expect(await screen.findByText('Búsqueda de senderista')).toBeTruthy();
    await pressRole('Ver en la lista');
    await waitFor(() => expect(screen).toHavePathname('/responder/incidentes'));
    expect(screen).toHaveSearchParams({ q: 'Río Caliente' });
  });

  it('3 · Iniciar ruta al incidente → route drawn on map (API GET /routes)', async () => {
    await screen.findByText(/Iniciar ruta al incidente · \d+,\d km/);
    await pressRole(/Iniciar ruta al incidente/);
    expect(await screen.findByTestId('route-line')).toBeTruthy();
    expect(screen.getByTestId('route-info')).toBeTruthy();
    expect(env.server.called('GET', '/routes')).toBe(true);
  });

  it('4a · Search → trail and incident results (GEO GET /trails?q=)', async () => {
    await fireEvent.changeText(screen.getByTestId('map-search'), 'Toboganes');
    expect(await screen.findByText('Sendero Los Toboganes')).toBeTruthy();
    expect(screen.getByText('INC-026-041 · Excursionista lesionada')).toBeTruthy();
    expect(env.server.called('GET', '/trails')).toBe(true);
    await pressRole('Sendero Los Toboganes');
    expect(screen.queryByText('Sendero Los Toboganes')).toBeNull();
  });

  it('4b · Layers → map updates', async () => {
    await pressRole('Capas');
    await fireEvent(await screen.findByRole('switch', { name: 'Arroyos' }), 'valueChange', false);
    await waitFor(() => expect(screen.queryByTestId('layer-s-1')).toBeNull());
    await fireEvent(screen.getByRole('switch', { name: 'Curvas de nivel' }), 'valueChange', true);
    expect(await screen.findByTestId('layer-c-1')).toBeTruthy();
  });

  it('4c · Zoom and locate controls keep the map interactive', async () => {
    await pressRole('Acercar');
    await pressRole('Alejar');
    await pressRole('Mi ubicación');
    expect(screen.getByTestId('map')).toBeTruthy();
    expect(screen.getByTestId('me')).toBeTruthy();
  });

  it('5 · Tab Inicio → R1 Inicio del rescatista', async () => {
    await fireEvent.press(screen.getByTestId('tab-inicio'));
    await waitFor(() => expect(screen).toHavePathname('/responder'));
  });
});
