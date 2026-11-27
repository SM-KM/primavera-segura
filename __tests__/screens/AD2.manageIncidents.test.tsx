import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** AD2 · Administrar incidentes — actions 1–4 + contents + back-end calls. Records are archived, never deleted. */
describe('AD2 · Administrar incidentes', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('admin');
    await pressRole('Administrar incidentes');
    await screen.findByTestId('incident-inc-041');
  });

  it('shows search, status filters, selectable records, per-record options and the last audited change', async () => {
    expect(screen.getByLabelText('Buscar por folio, nombre o zona')).toBeTruthy();
    expect(await screen.findByRole('radio', { name: 'Activos 12' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Archivados 0' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Seleccionar INC-026-041' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Más opciones INC-026-041' })).toBeTruthy();
    expect(await screen.findByText(/Nuevo reporte local · INC-026-049/)).toBeTruthy();
    expect(env.server.requestLog.some((r) => r.path === '/incidents' && r.query?.scope === 'admin')).toBe(true);
    expect(env.server.requestLog.some((r) => r.path === '/audit' && r.query?.entity === 'incident')).toBe(true);
  });

  it('1 · Editar → R4 Detalle de incidente (admin can correct the record: PATCH /incidents/{id})', async () => {
    await pressRole('Más opciones INC-026-041');
    await pressRole('Editar');
    await waitFor(() => expect(screen).toHavePathname('/incidentes/inc-041'));
    await fireEvent.changeText(await screen.findByDisplayValue('Excursionista lesionada'), 'Excursionista lesionada (corregido)');
    await fireEvent.press(screen.getByTestId('save-edit'));
    expect((await screen.findByTestId('detail-notice'))).toBeTruthy();
    expect(screen.getByText(/Registro corregido. El cambio quedó en la bitácora/)).toBeTruthy();
    expect(env.server.db.incidents.find((i) => i.id === 'inc-041')!.title).toBe('Excursionista lesionada (corregido)');
  });

  it('2 · Archive (⋯) with reason → record archived, never deleted', async () => {
    const before = env.server.db.incidents.length;
    await pressRole('Más opciones INC-026-047');
    await pressRole('Archivar');
    await fireEvent.changeText(await screen.findByLabelText('Motivo del archivo'), 'Duplicado de INC-026-041');
    await pressRole('Archivar');
    expect(await screen.findByTestId('archive-notice')).toBeTruthy();
    const rec = env.server.db.incidents.find((i) => i.id === 'inc-047')!;
    expect(rec.status).toBe('archivado');
    expect(rec.archivedReason).toBe('Duplicado de INC-026-041');
    expect(env.server.db.incidents.length).toBe(before);
    await pressRole(/^Archivados/, 'radio');
    expect(await screen.findByText('Archivado: Duplicado de INC-026-041')).toBeTruthy();
  });

  it('2b · Archive requires a reason', async () => {
    await pressRole('Más opciones INC-026-047');
    await pressRole('Archivar');
    await screen.findByLabelText('Motivo del archivo');
    await pressRole('Archivar');
    expect(await screen.findByText('Escribe al menos 5 caracteres.')).toBeTruthy();
    expect(env.server.called('POST', '/incidents/inc-047/archive')).toBe(false);
  });

  it('bulk action · select several records and archive them', async () => {
    await pressRole('Seleccionar INC-026-047', 'checkbox');
    await pressRole('Seleccionar INC-026-049', 'checkbox');
    expect(await screen.findByText('2 seleccionados')).toBeTruthy();
    await pressRole('Archivar seleccionados');
    await fireEvent.changeText(await screen.findByLabelText('Motivo del archivo'), 'Registros de prueba');
    await pressRole('Archivar');
    expect(await screen.findByText(/2 registros archivados/)).toBeTruthy();
    expect(env.server.db.incidents.filter((i) => i.status === 'archivado')).toHaveLength(2);
  });

  it('3 · Consultar bitácora completa → audit log', async () => {
    await pressRole('Consultar bitácora completa');
    expect(await screen.findByTestId('audit-log')).toBeTruthy();
    expect(screen.getByText('Estado de incidente actualizado · INC-026-041')).toBeTruthy();
  });

  it('4 · Tab Usuarios → AD3 Usuarios', async () => {
    await fireEvent.press(screen.getByTestId('tab-usuarios'));
    await waitFor(() => expect(screen).toHavePathname('/admin/usuarios'));
  });
});
