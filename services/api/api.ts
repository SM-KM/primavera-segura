import { config } from '@/constants/config';
import type { HttpClient } from '@/services/http/client';
import type {
  AdminStats,
  AuditEntry,
  Brigade,
  CatalogItem,
  ComparePeriod,
  Health,
  Incident,
  IncidentStatus,
  Me,
  Mission,
  Paginated,
  Permission,
  ReportFile,
  Role,
  RoleSummary,
  Route,
  StatsCompare,
  StatsSummary,
  TimelineEvent,
  User,
  UserPreferences,
  GeoPoint,
} from '@/types/domain';

export interface IncidentQuery {
  status?: 'activos' | 'misiones' | 'cerrados' | 'archivados' | 'pendientes' | 'todos';
  q?: string;
  sort?: 'priority' | 'recent';
  page?: number;
  scope?: 'admin';
}

export interface NewIncidentPayload {
  clientId: string;
  type: string;
  severity: string;
  title: string;
  description: string;
  zone: string;
  sector: string;
  location: GeoPoint;
  affectedPeople: number;
  reporterName: string;
  evidence: string[];
}

/** API · REST layer (business logic, CRUD, filters). */
export function createApi(http: HttpClient) {
  return {
    me: {
      get: () => http.get<Me>('/me'),
      updatePreferences: (prefs: Partial<UserPreferences>) => http.patch<Me>('/me/preferences', prefs),
      mission: () => http.get<Mission | null>('/me/mission'),
    },
    incidents: {
      list: (q: IncidentQuery = {}) =>
        http.get<Paginated<Incident>>('/incidents', { query: { sort: 'priority', page: 1, ...q } }),
      get: (id: string) => http.get<Incident>(`/incidents/${id}`),
      timeline: (id: string) => http.get<TimelineEvent[]>(`/incidents/${id}/timeline`),
      updateStatus: (id: string, status: IncidentStatus) =>
        http.patch<Incident>(`/incidents/${id}/status`, { status }),
      addEvent: (id: string, title: string, detail?: string) =>
        http.post<TimelineEvent>(`/incidents/${id}/events`, { title, detail }),
      create: (payload: NewIncidentPayload) => http.post<Incident>('/incidents', payload),
      edit: (id: string, patch: Partial<Pick<Incident, 'title' | 'description' | 'severity' | 'zone' | 'sector'>>) =>
        http.patch<Incident>(`/incidents/${id}`, patch),
      archive: (id: string, reason: string) => http.post<Incident>(`/incidents/${id}/archive`, { reason }),
      pending: () => http.get<Paginated<Incident>>('/incidents', { query: { status: 'pendientes' } }),
    },
    catalog: {
      incidentTypes: () => http.get<CatalogItem[]>('/catalog/incident-types'),
      zones: () => http.get<CatalogItem[]>('/zones'),
    },
    routes: {
      plan: (from: GeoPoint, to: GeoPoint) =>
        http.get<Route>('/routes', {
          query: { from: `${from.lat},${from.lng}`, to: `${to.lat},${to.lng}` },
          timeoutMs: config.spatialTimeoutMs,
        }),
    },
    stats: {
      summary: (from: string, to: string) =>
        http.get<StatsSummary>('/stats/summary', { query: { from, to }, timeoutMs: config.spatialTimeoutMs }),
      compare: (period: ComparePeriod, current?: string, reference?: string) =>
        http.get<StatsCompare>('/stats/compare', {
          query: { period, current, reference },
          timeoutMs: config.spatialTimeoutMs,
        }),
      admin: () => http.get<AdminStats>('/stats/admin'),
    },
    brigades: {
      list: (status?: Brigade['status']) => http.get<Brigade[]>('/brigades', { query: { status } }),
    },
    missions: {
      assign: (incidentId: string, brigadeId: string, instruction: string) =>
        http.post<Mission>('/missions', { incidentId, brigadeId, instruction }),
    },
    reports: {
      list: () => http.get<ReportFile[]>('/reports'),
      create: (type: string, from: string, to: string, coverage: string) =>
        http.post<ReportFile>('/reports', { type, from, to, coverage, format: 'pdf' }),
      get: (id: string) => http.get<ReportFile>(`/reports/${id}`),
      exportCsv: (from: string, to: string) => http.post<ReportFile>('/exports', { format: 'csv', from, to }),
    },
    users: {
      list: (status?: 'all' | 'active' | 'suspended', q?: string) =>
        http.get<User[]>('/users', { query: { status: status === 'all' ? undefined : status, q } }),
      invite: (email: string, name: string, role: Role) => http.post<User>('/users/invite', { email, name, role }),
      setStatus: (id: string, status: 'active' | 'suspended') => http.patch<User>(`/users/${id}/status`, { status }),
      setRole: (id: string, role: Role) => http.put<User>(`/users/${id}/role`, { role }),
    },
    roles: {
      list: () => http.get<RoleSummary[]>('/roles'),
      permissions: () => http.get<Permission[]>('/permissions'),
    },
    admin: {
      health: () => http.get<Health>('/health'),
      audit: (opts: { limit?: number; entity?: string } = {}) => http.get<AuditEntry[]>('/audit', { query: opts }),
    },
    accessRequests: {
      create: (reason: string, permission?: string) => http.post<{ id: string }>('/access-requests', { reason, permission }),
    },
  };
}

export type Api = ReturnType<typeof createApi>;
