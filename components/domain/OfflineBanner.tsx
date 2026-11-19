import { Banner } from '@/components/ui/Banner';
import { formatTime } from '@/lib/format';
import { useSyncStatus } from '@/hooks/useSyncStatus';

/** R1 · Offline banner ("Sin conexión · 3 cambios guardados"). Hidden when online with an empty queue. */
export function OfflineBanner() {
  const s = useSyncStatus();
  if (!s.ready || (s.online && s.pending === 0)) return null;
  const changes = `${s.pending} ${s.pending === 1 ? 'cambio guardado' : 'cambios guardados'}`;
  if (!s.online) {
    return (
      <Banner
        tone="warning"
        icon="wifi-off"
        testID="offline-banner"
        message={`Sin conexión · ${changes}. Mapas descargados disponibles${s.lastSyncAt ? `; última sincronización ${formatTime(s.lastSyncAt)}` : ''}.`}
      />
    );
  }
  return <Banner tone="info" icon="upload-cloud" testID="offline-banner" message={`Con señal · ${changes} pendientes de enviar.`} />;
}
