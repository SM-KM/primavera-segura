import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Polygon, Polyline, Rect } from 'react-native-svg';
import { Icon } from '@/components/ui/Icon';
import { colors, radius, severityColors, spacing } from '@/constants/theme';
import type { GeoPoint, Incident } from '@/types/domain';
import { DEFAULT_REGION, type LayerKind, type MapCanvasProps, type MapRegion } from './mapTypes';

export { DEFAULT_REGION, type LayerKind, type MapCanvasProps };

/**
 * Web version of MapCanvas. react-native-maps has no browser support, so the
 * same data (pins, zones, layers, route, own position, pick mode) is drawn as an
 * SVG projection of the current region. Same props as the native component.
 */
const LAYER_STYLE: Record<LayerKind, { color: string; width: number; dash?: string }> = {
	trail: { color: colors.map.trail, width: 2, dash: '6 4' },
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
	showControls = false,
	onLayersPress,
	onLocatePress,
	onRegionChange,
	caption = 'Cartografía ilustrativa',
	testID = 'map',
}: MapCanvasProps) {
	const [region, setRegion] = useState<MapRegion>(initialRegion);
	const [width, setWidth] = useState(320);

	// Re-centre when the requested focus changes (adjust state while rendering, no effect).
	const focusKey = focus ? `${focus.lat},${focus.lng}` : null;
	const [prevFocusKey, setPrevFocusKey] = useState<string | null>(null);
	if (focusKey !== prevFocusKey) {
		setPrevFocusKey(focusKey);
		if (focus) setRegion((r) => ({ ...r, latitude: focus.lat, longitude: focus.lng }));
	}

	const toXY = (p: GeoPoint) => ({
		x: ((p.lng - (region.longitude - region.longitudeDelta / 2)) / region.longitudeDelta) * width,
		y: ((region.latitude + region.latitudeDelta / 2 - p.lat) / region.latitudeDelta) * height,
	});
	const points = (ps: GeoPoint[]) => ps.map((p) => {
		const { x, y } = toXY(p);
		return `${x},${y}`;
	}).join(' ');

	const zoom = (factor: number) => {
		const next = { ...region, latitudeDelta: region.latitudeDelta * factor, longitudeDelta: region.longitudeDelta * factor };
		setRegion(next);
		onRegionChange?.(next);
	};

	const handlePress = (e: GestureResponderEvent) => {
		if (!onMapPress) return;
		const { locationX, locationY } = e.nativeEvent;
		onMapPress({
			lat: region.latitude + region.latitudeDelta / 2 - (locationY / height) * region.latitudeDelta,
			lng: region.longitude - region.longitudeDelta / 2 + (locationX / width) * region.longitudeDelta,
			accuracy: 5,
		});
	};

	const marker = (key: string, p: GeoPoint, size: number, child: ReactNode, onPress?: () => void, label?: string, mTestID?: string) => {
		const { x, y } = toXY(p);
		if (x < -size || y < -size || x > width + size || y > height + size) return null;
		return (
			<Pressable
				key={key}
				testID={mTestID}
				accessibilityRole={onPress ? 'button' : undefined}
				accessibilityLabel={label}
				onPress={onPress}
				style={[styles.marker, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
			>
				{child}
			</Pressable>
		);
	};

	return (
		<View style={[styles.wrap, { height }]} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
			<Pressable testID={testID} accessibilityLabel="Mapa" style={StyleSheet.absoluteFill} onPress={onMapPress ? handlePress : undefined}>
				<Svg width={width} height={height}>
					<Rect x={0} y={0} width={width} height={height} fill="#E9F1EA" />
					{layers
						.filter((l) => visibleLayers.includes(l.kind))
						.map((l) =>
							l.kind === 'forest' ? (
								<Polygon key={l.id} points={points(l.coords)} fill={colors.map.forest} fillOpacity={0.7} stroke={colors.map.forest} />
							) : (
								<Polyline
									key={l.id}
									points={points(l.coords)}
									fill="none"
									stroke={LAYER_STYLE[l.kind].color}
									strokeWidth={LAYER_STYLE[l.kind].width}
									strokeDasharray={LAYER_STYLE[l.kind].dash}
								/>
							),
						)}
					{zones.map((z) => (
						<Polygon
							key={z.id}
							points={points(z.polygon)}
							fill={severityColors[z.severity].fg}
							fillOpacity={0.2}
							stroke={severityColors[z.severity].fg}
							strokeWidth={1.5}
							onPress={onZonePress ? () => onZonePress(z) : undefined}
						/>
					))}
					{route?.length ? <Polyline points={points(route)} fill="none" stroke={colors.info} strokeWidth={4} /> : null}
					{me ? <Circle cx={toXY(me).x} cy={toXY(me).y} r={11} fill={colors.info} fillOpacity={0.25} /> : null}
				</Svg>
			</Pressable>

			{incidents.map((i) =>
				marker(
					i.id,
					i.location,
					28,
					<View style={[styles.pin, { backgroundColor: severityColors[i.severity].fg }, selectedIncidentId === i.id && styles.pinSelected]}>
						<Icon name={INCIDENT_ICON[i.type]} size={14} color="#FFFFFF" />
					</View>,
					onIncidentPress ? () => onIncidentPress(i) : undefined,
					`Incidente ${i.folio}`,
					`pin-${i.id}`,
				),
			)}
			{brigades
				.filter((b) => b.position)
				.map((b) =>
					marker(
						b.id,
						b.position!,
						22,
						<View style={[styles.brigade, b.status === 'available' && { backgroundColor: colors.success }]}>
							<Text style={styles.brigadeText}>{b.name.replace('Brigada ', '').slice(0, 1)}</Text>
						</View>,
						undefined,
						b.name,
						`brigade-${b.id}`,
					),
				)}
			{me ? marker('me', me, 22, <View style={styles.meOuter}><View style={styles.meInner} /></View>, undefined, 'Mi ubicación', 'me') : null}
			{picked ? marker('picked', picked, 26, <Icon name="map-pin" size={26} color={colors.primary} />, undefined, 'Ubicación ajustada', 'picked') : null}

			{showControls ? (
				<View style={styles.controls}>
					<MapButton icon="plus" label="Acercar" onPress={() => zoom(0.5)} />
					<MapButton icon="minus" label="Alejar" onPress={() => zoom(2)} />
					{onLayersPress ? <MapButton icon="layers" label="Capas" onPress={onLayersPress} /> : null}
					{onLocatePress ? <MapButton icon="crosshair" label="Mi ubicación" onPress={onLocatePress} /> : null}
				</View>
			) : null}
			<View style={styles.north} pointerEvents="none">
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
	wrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#E9F1EA' },
	marker: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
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
