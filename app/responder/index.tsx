import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { MissionCard, OfflineBanner } from '@/components/domain';
import { MapCanvas } from '@/components/map/MapCanvas';
import { Button, Card, DemoNotice, EmptyState, Icon, LoadingState, Screen, ScreenHeader, SectionHeader, Tag } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useMe, useMyMission, useMyPosition, useRemoteSyncStatus } from '@/hooks/queries';
import { useOnline } from '@/hooks/useSyncStatus';
import { formatCoords, formatDate, formatTime, greeting } from '@/lib/format';
import { useSession } from '@/providers/AuthProvider';

/**
 * R1 · Inicio del rescatista (08 Perfiles)
 * 1 Ver misión → R4 · 2 Reportar → R5 · 3 Abrir / Centrar mapa → R2 · 4 Tab Incidentes → R3 · 5 Tab Perfil → R7
 * API GET /me/mission · GEO incident location · FILES cached tiles · DEVICE GPS + queue count · SYNC GET /sync/status
 */
export default function ResponderHome() {
  const router = useRouter();
  const session = useSession();
  const online = useOnline();
  const me = useMe();
  const mission = useMyMission();
  const gps = useMyPosition();
  useRemoteSyncStatus(online);

  const firstName = session.claims.name.split(' ')[0];
  const user = me.data?.data;
  const m = mission.data?.data ?? null;

  return (
    <Screen
      refreshing={mission.isFetching}
      onRefresh={() => {
        void mission.refetch();
        void gps.refetch();
      }}
      header={
        <ScreenHeader
          eyebrow="La Primavera · Inicio / Rescatista"
          title={`${greeting()}, ${firstName}`}
          subtitle={user ? `Brigada ${user.brigadeName ?? '—'} · ${user.shift ?? ''}` : undefined}
        />
      }
    >
      <View style={styles.duty}>
        <Tag label="En servicio" tone="success" />
        <Text style={styles.date}>
          {formatDate(new Date().toISOString())} · {formatTime(new Date().toISOString())}
        </Text>
      </View>

      <OfflineBanner />

      {mission.isLoading ? (
        <LoadingState label="Cargando tu misión…" />
      ) : m ? (
        <MissionCard mission={m} onOpen={() => router.push(`/incidentes/${m.incidentId}`)} />
      ) : (
        <Card tone="muted">
          <EmptyState icon="flag" title="Sin misión activa" message="Coordinación te notificará cuando tengas una asignación." />
        </Card>
      )}
      {mission.data?.fromCache ? <Text style={styles.cache}>Mostrando datos guardados en el dispositivo.</Text> : null}

      <SectionHeader title="Accesos operativos" />
      <View style={styles.actions}>
        <Button label="Reportar" icon="plus" style={styles.flex} onPress={() => router.push('/responder/incidentes/nuevo')} />
        <Button label="Abrir mapa" icon="map" variant="secondary" style={styles.flex} onPress={() => router.navigate('/responder/mapa')} />
      </View>

      <SectionHeader title="Tu ubicación" actionLabel="Centrar mapa" onAction={() => router.navigate({ pathname: '/responder/mapa', params: { centrar: '1' } })} />
      <MapCanvas
        height={200}
        testID="mini-map"
        me={gps.data ?? null}
        focus={gps.data ?? null}
        incidents={m ? [m.incident] : []}
        onIncidentPress={(i) => router.push(`/incidentes/${i.id}`)}
      />
      {gps.data ? (
        <View style={styles.location}>
          <Icon name="crosshair" size={16} color={colors.textMuted} />
          <View>
            <Text style={styles.locTitle}>{m?.incident.zone ? `Cerca de ${m.incident.zone}` : 'Posición actual'}</Text>
            <Text style={styles.locMeta}>
              {formatCoords(gps.data.lat, gps.data.lng)} · GPS {formatTime((gps.data as { at?: string }).at ?? new Date().toISOString())} · ±{Math.round(gps.data.accuracy ?? 0)} m
            </Text>
          </View>
        </View>
      ) : gps.isError ? (
        <Text style={styles.cache}>Activa el permiso de ubicación para ver tu posición.</Text>
      ) : null}

      <DemoNotice text="Escenario demostrativo · Sin instrucciones operativas reales." />
    </Screen>
  );
}

const styles = StyleSheet.create({
  duty: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { fontSize: 12, color: colors.textMuted },
  actions: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  location: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  locTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  locMeta: { fontSize: 11, color: colors.textMuted },
  cache: { fontSize: 12, color: colors.textMuted },
});
