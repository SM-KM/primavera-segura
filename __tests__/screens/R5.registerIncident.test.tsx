import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

async function openForm() {
  await fireEvent.press(await screen.findByTestId('tab-incidentes'));
  await pressRole('Registrar incidente');
  await screen.findByText('Tu seguridad primero');
  await screen.findByText('GPS capturado');
}

async function fillRequired() {
  await pressRole('Tipo de incidente');
  await pressRole('Rescate');
  await pressRole('Alta', 'radio');
  await fireEvent.changeText(screen.getByTestId('field-description'), 'Ciclista con fractura expuesta en bajada');
  await pressRole('Zona');
  await pressRole('El Colli');
}

/** R5 · Registrar incidente — actions 1–5 + contents + back-end calls. */
describe('R5 · Registrar incidente', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('responder');
    await openForm();
  });

  it('shows the safety notice, type, severity (Baja/Media/Alta), zone, captured GPS (±12 m), evidence and people', async () => {
    expect(screen.getByRole('button', { name: 'Tipo de incidente' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Baja' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Media' })).toBeTruthy();
    expect(screen.getByText(/20.6189, -103.5281 · ±12 m/)).toBeTruthy();
    expect(screen.getByText(/máximo 3 × 10 MB/)).toBeTruthy();
    expect(screen.getByDisplayValue('Ana Torres')).toBeTruthy();
    await waitFor(() => expect(env.server.called('GET', '/catalog/incident-types')).toBe(true));
    expect(env.server.called('GET', '/zones')).toBe(true);
  });

  it('2 · Missing required fields → inline validation errors, nothing is sent', async () => {
    await fireEvent.press(screen.getByTestId('submit-incident'));
    expect(await screen.findByTestId('form-errors')).toBeTruthy();
    expect(screen.getByText('Selecciona el tipo de incidente.')).toBeTruthy();
    expect(screen.getByText('Selecciona la severidad.')).toBeTruthy();
    expect(screen.getByText(/Describe el incidente/)).toBeTruthy();
    expect(screen.getByText('Selecciona la zona o sector.')).toBeTruthy();
    expect(env.server.called('POST', '/incidents')).toBe(false);
  });

  it('1 · Registrar incidente → R6 (FILES POST /uploads + API POST /incidents)', async () => {
    await fillRequired();
    await pressRole('Tomar foto');
    expect(await screen.findByText('foto.jpg')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('submit-incident'));
    await waitFor(() => expect(screen).toHavePathname('/responder/incidentes/registro-correcto'));
    expect(await screen.findByText('Folio INC-026-050')).toBeTruthy();
    expect(env.server.called('POST', '/uploads')).toBe(true);
    const created = env.server.db.incidents.find((i) => i.folio === 'INC-026-050')!;
    expect(created).toMatchObject({ type: 'rescate', severity: 'alta', zone: 'El Colli', status: 'pendiente_validacion' });
    expect(created.evidence).toHaveLength(1);
  });

  it('SYNC · without signal the record is queued (with its evidence) and R6 shows the offline note', async () => {
    env.goOffline();
    await fillRequired();
    await fireEvent.press(screen.getByTestId('submit-incident'));
    await waitFor(() => expect(screen).toHavePathname('/responder/incidentes/registro-correcto'));
    expect(await screen.findByText('Incidente guardado en el dispositivo')).toBeTruthy();
    expect(await screen.findByTestId('pending-note')).toBeTruthy();
    const queue = await env.services.sync.queue.list();
    expect(queue[0].kind).toBe('incident.create');
  });

  it('3 · Ajustar ubicación en el mapa → R2 (pick mode) and back with the new location', async () => {
    await pressRole('Ajustar ubicación en el mapa');
    await waitFor(() => expect(screen).toHavePathname('/responder/mapa'));
    expect(await screen.findByTestId('pick-banner')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('map')); // mock map press → 20.6301, -103.5305
    expect(await screen.findByTestId('picked')).toBeTruthy();
    await pressRole('Usar esta ubicación');
    await waitFor(() => expect(screen).toHavePathname('/responder/incidentes/nuevo'));
    expect(await screen.findByText(/20.6301, -103.5305/)).toBeTruthy();
  });

  it('4 · Guardar borrador → saved on device', async () => {
    await fireEvent.changeText(screen.getByTestId('field-description'), 'Borrador de humo en ladera');
    await pressRole('Guardar borrador');
    expect(await screen.findByTestId('draft-saved')).toBeTruthy();
    const draft = await env.services.drafts.load();
    expect(draft?.description).toBe('Borrador de humo en ladera');
  });

  it('5 · Back (←) → R3 Lista de incidentes', async () => {
    await pressRole('Volver');
    await waitFor(() => expect(screen).toHavePathname('/responder/incidentes'));
  });

  it('Evidence limit: files over 10 MB are rejected', async () => {
    env.media.takePhoto.mockResolvedValueOnce({ uri: 'file:///grande.jpg', name: 'grande.jpg', sizeBytes: 12 * 1024 * 1024, mimeType: 'image/jpeg' });
    await pressRole('Tomar foto');
    expect(await screen.findByText('"grande.jpg" supera 10 MB.')).toBeTruthy();
  });

  it('Evidence limit: at most 3 files', async () => {
    await pressRole('Tomar foto');
    await pressRole('Adjuntar archivo');
    env.media.takePhoto.mockResolvedValueOnce({ uri: 'file:///3.jpg', name: '3.jpg', sizeBytes: 1000, mimeType: 'image/jpeg' });
    await pressRole('Tomar foto');
    await screen.findByText('3.jpg');
    expect(screen.getByRole('button', { name: 'Tomar foto' })).toBeDisabled();
  });
});
