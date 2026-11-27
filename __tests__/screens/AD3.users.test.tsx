import { createAuthService } from '@/services/auth/authService';
import { createMemoryStore } from '@/services/device/storage';
import { createHttpClient } from '@/services/http/client';
import { UnauthorizedError } from '@/services/http/errors';
import { DEMO_PASSWORD } from '@/services/mock/seed';
import { createTestEnv, fireEvent, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** AD3 · Usuarios — actions 1–3 + contents + back-end calls. */
describe('AD3 · Usuarios', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('admin');
    await pressRole('Usuarios');
    await screen.findByTestId('user-u-res-1');
  });

  it('shows invite, search, filters (all/active/suspended), user cards with role/brigade/status and the revoke note', async () => {
    expect(screen.getByRole('button', { name: 'Invitar usuario' })).toBeTruthy();
    expect(screen.getByLabelText('Buscar por nombre o correo')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Suspendidas' })).toBeTruthy();
    expect(screen.getByText('Ana Torres')).toBeTruthy();
    expect(screen.getAllByText('Rescatista').length).toBeGreaterThan(0);
    expect(screen.getByText(/revoca de inmediato sus sesiones/)).toBeTruthy();
    expect(env.server.called('GET', '/users')).toBe(true);
  });

  it('filters suspended accounts and searches by name', async () => {
    await pressRole('Suspendidas', 'radio');
    expect(await screen.findByText('Wendy Rojas')).toBeTruthy();
    expect(screen.queryByTestId('user-u-res-1')).toBeNull();
    expect(screen.getByText('Ximena Paredes')).toBeTruthy();
    await pressRole('Todas', 'radio');
    await fireEvent.changeText(screen.getByTestId('user-search'), 'Méndez');
    expect(await screen.findByText('Luis Méndez')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Ana Torres')).toBeNull());
  });

  it('1 · Invitar usuario → invitation e-mail (POST /users/invite)', async () => {
    await pressRole('Invitar usuario');
    await fireEvent.changeText(await screen.findByTestId('invite-name'), 'Rosa Pérez');
    await fireEvent.changeText(screen.getByTestId('invite-email'), 'rosa.perez@brigadas.demo');
    await fireEvent.press(screen.getByTestId('send-invite'));
    expect(await screen.findByText('Invitación enviada a rosa.perez@brigadas.demo.')).toBeTruthy();
    expect(env.server.db.invitations).toContain('rosa.perez@brigadas.demo');
  });

  it('2a · Suspend (⋮) → status changes and the user sessions are revoked', async () => {
    // Ana has a live session on her phone.
    const anaHttp = createHttpClient(env.server.transport);
    const anaAuth = createAuthService(anaHttp, createMemoryStore());
    await anaAuth.login('ana.torres@brigadas.demo', DEMO_PASSWORD, false);
    await expect(anaHttp.get('/me')).resolves.toBeTruthy();

    await pressRole('Opciones de Ana Torres');
    await pressRole('Suspender cuenta');
    expect(await screen.findByText('Ana Torres: cuenta suspendida y sesiones revocadas.')).toBeTruthy();
    expect(env.server.db.users.find((u) => u.id === 'u-res-1')!.status).toBe('suspended');
    expect(env.server.called('PATCH', '/users/u-res-1/status')).toBe(true);
    // Her token and refresh token no longer work.
    await expect(anaHttp.get('/me')).rejects.toBeInstanceOf(UnauthorizedError);
    expect(anaAuth.getSession()).toBeNull();
  });

  it('2b · Reactivate (⋮) → status changes', async () => {
    await pressRole('Opciones de Wendy Rojas');
    await pressRole('Reactivar cuenta');
    expect(await screen.findByText('Wendy Rojas: cuenta reactivada.')).toBeTruthy();
    expect(env.server.db.users.find((u) => u.name === 'Wendy Rojas')!.status).toBe('active');
  });

  it('role assignment (⋮ Cambiar rol → PUT /users/{id}/role)', async () => {
    await pressRole('Opciones de Bruno Díaz');
    await pressRole('Cambiar rol');
    await pressRole('Nuevo rol');
    await pressRole('Coordinador');
    expect(await screen.findByText('Bruno Díaz ahora es Coordinador.')).toBeTruthy();
    expect(env.server.db.users.find((u) => u.name === 'Bruno Díaz')!.role).toBe('coordinator');
  });

  it('3 · Tab Ajustes → AD4 Roles y permisos', async () => {
    await fireEvent.press(screen.getByTestId('tab-ajustes'));
    await waitFor(() => expect(screen).toHavePathname('/admin/roles'));
  });
});
