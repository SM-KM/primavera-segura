import { useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { IncidentTags } from '@/components/domain';
import { LayerSheet } from '@/components/map/LayerSheet';
import { MapCanvas, type LayerKind } from '@/components/map/MapCanvas';
import { MapLegend } from '@/components/map/MapLegend';
import { Banner, Button, Card, ListRow, Screen, ScreenHeader, SearchBar } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useGeoIncidents, useMapLayers, useMyMission, useMyPosition, useRoute, useTrailSearch } from '@/hooks/queries';
import { formatKm } from '@/lib/format';
import { useServices } from '@/providers/ServicesProvider';
import type { GeoPoint, Incident } from '@/types/domain';

/**
 * R2 · Mapa operativo (02 Operación)
 * 1 Tap pin / Ver detalle → R4 · 2 Pin of another incident → R3 · 3 Iniciar ruta → route drawn
 * 4 Search / layers / zoom → map updates · 5 Tab Inicio → R1
 * FILES tiles (offline packs) · GEO incidents?bbox · GEO trails?q · API routes · DEVICE GPS
 */
export default function OperationalMap() {
  const router = useRouter();
  const params = useLocalSearchParams<{ modo?: string; centrar?: string; incidente?: string }>();
  const { files, drafts } = useServices();
  const pickMode = params.modo === 'ubicacion';

  const gps = useMyPosition();
  const mission = useMyMission();
  const incidents = useGeoIncidents('active');
  const layers = useMapLayers();
  const route = useRoute();

  const [query, setQuery] = useState('');
  const trails = useTrailSearch(query);
  const [visibleLayers, setVisibleLayers] = useState<LayerKind[]>(['forest', 'trail', 'road', 'stream']);
  const [layersOpen, setLayersOpen] = useState(false);
  const [pickedId, setSelectedId] = useState<string | null>(params.incidente ?? null);
  const [manualFocus, setFocus] = useState<GeoPoint | null>(null);
  const [picked, setPicked] = useState<GeoPoint | null>(null);

  const missionIncidentId = mission.data?.data?.incidentId;
  const all = useMemo(() => incidents.data?.data ?? [], [incidents.data]);

  // Links from R1/R4 change the params of an already-mounted tab: reset local choices.
  const [prevParams, setPrevParams] = useState(`${params.incidente}|${params.centrar}`);
  if (`${params.incidente}|${params.centrar}` !== prevParams) {
    setPrevParams(`${params.incidente}|${params.centrar}`);
    setSelectedId(params.incidente ?? null);
    setFocus(null);
  }
  // The responder's mission is selected by default; "Centrar mapa" focuses the GPS fix.
  const selectedId = pickedId ?? missionIncidentId ?? null;
  const focus = manualFocus ?? (params.centrar && gps.data ? gps.data : null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return all.filter((i) => [i.folio, i.title, i.zone].some((f) => f.toLowerCase().includes(q)));
  }, [query, all]);

  const selected = all.find((i) => i.id === selectedId) ?? null;
  const isOther = selected && selected.id !== missionIncidentId;

  const selectIncident = (i: Incident) => {
    setSelectedId(i.id);
    setFocus(i.location);
    route.reset();
  };

  const startRoute = () => {
    if (!selected || !gps.data) return;
    route.mutate({ from: gps.data, to: selected.location });
  };

  const usePicked = async () => {
    const loc = picked ?? gps.data;
    if (!loc) return;
    await drafts.patch({ location: { lat: loc.lat, lng: loc.lng, accuracy: loc.accuracy ?? 5 } });
    router.navigate('/responder/incidentes/nuevo');
  };

  return (
    <Screen header={<ScreenHeader eyebrow="La Primavera · Operación / Rescatista" title="Mapa operativo" subtitle="Senderos, accesos e incidentes georreferenciados" />}>
      {pickMode ? (
        <Banner tone="info" icon="map-pin" title="Ajustar ubicación" message="Toca el mapa para colocar la ubicación del incidente." testID="pick-banner" />
      ) : null}

      <SearchBar value={query} onChangeText={setQuery} placeholder="Buscar sendero, zona o incidente" testID="map-search" />
      {matches.length || trails.data?.length ? (
        <Card style={styles.results}>
          {matches.map((i) => (
            <ListRow key={i.id} icon="alert-triangle" title={`${i.folio} · ${i.title}`} subtitle={i.zone} onPress={() => (selectIncident(i), setQuery(''))} />
          ))}
          {trails.data?.map((t) => (
            <ListRow
              key={t.id}
              icon="git-commit"
              title={t.name}
              subtitle={t.kind === 'trail' ? 'Sendero' : 'Camino'}
              onPress={() => {
                setFocus(t.coords[Math.floor(t.coords.length / 2)]);
                setQuery('');
              }}
            />
          ))}
        </Card>
      ) : null}

      <MapCanvas
        height={pickMode ? 380 : 330}
        focus={focus}
        me={gps.data ?? null}
        incidents={pickMode ? [] : all}
        selectedIncidentId={selectedId}
        onIncidentPress={selectIncident}
        layers={layers.data?.data ?? []}
        visibleLayers={visibleLayers}
        route={route.data?.path ?? null}
        tileUrlTemplate={files.tileUrlTemplate()}
        picked={pickMode ? picked : null}
        onMapPress={pickMode ? setPicked : undefined}
        showControls
        onLayersPress={() => setLayersOpen(true)}
        onLocatePress={() => gps.data && setFocus({ ...gps.data })}
      />
      <MapLegend />

      {pickMode ? (
        <Button label="Usar esta ubicación" icon="check" disabled={!picked && !gps.data} onPress={usePicked} />
      ) : selected ? (
        <Card testID="selected-incident">
          <IncidentTags incident={selected} />
          <Text style={styles.title}>{selected.title}</Text>
          <Text style={styles.meta}>
            {selected.folio} · {selected.zone}
          </Text>
          {route.data ? (
            <Banner tone="success" icon="navigation" message={`Ruta trazada · ${formatKm(route.data.distanceKm)} · ${route.data.etaMinutes} min a pie`} testID="route-info" />
          ) : null}
          {route.isError ? <Banner tone="danger" message="No pudimos calcular la ruta. Revisa tu conexión." /> : null}
          <View style={styles.row}>
            <Button label="Ver detalle" variant="secondary" compact style={styles.flex} onPress={() => router.push(`/incidentes/${selected.id}`)} />
            {isOther ? (
              <Button
                label="Ver en la lista"
                variant="secondary"
                compact
                style={styles.flex}
                onPress={() => router.navigate({ pathname: '/responder/incidentes', params: { q: selected.zone } })}
              />
            ) : null}
          </View>
          {!route.data ? (
            <Button
              label={`Iniciar ruta al incidente${mission.data?.data && !isOther ? ` · ${formatKm(mission.data.data.distanceKm)}` : ''}`}
              icon="navigation"
              loading={route.isPending}
              disabled={!gps.data}
              onPress={startRoute}
            />
          ) : null}
        </Card>
      ) : null}

      <LayerSheet visible={layersOpen} value={visibleLayers} onChange={setVisibleLayers} onClose={() => setLayersOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  results: { paddingVertical: 0, gap: 0 },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
