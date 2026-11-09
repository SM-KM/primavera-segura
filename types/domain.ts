export type Role = 'responder' | 'coordinator' | 'admin';

export type Severity = 'baja' | 'media' | 'alta';
export type IncidentType = 'rescate' | 'humo' | 'busqueda' | 'incendio' | 'otro';
export type IncidentStatus =
  | 'pendiente_validacion'
  | 'pendiente'
  | 'asignado'
  | 'en_ruta'
  | 'en_atencion'
  | 'cerrado'
  | 'archivado';

export interface GeoPoint {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  staffId: string;
  brigadeId?: string;
  brigadeName?: string;
  shift?: string;
  status: 'active' | 'suspended' | 'invited';
}

export interface UserPreferences {
  missionNotifications: boolean;
  shareLocation: boolean;
  mobileData: boolean;
  highContrast: boolean;
  language: 'es' | 'en';
}

export interface Me extends User {
  preferences: UserPreferences;
}

export interface Incident {
  id: string;
  folio: string;
  title: string;
  type: IncidentType;
  severity: Severity;
  status: IncidentStatus;
  description: string;
  zone: string;
  sector: string;
  location: GeoPoint;
  reportedAt: string;
  reporterName: string;
  assignedBrigadeId?: string;
  assignedBrigadeName?: string;
  affectedPeople: number;
  evidence: string[];
  archivedReason?: string;
}

export interface TimelineEvent {
  id: string;
  incidentId: string;
  at: string;
  title: string;
  detail?: string;
}

export interface Brigade {
  id: string;
  name: string;
  members: number;
  status: 'available' | 'in_field' | 'base';
  position?: GeoPoint & { at: string };
  leader?: string;
  distanceKm?: number;
  mission?: {
    incidentId: string;
    folio: string;
    label: string;
    stage: string;
    progress: number;
    etaMinutes?: number;
  };
}

export interface Mission {
  id: string;
  incidentId: string;
  brigadeId: string;
  instruction: string;
  status: 'asignada' | 'en_ruta' | 'en_sitio' | 'completada';
  etaMinutes: number;
  distanceKm: number;
  assignedAt: string;
  incident: Incident;
  brigade: Brigade;
}

export interface Zone {
  id: string;
  name: string;
  priority: 'A' | 'B' | 'C';
  severity: Severity;
  incidentCount: number;
  brigades: number;
  polygon: GeoPoint[];
  center: GeoPoint;
}

export interface LineFeature {
  id: string;
  name: string;
  kind: 'trail' | 'road' | 'stream' | 'contour' | 'forest';
  coords: GeoPoint[];
}

export interface Route {
  distanceKm: number;
  etaMinutes: number;
  path: GeoPoint[];
}

export interface IntervalCount {
  label: string;
  count: number;
}

export interface StatsSummary {
  from: string;
  to: string;
  activeIncidents: number;
  highSeverity: number;
  brigadesInField: number;
  brigadesTotal: number;
  membersInField: number;
  membersTotal: number;
  reportsInPeriod: number;
  reportsDeltaPct: number;
  avgResponseMinutes: number;
  avgResponseDeltaMinutes: number;
  intervals: IntervalCount[];
  response: { cerrados: number; enAtencion: number; asignados: number; pendientes: number };
  sampleSize: number;
}

export type ComparePeriod = 'mensual' | 'trimestral' | 'personalizado';

export interface StatsCompare {
  period: ComparePeriod;
  current: { label: string; intervals: IntervalCount[] };
  reference: { label: string; intervals: IntervalCount[] };
  indicators: { label: string; current: string; reference: string; delta: string }[];
  insight: string;
  sampleSize: number;
}

export interface ReportFile {
  id: string;
  name: string;
  type: string;
  format: 'pdf' | 'csv' | 'geojson';
  status: 'processing' | 'ready' | 'failed';
  createdAt: string;
  sizeKb?: number;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  entity: string;
  entityId: string;
}

export interface Health {
  status: 'ok' | 'degraded' | 'down';
  checkedAt: string;
  services: { name: string; status: 'ok' | 'degraded' | 'down' }[];
}

export interface AdminStats {
  activeUsers: number;
  totalUsers: number;
  suspendedUsers: number;
  activeIncidents: number;
  reportedInPeriod: number;
  roles: number;
}

export interface RoleSummary {
  role: Role;
  label: string;
  description: string;
  count: number;
}

export interface Permission {
  key: string;
  label: string;
  roles: Role[];
}

export interface MapPackage {
  id: string;
  name: string;
  sizeMb: number;
  downloaded: boolean;
  updatedAt?: string;
}

export interface CatalogItem {
  id: string;
  label: string;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  total: number;
  counts?: Record<string, number>;
}
