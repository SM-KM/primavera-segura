import type { Role } from '@/types/domain';

/**
 * Least-privilege permission matrix (AD4 · Roles y permisos).
 * The server is the source of truth (it answers 403 → E2), this copy drives
 * the UI and the mock back-end so both stay in sync.
 */
export const PERMISSIONS = {
  'incidents:read': { label: 'Consultar incidentes', roles: ['responder', 'coordinator', 'admin'] },
  'incidents:create': { label: 'Registrar incidentes', roles: ['responder', 'coordinator', 'admin'] },
  'incidents:update_status': { label: 'Actualizar estado de misión', roles: ['responder', 'coordinator', 'admin'] },
  'incidents:add_event': { label: 'Añadir avance', roles: ['responder', 'coordinator', 'admin'] },
  'incidents:edit': { label: 'Corregir registros', roles: ['coordinator', 'admin'] },
  'incidents:archive': { label: 'Archivar registros', roles: ['admin'] },
  'missions:read_own': { label: 'Ver misión asignada', roles: ['responder'] },
  'missions:assign': { label: 'Asignar misiones', roles: ['coordinator', 'admin'] },
  'brigades:read': { label: 'Seguimiento de brigadas', roles: ['coordinator', 'admin'] },
  'stats:read': { label: 'Resumen y comparaciones', roles: ['coordinator', 'admin'] },
  'reports:generate': { label: 'Generar y exportar reportes', roles: ['coordinator', 'admin'] },
  'stats:admin': { label: 'Estado del sistema', roles: ['admin'] },
  'users:manage': { label: 'Gestionar usuarios', roles: ['admin'] },
  'roles:manage': { label: 'Asignar roles', roles: ['admin'] },
  'audit:read': { label: 'Consultar bitácora', roles: ['admin'] },
  'sync:push': { label: 'Sincronizar cambios', roles: ['responder', 'coordinator', 'admin'] },
} as const satisfies Record<string, { label: string; roles: readonly Role[] }>;

export type PermissionKey = keyof typeof PERMISSIONS;

export function can(role: Role | null | undefined, permission: PermissionKey): boolean {
  if (!role) return false;
  return (PERMISSIONS[permission].roles as readonly Role[]).includes(role);
}

export const ROLE_LABELS: Record<Role, string> = {
  responder: 'Rescatista',
  coordinator: 'Coordinador',
  admin: 'Administrador',
};

export const ROLE_SHORT: Record<Role, string> = {
  responder: 'RES',
  coordinator: 'COO',
  admin: 'ADM',
};

export const ROLE_CAPABILITIES: Record<Role, string[]> = {
  responder: [
    'Ver tu misión activa y actualizar su estado',
    'Registrar incidentes con ubicación y evidencia',
    'Consultar el mapa operativo y trabajar sin conexión',
  ],
  coordinator: [
    'Consultar el resumen operativo y comparar periodos',
    'Asignar misiones a brigadas disponibles',
    'Generar y exportar reportes',
  ],
  admin: [
    'Gestionar usuarios, roles y permisos',
    'Corregir y archivar registros con auditoría',
    'Consultar el estado del sistema',
  ],
};

/** Home route of each role (A1 routing, E2 "Volver a mi inicio operativo"). */
export function roleHome(role: Role): '/responder' | '/coordinador' | '/admin' {
  switch (role) {
    case 'responder':
      return '/responder';
    case 'coordinator':
      return '/coordinador';
    case 'admin':
      return '/admin';
  }
}

/** Which route areas each role may open (client-side guard; the API still enforces RBAC). */
export function canOpenArea(role: Role | null | undefined, area: 'responder' | 'coordinador' | 'admin'): boolean {
  if (!role) return false;
  if (area === 'responder') return role === 'responder';
  if (area === 'coordinador') return role === 'coordinator' || role === 'admin';
  return role === 'admin';
}
