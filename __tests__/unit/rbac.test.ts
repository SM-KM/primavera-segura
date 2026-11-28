import { can, canOpenArea, PERMISSIONS, roleHome, type PermissionKey } from '@/lib/rbac';

describe('RBAC · least-privilege matrix (AD4)', () => {
  it('maps every role to its home (A1 actions 1–3)', () => {
    expect(roleHome('responder')).toBe('/responder');
    expect(roleHome('coordinator')).toBe('/coordinador');
    expect(roleHome('admin')).toBe('/admin');
  });

  it('responders cannot edit, archive, assign missions, read stats or manage users', () => {
    const denied: PermissionKey[] = ['incidents:edit', 'incidents:archive', 'missions:assign', 'stats:read', 'stats:admin', 'users:manage', 'roles:manage', 'audit:read'];
    denied.forEach((p) => expect(can('responder', p)).toBe(false));
    expect(can('responder', 'incidents:create')).toBe(true);
    expect(can('responder', 'missions:read_own')).toBe(true);
  });

  it('coordinators can assign and report but not administer', () => {
    expect(can('coordinator', 'missions:assign')).toBe(true);
    expect(can('coordinator', 'reports:generate')).toBe(true);
    expect(can('coordinator', 'users:manage')).toBe(false);
    expect(can('coordinator', 'incidents:archive')).toBe(false);
  });

  it('only administrators archive records and manage users/roles', () => {
    expect(PERMISSIONS['incidents:archive'].roles).toEqual(['admin']);
    expect(PERMISSIONS['users:manage'].roles).toEqual(['admin']);
    expect(PERMISSIONS['roles:manage'].roles).toEqual(['admin']);
  });

  it('no session ⇒ no permission', () => {
    expect(can(null, 'incidents:read')).toBe(false);
  });

  it('route areas: admins may open the coordinator summary (AD1 → C1), others stay in their area', () => {
    expect(canOpenArea('admin', 'coordinador')).toBe(true);
    expect(canOpenArea('responder', 'coordinador')).toBe(false);
    expect(canOpenArea('coordinator', 'admin')).toBe(false);
    expect(canOpenArea('admin', 'responder')).toBe(false);
  });
});
