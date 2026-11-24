import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Banner, Button, Card, ListRow, ProgressBar, Screen, ScreenHeader, SectionHeader, Tag, ToggleRow } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { config } from '@/constants/config';
import { qk, useMapPackages } from '@/hooks/queries';
import { useSyncStatus } from '@/hooks/useSyncStatus';
import { formatDateTime, formatTime } from '@/lib/format';
import { useServices } from '@/providers/ServicesProvider';
import { SyncFailedError } from '@/services/sync/syncEngine';
import type { QueueItem } from '@/services/sync/queue';

const KIND_LABEL: Record<QueueItem['kind'], string> = {
  'incident.create': 'Nuevo incidente',
  'incident.status': 'Cambio de estado',
  'incident.event': 'Avance de misión',
  position: 'Posición GPS',
};

/**
 * R8 · Sincronización (04 Conectividad)
 * 1 Comprobar conexión y sincronizar (ok) → queue emptied · 2 Sync fails / signal lost → E1
 * 3 Gestionar mapas → download / delete packs · 4 Back → R7
 * SYNC POST /sync/batch · FILES GET /tiles/packages · DEVICE local queue
 */
export default function SyncScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { sync, offlineMaps, storage, demoMode, setSimulatedOffline } = useServices();
  const status = useSyncStatus();
  const packages = useMapPackages();
  const [items, setItems] = useState<QueueItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [usedMb, setUsedMb] = useState(0);
  const [busyPack, setBusyPack] = useState<string | null>(null);

  useEffect(() => {
    void sync.queue.list().then(setItems);
  }, [sync, status.pending]);

  const packsMb = (packages.data ?? []).filter((p) => p.downloaded).reduce((n, p) => n + p.sizeMb, 0);
  useEffect(() => {
    void storage.usageBytes?.().then((b) => setUsedMb(Math.round(b / (1024 * 1024)) + packsMb));
  }, [storage, packsMb, status.pending]);

  const syncNow = async () => {
    setResult(null);
    setSyncing(true);
    try {
      const r = await sync.syncNow();
      setResult(r.sent ? `Sincronizado: ${r.sent} ${r.sent === 1 ? 'cambio enviado' : 'cambios enviados'}.` : 'Todo está al día.');
      void qc.invalidateQueries();
    } catch (e) {
      if (e instanceof SyncFailedError || e instanceof Error) router.push('/error-sincronizacion');
    } finally {
      setSyncing(false);
    }
  };

  const togglePack = async (id: string, downloaded: boolean) => {
    setBusyPack(id);
    try {
      if (downloaded) await offlineMaps.remove(id);
      else await offlineMaps.download(id);
      await qc.invalidateQueries({ queryKey: qk.packages });
    } finally {
      setBusyPack(null);
    }
  };

  return (
    <Screen
      header={
        <ScreenHeader
          eyebrow="La Primavera · Conectividad / Rescatista"
          title="Sincronización"
          subtitle="Datos guardados en este dispositivo"
          onBack={() => (router.canGoBack() ? router.back() : router.navigate('/responder/perfil'))}
          right={<View />}
        />
      }
    >
      <Card tone={status.online ? 'primary' : 'warning'} testID="connection-card">
        <View style={styles.between}>
          <Text style={styles.title}>{status.online ? 'Con conexión' : 'Sin conexión'}</Text>
          <Tag label={status.online ? 'En línea' : 'Modo sin conexión'} tone={status.online ? 'success' : 'warning'} />
        </View>
        <Text style={styles.meta}>Última sincronización: {status.lastSyncAt ? formatDateTime(status.lastSyncAt) : 'nunca'}</Text>
        {status.lastAttemptAt && status.lastError ? <Text style={styles.meta}>Último intento: {formatTime(status.lastAttemptAt)}</Text> : null}
      </Card>

      {result ? <Banner tone="success" message={result} testID="sync-result" /> : null}

      <SectionHeader title={`Cambios pendientes (${status.pending})`} />
      <Card style={styles.list} testID="pending-queue">
        {items.length === 0 ? (
          <Text style={styles.meta}>No hay cambios pendientes.</Text>
        ) : (
          items.map((i) => <ListRow key={i.id} icon="upload-cloud" title={KIND_LABEL[i.kind]} subtitle={`Guardado ${formatTime(i.createdAt)}${i.attempts ? ` · ${i.attempts} intento(s)` : ''}`} />)
        )}
      </Card>
      <Button label="Comprobar conexión y sincronizar" icon="refresh-cw" loading={syncing} onPress={syncNow} testID="sync-now" />

      <SectionHeader title="Mapas descargados" />
      <Card style={styles.list}>
        {(packages.data ?? []).map((p) => (
          <ListRow
            key={p.id}
            icon="map"
            title={p.name}
            subtitle={`${p.sizeMb} MB${p.downloaded ? ' · Disponible sin conexión' : ''}`}
            right={
              <Button
                label={p.downloaded ? `Eliminar ${p.name}` : `Descargar ${p.name}`}
                variant="link"
                loading={busyPack === p.id}
                onPress={() => togglePack(p.id, p.downloaded)}
              />
            }
          />
        ))}
        {packages.isError ? <Text style={styles.meta}>Sin conexión: no se puede consultar el catálogo de mapas.</Text> : null}
      </Card>

      <SectionHeader title="Almacenamiento local" />
      <Card>
        <View style={styles.between}>
          <Text style={styles.meta}>Uso del dispositivo</Text>
          <Text style={styles.title} testID="storage-usage">
            {usedMb} / {config.storageQuotaMb} MB
          </Text>
        </View>
        <ProgressBar value={usedMb / config.storageQuotaMb} label="Uso de almacenamiento" />
      </Card>

      {demoMode ? (
        <Card tone="muted">
          <ToggleRow title="Simular sin señal (demo)" subtitle="Prueba el modo sin conexión y la cola local" value={!status.online} onValueChange={setSimulatedOffline} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  list: { gap: 0, paddingVertical: spacing.sm },
});
