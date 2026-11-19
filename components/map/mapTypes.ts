import type { Brigade, GeoPoint, Incident, LineFeature, Zone } from '@/types/domain';

export type LayerKind = LineFeature['kind'];

/** Same shape as react-native-maps' Region, without importing the native module (web build). */
export interface MapRegion {
	latitude: number;
	longitude: number;
	latitudeDelta: number;
	longitudeDelta: number;
}

export const DEFAULT_REGION: MapRegion = { latitude: 20.6214, longitude: -103.5352, latitudeDelta: 0.06, longitudeDelta: 0.06 };

export interface MapCanvasProps {
	height?: number;
	initialRegion?: MapRegion;
	focus?: GeoPoint | null;
	incidents?: Incident[];
	selectedIncidentId?: string | null;
	onIncidentPress?: (i: Incident) => void;
	me?: GeoPoint | null;
	layers?: LineFeature[];
	visibleLayers?: LayerKind[];
	zones?: Zone[];
	onZonePress?: (z: Zone) => void;
	brigades?: Brigade[];
	route?: GeoPoint[] | null;
	picked?: GeoPoint | null;
	onMapPress?: (p: GeoPoint) => void;
	tileUrlTemplate?: string | null;
	showControls?: boolean;
	onLayersPress?: () => void;
	onLocatePress?: () => void;
	onRegionChange?: (r: MapRegion) => void;
	caption?: string;
	testID?: string;
}
