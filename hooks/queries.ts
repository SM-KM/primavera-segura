import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { config } from '@/constants/config';
import { useServices } from '@/providers/ServicesProvider';
import type { IncidentQuery } from '@/services/api/api';
import type { BBox } from '@/services/geo/geoService';
import type { ComparePeriod, GeoPoint, UserPreferences } from '@/types/domain';

export const qk = {
  me: ['me'] as const,
  mission: ['me', 'mission'] as const,
  incidents: (q: IncidentQuery) => ['incidents', q] as const,
  incident: (id: string) => ['incident', id] as const,
  timeline: (id: string) => ['incident', id, 'timeline'] as const,
  geoIncidents: (status: string, bbox?: BBox) => ['geo', 'incidents', status, bbox ?? null] as const,
  layers: ['geo', 'layers'] as const,
  trails: (q: string) => ['geo', 'trails', q] as const,
  hotspots: (metric: string) => ['geo', 'hotspots', metric] as const,
  brigadePosition: (id: string) => ['geo', 'brigade', id] as const,
  brigadePositions: ['geo', 'brigades'] as const,
  brigades: (status?: string) => ['brigades', status ?? 'all'] as const,
  summary: (from: string, to: string) => ['stats', 'summary', from, to] as const,
  compare: (p: ComparePeriod) => ['stats', 'compare', p] as const,
  adminStats: ['stats', 'admin'] as const,
  health: ['health'] as const,
  audit: (entity?: string, limit?: number) => ['audit', entity ?? 'all', limit ?? 0] as const,
  reports: ['reports'] as const,
  users: (status: string, q: string) => ['users', status, q] as const,
  roles: ['roles'] as const,
  permissions: ['permissions'] as const,
  catalogTypes: ['catalog', 'types'] as const,
  zones: ['catalog', 'zones'] as const,
  packages: ['maps', 'packages'] as const,
};

/* ───────── Field (offline-first: read-through device cache) ───────── */

export function useMyMission() {
  const { api, cache } = useServices();
  return useQuery({ queryKey: qk.mission, queryFn: () => cache.read('me.mission', api.me.mission) });
}

export function useMe() {
  const { api, cache } = useServices();
  return useQuery({ queryKey: qk.me, queryFn: () => cache.read('me', api.me.get) });
}

export function useIncidents(q: IncidentQuery) {
  const { api, cache } = useServices();
  return useQuery({
    queryKey: qk.incidents(q),
    queryFn: () => cache.read(`incidents:${JSON.stringify(q)}`, () => api.incidents.list(q)),
    placeholderData: keepPreviousData, // keep the list on screen while it is re-queried
  });
}

export function useIncident(id: string) {
  const { api, cache } = useServices();
  return useQuery({ queryKey: qk.incident(id), queryFn: () => cache.read(`incident:${id}`, () => api.incidents.get(id)) });
}

export function useTimeline(id: string) {
  const { api, cache } = useServices();
  return useQuery({ queryKey: qk.timeline(id), queryFn: () => cache.read(`timeline:${id}`, () => api.incidents.timeline(id)) });
}

export function useGeoIncidents(status: 'active' | 'all' = 'active', bbox?: BBox) {
  const { geo, cache } = useServices();
  return useQuery({
    queryKey: qk.geoIncidents(status, bbox),
    queryFn: () => cache.read(`geo:incidents:${status}`, () => geo.incidents(bbox, status)),
  });
}

export function useMapLayers() {
  const { geo, cache } = useServices();
  return useQuery({ queryKey: qk.layers, queryFn: () => cache.read('geo:layers', geo.layers), staleTime: Infinity });
}

export function useTrailSearch(q: string) {
  const { geo } = useServices();
  return useQuery({ queryKey: qk.trails(q), queryFn: () => geo.trails(q), enabled: q.trim().length >= 2 });
}

export function useBrigadePosition(id?: string) {
  const { geo } = useServices();
  return useQuery({ queryKey: qk.brigadePosition(id ?? ''), queryFn: () => geo.brigadePosition(id!), enabled: Boolean(id) });
}

export function useCatalog() {
  const { api, cache } = useServices();
  const types = useQuery({ queryKey: qk.catalogTypes, queryFn: () => cache.read('catalog:types', api.catalog.incidentTypes) });
  const zones = useQuery({ queryKey: qk.zones, queryFn: () => cache.read('catalog:zones', api.catalog.zones) });
  return { types, zones };
}

export function useMapPackages() {
  const { offlineMaps } = useServices();
  return useQuery({ queryKey: qk.packages, queryFn: offlineMaps.list });
}

export function useUpdatePreferences() {
  const { api } = useServices();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: Partial<UserPreferences>) => api.me.updatePreferences(p),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.me }),
  });
}

export function useRoute() {
  const { api } = useServices();
  return useMutation({ mutationFn: ({ from, to }: { from: GeoPoint; to: GeoPoint }) => api.routes.plan(from, to) });
}

/* ───────── Coordination ───────── */

export function useStatsSummary(from: string, to: string) {
  const { api } = useServices();
  return useQuery({ queryKey: qk.summary(from, to), queryFn: () => api.stats.summary(from, to) });
}

export function useStatsCompare(period: ComparePeriod) {
  const { api } = useServices();
  return useQuery({ queryKey: qk.compare(period), queryFn: () => api.stats.compare(period) });
}

export function useBrigades(status?: 'available' | 'in_field' | 'base') {
  const { api } = useServices();
  return useQuery({ queryKey: qk.brigades(status), queryFn: () => api.brigades.list(status) });
}

/** Live positions (polling). */
export function useBrigadePositions() {
  const { geo } = useServices();
  return useQuery({
    queryKey: qk.brigadePositions,
    queryFn: geo.brigadePositions,
    refetchInterval: config.brigadePollingMs || false,
  });
}

export function useHotspots(metric: 'severity' | 'concentration' | 'brigades') {
  const { geo } = useServices();
  return useQuery({ queryKey: qk.hotspots(metric), queryFn: () => geo.hotspots(metric) });
}

export function useReports() {
  const { api } = useServices();
  return useQuery({ queryKey: qk.reports, queryFn: api.reports.list });
}

/* ───────── Administration ───────── */

export function useHealth() {
  const { api } = useServices();
  return useQuery({ queryKey: qk.health, queryFn: api.admin.health });
}

export function useAdminStats() {
  const { api } = useServices();
  return useQuery({ queryKey: qk.adminStats, queryFn: api.stats.admin });
}

export function useAudit(entity?: string, limit?: number) {
  const { api } = useServices();
  return useQuery({ queryKey: qk.audit(entity, limit), queryFn: () => api.admin.audit({ entity, limit }) });
}

export function useUsers(status: 'all' | 'active' | 'suspended', q: string) {
  const { api } = useServices();
  return useQuery({ queryKey: qk.users(status, q), queryFn: () => api.users.list(status, q) });
}

export function useRoles() {
  const { api } = useServices();
  return useQuery({ queryKey: qk.roles, queryFn: api.roles.list });
}

export function usePermissions() {
  const { api } = useServices();
  return useQuery({ queryKey: qk.permissions, queryFn: api.roles.permissions });
}

/* ───────── Device ───────── */

/** DEVICE · GPS fix. The last fix is cached so the mini-map works offline. */
export function useMyPosition() {
  const { device, cache } = useServices();
  return useQuery({
    queryKey: ['gps'],
    queryFn: async () => {
      try {
        const fix = await device.location.getCurrentPosition();
        await cache.set('gps', { ...fix, at: new Date().toISOString() });
        return { ...fix, at: new Date().toISOString() };
      } catch (e) {
        const last = await cache.get<GeoPoint & { at: string }>('gps');
        if (last) return last.data;
        throw e;
      }
    },
    staleTime: 60_000,
  });
}

export function useRemoteSyncStatus(enabled: boolean) {
  const { sync } = useServices();
  return useQuery({ queryKey: ['sync', 'remote'], queryFn: sync.remoteStatus, enabled });
}
