import { createTestEnv, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** AD1 · Inicio del administrador — actions 1–4 + contents + back-end calls. */
describe('AD1 · Inicio del administrador', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('admin');
    await screen.findByTestId('kpi-users');
  });

  it('shows service availability, KPIs (28/30 users, 12 incidents), management list and recent audit activity', async () => {
    expect(await screen.findByText('Servicios disponibles')).toBeTruthy();
    expect(screen.getByLabelText('Usuarios activos: 28 / 30')).toBeTruthy();
    expect(screen.getByText('2 cuentas suspendidas')).toBeTruthy();
    expect(screen.getByLabelText('Incidentes activos: 12')).toBeTruthy();
    expect(screen.getByText('Administrar incidentes')).toBeTruthy();
    expect(screen.getByText('30 cuentas')).toBeTruthy();
    expect(screen.getByText('3 roles')).toBeTruthy();
    expect(await screen.findByText('Nuevo reporte local')).toBeTruthy();
    expect(env.server.called('GET', '/health')).toBe(true);
    expect(env.server.called('GET', '/stats/admin')).toBe(true);
    expect(env.server.requestLog.find((r) => r.path === '/audit')?.query?.limit).toBe(3);
  });

  it('1 · Administrar incidentes → AD2', async () => {
    await pressRole('Administrar incidentes');
    await waitFor(() => expect(screen).toHavePathname('/admin/incidentes'));
  });

  it('2 · Usuarios → AD3', async () => {
    await pressRole('Usuarios');
    await waitFor(() => expect(screen).toHavePathname('/admin/usuarios'));
  });

  it('3 · Roles y permisos → AD4', async () => {
    await pressRole('Roles y permisos');
    await waitFor(() => expect(screen).toHavePathname('/admin/roles'));
  });

  it('4 · Ver resumen de coordinación → C1 Resumen operativo', async () => {
    await pressRole('Ver resumen de coordinación');
    await waitFor(() => expect(screen).toHavePathname('/coordinador'));
    expect(await screen.findByTestId('kpi-active')).toBeTruthy();
  });
});
