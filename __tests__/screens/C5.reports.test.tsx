import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** C5 · Reportes — actions 1–4 + contents + back-end calls. */
describe('C5 · Reportes', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('coordinator');
    await fireEvent.press(await screen.findByTestId('tab-informes'));
    await screen.findByTestId('recent-files');
  });

  it('shows report type, period, coverage, PDF generation, CSV/GeoJSON and recent files', async () => {
    expect(screen.getByRole('button', { name: 'Tipo de reporte' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: '1–19 oct 2026' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cobertura' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Generar reporte PDF' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'CSV · Datos' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'GeoJSON' })).toBeTruthy();
    expect(await screen.findByText('Resumen semanal 12–18 oct.pdf')).toBeTruthy();
  });

  it('1 · Generar reporte PDF → async job → file ready (POST /reports, poll)', async () => {
    await pressRole('Tipo de reporte');
    await pressRole('Incidentes por zona');
    await fireEvent.press(screen.getByTestId('generate-pdf'));
    expect(await screen.findByTestId('report-ready')).toBeTruthy();
    expect(env.server.called('POST', '/reports')).toBe(true);
    expect(env.server.called('GET', /^\/reports\/rep-/)).toBe(true);
    expect(await screen.findByText('Incidentes por zona 2026-10-01.pdf')).toBeTruthy();
  });

  it('2a · CSV · Datos → export download (signed URL)', async () => {
    await pressRole('CSV · Datos');
    await waitFor(() => expect(env.linker.openUrl).toHaveBeenCalledWith(expect.stringContaining('X-Signature')));
    expect(env.server.called('POST', '/exports')).toBe(true);
  });

  it('2b · GeoJSON → export download (GEO GET /export.geojson)', async () => {
    await pressRole('GeoJSON');
    await waitFor(() => expect(env.linker.openUrl).toHaveBeenCalledWith(expect.stringContaining('.geojson')));
    expect(env.server.called('GET', '/export.geojson')).toBe(true);
  });

  it('3 · Download recent file → opens file (FILES signed URL)', async () => {
    await pressRole('Resumen semanal 12–18 oct.pdf');
    await waitFor(() => expect(env.linker.openUrl).toHaveBeenCalledWith(expect.stringContaining('rep-1')));
    expect(env.server.called('GET', '/files/rep-1/signed-url')).toBe(true);
  });

  it('4 · Tab Resumen → C1 Resumen operativo', async () => {
    await fireEvent.press(screen.getByTestId('tab-resumen'));
    await waitFor(() => expect(screen).toHavePathname('/coordinador'));
  });
});
