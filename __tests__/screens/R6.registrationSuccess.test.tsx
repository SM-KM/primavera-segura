import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor } from '../helpers/testApp';

async function registerIncident() {
  await fireEvent.press(await screen.findByTestId('tab-incidentes'));
  await pressRole('Registrar incidente');
  await screen.findByText('GPS capturado');
  await pressRole('Tipo de incidente');
  await pressRole('Humo');
  await pressRole('Media', 'radio');
  await fireEvent.changeText(screen.getByTestId('field-description'), 'Columna de humo blanco en la ladera');
  await pressRole('Zona');
  await pressRole('Río Caliente');
  await fireEvent.press(screen.getByTestId('submit-incident'));
  await waitFor(() => expect(screen).toHavePathname('/responder/incidentes/registro-correcto'));
}

/** R6 · Registro correcto — actions 1–2 + contents. */
describe('R6 · Registro correcto', () => {
  beforeEach(async () => {
    createTestEnv();
    await signInAs('responder');
    await registerIncident();
  });

  it('shows the success seal, folio, summary and "pending validation" status', async () => {
    expect(await screen.findByText('Incidente registrado')).toBeTruthy();
    expect(screen.getByText('Folio INC-026-050')).toBeTruthy();
    expect(screen.getByText('Estado: pendiente de validación')).toBeTruthy();
    expect(screen.getByText('Media')).toBeTruthy();
  });

  it('1 · Ver incidente registrado → R3 Lista de incidentes', async () => {
    await pressRole('Ver incidente registrado');
    await waitFor(() => expect(screen).toHavePathname('/responder/incidentes'));
    expect(await screen.findByText(/INC-026-050/)).toBeTruthy();
  });

  it('2 · Volver al mapa → R2 Mapa operativo', async () => {
    await pressRole('Volver al mapa');
    await waitFor(() => expect(screen).toHavePathname('/responder/mapa'));
  });
});
