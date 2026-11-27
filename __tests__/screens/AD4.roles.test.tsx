import { createTestEnv, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** AD4 · Roles y permisos — actions 1–2 + contents + back-end calls. */
describe('AD4 · Roles y permisos', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('admin');
    await pressRole('Roles y permisos');
    await screen.findByTestId('permission-matrix');
  });

  it('shows the 3 role cards (Rescatista 24, Coordinador 4, Administrador 2), the RES/COO/ADM matrix and the audit note', async () => {
    expect(await screen.findByTestId('role-responder')).toBeTruthy();
    expect(screen.getByText('24')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('RES')).toBeTruthy();
    expect(screen.getByText('COO')).toBeTruthy();
    expect(screen.getByText('ADM')).toBeTruthy();
    // Least privilege: responders cannot archive, admins can.
    expect(screen.getByLabelText('Archivar registros · RES: no permitido')).toBeTruthy();
    expect(screen.getByLabelText('Archivar registros · ADM: permitido')).toBeTruthy();
    expect(screen.getByText(/Configuración auditada/)).toBeTruthy();
    expect(env.server.called('GET', '/roles')).toBe(true);
    expect(env.server.called('GET', '/permissions')).toBe(true);
  });

  it('1 · Gestionar asignación de roles → AD3 Usuarios', async () => {
    await pressRole('Gestionar asignación de roles');
    await waitFor(() => expect(screen).toHavePathname('/admin/usuarios'));
  });

  it('2 · Back (←) → AD1 Inicio del administrador', async () => {
    await pressRole('Volver');
    await waitFor(() => expect(screen).toHavePathname('/admin'));
  });
});
