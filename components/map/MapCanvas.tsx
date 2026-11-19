import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polygon, Polyline, UrlTile, type MapPressEvent, type Region } from 'react-native-maps';
import { colors, radius, severityColors, spacing } from '@/constants/theme';
import type { Incident } from '@/types/domain';
import { Icon } from '@/components/ui/Icon';
import { DEFAULT_REGION, type LayerKind, type MapCanvasProps } from './mapTypes';

export { DEFAULT_REGION, type LayerKind, type MapCanvasProps };


const LAYER_STYLE: Record<LayerKind, { color: string; width: number; dash?: number[] }> = {
	trail: { color: colors.map.trail, width: 2, dash: [6, 4] },
	road: { color: colors.map.road, width: 3 },
	stream: { color: colors.map.stream, width: 2 },
	contour: { color: colors.map.contour, width: 1 },
	forest: { color: colors.map.forest, width: 1 },
};

const INCIDENT_ICON: Record<Incident['type'], 'plus' | 'wind' | 'search' | 'zap' | 'alert-circle'> = {
	rescate: 'plus',
	humo: 'wind',
	busqueda: 'search',
	incendio: 'zap',
	otro: 'alert-circle',
};


/** GIS map (R1 mini-map, R2, R4 mini-map, C3). Base tiles come from FILES (offline packs) when configured. */
export function MapCanvas({
	height = 260,
	initialRegion = DEFAULT_REGION,
	focus,
	incidents = [],
	selectedIncidentId,
	onIncidentPress,
	me,
	layers = [],
	visibleLayers = ['trail', 'road', 'stream'],
	zones = [],
	onZonePress,
	brigades = [],
	route,
	picked,
	onMapPress,
	tileUrlTemplate,
	showControls = false,
	onLayersPress,
	onLocatePress,
	onRegionChange,
	caption = 'Cartografía ilustrativa',
	testID = 'map',
}: MapCanvasProps) {
	const [region, setRegion] = useState<Region>(initialRegion);

	// Re-centre when the requested focus changes (adjust state while rendering, no effect).
	const focusKey = focus ? `${focus.lat},${focus.lng}` : null;
	const [prevFocusKey, setPrevFocusKey] = useState<string | null>(null);
	if (focusKey !== prevFocusKey) {
		setPrevFocusKey(focusKey);
		if (focus) setRegion((r) => ({ ...r, latitude: focus.lat, longitude: focus.lng }));
	}

	const zoom = (factor: number) => {
		setRegion((r) => {
			const next = { ...r, latitudeDelta: r.latitudeDelta * factor, longitudeDelta: r.longitudeDelta * factor };
			onRegionChange?.(next);
			return next;
		});
	};

	const handlePress = (e: MapPressEvent) => {
		const c = e.nativeEvent.coordinate;
		onMapPress?.({ lat: c.latitude, lng: c.longitude, accuracy: 5 });
	};

	return (
		<View style={[styles.wrap, { height }]}>
			<MapView
				testID={testID}
				style={StyleSheet.absoluteFill}
				region={region}
				onRegionChangeComplete={(r) => {
					setRegion(r);
					onRegionChange?.(r);
				}}
				onPress={onMapPress ? handlePress : undefined}
				mapType={tileUrlTemplate ? 'none' : 'terrain'}
				toolbarEnabled={false}
			>
				{tileUrlTemplate ? <UrlTile urlTemplate={tileUrlTemplate} maximumZ={17} offlineMode={false} tileCachePath="tiles" /> : null}

				{zones.map((z) => (
					<Polygon
						key={z.id}
						testID={`zone-${z.id}`}
						coordinates={z.polygon.map((p) => ({ latitude: p.lat, longitude: p.lng }))}
						fillColor={`${severityColors[z.severity].fg}33`}
						strokeColor={severityColors[z.severity].fg}
						strokeWidth={1.5}
						tappable={Boolean(onZonePress)}
						onPress={() => onZonePress?.(z)}
					/>
				))}

				{layers
					.filter((l) => visibleLayers.includes(l.kind))
					.map((l) =>
						l.kind === 'forest' ? (
							<Polygon
								key={l.id}
								testID={`layer-${l.id}`}
								coordinates={l.coords.map((p) => ({ latitude: p.lat, longitude: p.lng }))}
								fillColor={`${colors.map.forest}88`}
								strokeColor={colors.map.forest}
							/>
						) : (
							<Polyline
								key={l.id}
								testID={`layer-${l.id}`}
								coordinates={l.coords.map((p) => ({ latitude: p.lat, longitude: p.lng }))}
								strokeColor={LAYER_STYLE[l.kind].color}
								strokeWidth={LAYER_STYLE[l.kind].width}
								lineDashPattern={LAYER_STYLE[l.kind].dash}
							/>
						),
					)}

				{route?.length ? (
					<Polyline testID="route-line" coordinates={route.map((p) => ({ latitude: p.lat, longitude: p.lng }))} strokeColor={colors.info} strokeWidth={4} />
				) : null}

				{incidents.map((i) => (
					<Marker
						key={i.id}
						testID={`pin-${i.id}`}
						coordinate={{ latitude: i.location.lat, longitude: i.location.lng }}
						title={i.folio}
						description={i.title}
						onPress={() => onIncidentPress?.(i)}
					>
						<View
							accessibilityLabel={`Incidente ${i.folio}`}
							style={[styles.pin, { backgroundColor: severityColors[i.severity].fg }, selectedIncidentId === i.id && styles.pinSelected]}
						>
							<Icon name={INCIDENT_ICON[i.type]} size={14} color="#FFFFFF" />
						</View>
					</Marker>
				))}

				{brigades
					.filter((b) => b.position)
					.map((b) => (
						<Marker key={b.id} testID={`brigade-${b.id}`} coordinate={{ latitude: b.position!.lat, longitude: b.position!.lng }} title={b.name}>
							<View style={[styles.brigade, b.status === 'available' && { backgroundColor: colors.success }]}>
								<Text style={styles.brigadeText}>{b.name.replace('Brigada ', '').slice(0, 1)}</Text>
							</View>
						</Marker>
					))}

				{me ? (
					<Marker testID="me" coordinate={{ latitude: me.lat, longitude: me.lng }} title="Mi ubicación">
						<View style={styles.meOuter}>
							<View style={styles.meInner} />
						</View>
					</Marker>
				) : null}

				{picked ? <Marker testID="picked" coordinate={{ latitude: picked.lat, longitude: picked.lng }} title="Ubicación ajustada" pinColor={colors.primary} /> : null}
			</MapView>

			{showControls ? (
				<View style={styles.controls}>
					<MapButton icon="plus" label="Acercar" onPress={() => zoom(0.5)} />
					<MapButton icon="minus" label="Alejar" onPress={() => zoom(2)} />
					{onLayersPress ? <MapButton icon="layers" label="Capas" onPress={onLayersPress} /> : null}
					{onLocatePress ? <MapButton icon="crosshair" label="Mi ubicación" onPress={onLocatePress} /> : null}
				</View>
			) : null}
			<View style={styles.north}>
				<Text style={styles.northText}>N</Text>
				<Icon name="navigation-2" size={12} color={colors.text} />
			</View>
			{caption ? <Text style={styles.caption}>{caption}</Text> : null}
		</View>
	);
}

function MapButton({ icon, label, onPress }: { icon: 'plus' | 'minus' | 'layers' | 'crosshair'; label: string; onPress: () => void }) {
	return (
		<Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.ctrl}>
			<Icon name={icon} size={16} />
		</Pressable>
	);
}

const styles = StyleSheet.create({
	wrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.map.forest },
	pin: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
	pinSelected: { transform: [{ scale: 1.25 }] },
	brigade: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.info, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
	brigadeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
	meOuter: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#2E6B8A44', alignItems: 'center', justifyContent: 'center' },
	meInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.info, borderWidth: 2, borderColor: '#FFFFFF' },
	controls: { position: 'absolute', right: spacing.sm, bottom: spacing.xxl, gap: 6 },
	ctrl: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
	north: { position: 'absolute', right: spacing.sm, top: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.sm, padding: 4, alignItems: 'center' },
	northText: { fontSize: 9, fontWeight: '700' },
	caption: { position: 'absolute', right: spacing.sm, bottom: 4, fontSize: 9, color: colors.textMuted },
});
