import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { LayerSheet } from '@/components/map/LayerSheet';
import { MapCanvas, type LayerKind } from '@/components/map/MapCanvas';
import { MapLegend } from '@/components/map/MapLegend';
import { Card, ChipGroup, ListRow, LoadingState, Screen, ScreenHeader, SectionHeader, Tag } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useBrigadePositions, useGeoIncidents, useHotspots, useMapLayers } from '@/hooks/queries';
import { useServices } from '@/providers/ServicesProvider';
import type { Incident, Zone } from '@/types/domain';

type Metric = 'severity' | 'concentration' | 'brigades';
const SEVERITY_RANK = { alta: 0, media: 1, baja: 2 } as const;

/**
 * C3 · Zonas críticas (03 Coordinación)
 * 1 Tap marker / zone → R4 · 2 Filters, zoom, layers → map updates · 3 Tab Brigadas → C4
 * GEO GET /zones/hotspots?metric= · GEO GET /incidents?bbox= · FILES tiles
 */
export default function CriticalZones() {
  const router = useRouter();
  const { files } = useServices();
  const [metric, setMetric] = useState<Metric>('severity');
  const [layersOpen, setLayersOpen] = useState(false);
  const [visibleLayers, setVisibleLayers] = useState<LayerKind[]>(['forest', 'trail', 'road']);
  const hotspots = useHotspots(metric);
  const incidents = useGeoIncidents('active');
  const layers = useMapLayers();
  const brigades = useBrigadePositions();

  const all = useMemo(() => incidents.data?.data ?? [], [incidents.data]);
  const zones = hotspots.data ?? [];

  const topIncidentIn = useMemo(
    () => (z: Zone): Incident | undefined =>
      all
        .filter((i) => z.name.toLowerCase().includes(i.zone.toLowerCase()) || i.zone.toLowerCase().includes(z.name.split(' · ')[0].toLowerCase()))
        .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity])[0],
    [all],
  );

  const openZone = (z: Zone) => {
    const top = topIncidentIn(z);
    if (top) router.push(`/incidentes/${top.id}`);
  };

  return (
    <Screen header={<ScreenHeader eyebrow="La Primavera · Coordinación / Coordinador" title="Zonas críticas" subtitle="Dónde se concentran los incidentes" />}>
      <ChipGroup<Metric>
        accessibilityLabel="Filtrar zonas"
        value={metric}
        onChange={setMetric}
        options={[
          { value: 'severity', label: 'Severidad' },
          { value: 'concentration', label: 'Concentración' },
          { value: 'brigades', label: 'Brigadas' },
        ]}
      />
      <MapCanvas
        height={320}
        testID="zones-map"
        zones={zones}
        onZonePress={openZone}
        incidents={all}
        onIncidentPress={(i) => router.push(`/incidentes/${i.id}`)}
        brigades={metric === 'brigades' ? (brigades.data ?? []) : []}
        layers={layers.data?.data ?? []}
        visibleLayers={visibleLayers}
        tileUrlTemplate={files.tileUrlTemplate()}
        showControls
        onLayersPress={() => setLayersOpen(true)}
      />
      <MapLegend />

      <SectionHeader title="Prioridad de zonas" />
      {hotspots.isLoading ? (
        <LoadingState />
      ) : (
        <Card style={styles.list} testID="zone-priority-list">
          {zones.map((z) => (
            <ListRow
              key={z.id}
              title={z.name}
              subtitle={`${z.incidentCount} incidentes · ${z.brigades} ${z.brigades === 1 ? 'brigada' : 'brigadas'}`}
              right={<Tag label={`Zona ${z.priority}`} tone={z.priority === 'A' ? 'danger' : z.priority === 'B' ? 'warning' : 'success'} />}
              onPress={() => openZone(z)}
            />
          ))}
        </Card>
      )}
      <View style={styles.note}>
        <Text style={styles.caption}>Las zonas se recalculan con cada filtro (consultas espaciales &lt; 5 s).</Text>
      </View>
      <LayerSheet visible={layersOpen} value={visibleLayers} onChange={setVisibleLayers} onClose={() => setLayersOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 0, paddingVertical: spacing.xs },
  note: { alignItems: 'center' },
  caption: { fontSize: 11, color: colors.textSubtle },
});
