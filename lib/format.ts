import type { IncidentStatus, IncidentType, Severity } from '@/types/domain';

export const SEVERITY_LABELS: Record<Severity, string> = { baja: 'Baja', media: 'Media', alta: 'Alta' };

export const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  rescate: 'Rescate',
  humo: 'Humo',
  busqueda: 'Búsqueda',
  incendio: 'Incendio',
  otro: 'Otro',
};

export const STATUS_LABELS: Record<IncidentStatus, string> = {
  pendiente_validacion: 'Pendiente de validación',
  pendiente: 'Pendiente',
  asignado: 'Asignado',
  en_ruta: 'En ruta',
  en_atencion: 'En atención',
  cerrado: 'Cerrado',
  archivado: 'Archivado',
};

/** Status transitions a field responder can apply from R4. */
export const NEXT_STATUS: Partial<Record<IncidentStatus, IncidentStatus>> = {
  pendiente: 'asignado',
  asignado: 'en_ruta',
  en_ruta: 'en_atencion',
  en_atencion: 'cerrado',
};

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} · ${formatTime(iso)}`;
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export function formatKm(km: number): string {
  return `${km.toFixed(1).replace('.', ',')} km`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Buen día';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}
