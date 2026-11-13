import { config } from '@/constants/config';
import type { HttpClient } from '@/services/http/client';
import type { Brigade, GeoPoint, Incident, LineFeature, Zone } from '@/types/domain';

export interface BBox {
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
}

export const bboxToParam = (b: BBox) => `${b.minLng},${b.minLat},${b.maxLng},${b.maxLat}`;

export function regionToBBox(r: { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number }): BBox {
  return {
    minLat: r.latitude - r.latitudeDelta / 2,
    maxLat: r.latitude + r.latitudeDelta / 2,
    minLng: r.longitude - r.longitudeDelta / 2,
    maxLng: r.longitude + r.longitudeDelta / 2,
  };
}

/** GEO · geospatial database (PostGIS / MongoDB geospatial). All calls < 5 s. */
export function createGeoService(http: HttpClient) {
  const t = { timeoutMs: config.spatialTimeoutMs };
  return {
    incidents: (bbox?: BBox, status: 'active' | 'all' = 'active') =>
      http.get<Incident[]>('/geo/incidents', { ...t, query: { bbox: bbox ? bboxToParam(bbox) : undefined, status } }),
    incidentLocation: (id: string) => http.get<GeoPoint>(`/incidents/${id}/location`, t),
    trails: (q?: string) => http.get<LineFeature[]>('/trails', { ...t, query: { q } }),
    layers: () => http.get<LineFeature[]>('/geo/layers', t),
    hotspots: (metric: 'severity' | 'concentration' | 'brigades' = 'severity') =>
      http.get<Zone[]>('/zones/hotspots', { ...t, query: { metric } }),
    brigadePosition: (id: string) => http.get<Brigade['position']>(`/brigades/${id}/position`, t),
    brigadePositions: () => http.get<Brigade[]>('/brigades/positions', t),
    exportGeoJsonUrl: (from: string, to: string) =>
      http.get<{ url: string; name: string }>('/export.geojson', { ...t, query: { from, to } }),
  };
}

export type GeoService = ReturnType<typeof createGeoService>;
