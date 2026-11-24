import { useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { Banner, Button, Card, StatusScreen } from '@/components/ui';
import { colors } from '@/constants/theme';
import { config } from '@/constants/config';
import { useSyncStatus } from '@/hooks/useSyncStatus';
import { formatDateTime } from '@/lib/format';
import { useServices } from '@/providers/ServicesProvider';

/**
 * E1 · Error recuperable CON-02 (07 Estados)
 * 1 Reintentar sincronización → R8 · 2 Continuar sin conexión → R1 · 3 Consultar ayuda → help article
 * SYNC retry with exponential back-off · DEVICE changes kept in local queue
 */
export default function RecoverableError() {
  const router = useRouter();
  const { sync, device } = useServices();
  const status = useSyncStatus();
  const [retrying, setRetrying] = useState(false);
  const [stillFailing, setStillFailing] = useState(false);

  const retry = async () => {
    setRetrying(true);
    setStillFailing(false);
    try {
      await sync.syncWithBackoff();
      router.dismissTo('/responder/perfil/sincronizacion');
    } catch {
      setStillFailing(true);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <StatusScreen
      testID="sync-error"
      eyebrow="La Primavera · Estados / Rescatista"
      headerTitle="Conexión interrumpida"
      icon="cloud-off"
      tone="warning"
      code="CON-02"
      title="No pudimos sincronizar"
      message="Tus datos están a salvo en este dispositivo y puedes seguir trabajando sin conexión."
      actions={
        <>
          <Button label="Reintentar sincronización" icon="refresh-cw" loading={retrying} onPress={retry} />
          <Button label="Continuar sin conexión" variant="secondary" onPress={() => router.navigate('/responder')} />
          <Button label="Consultar ayuda" variant="ghost" icon="help-circle" onPress={() => void device.linker.openUrl(config.helpUrl)} />
        </>
      }
    >
      <Card tone="primary">
        <Text style={styles.strong} testID="protected-count">
          {status.pending} {status.pending === 1 ? 'cambio protegido' : 'cambios protegidos'}
        </Text>
        <Text style={styles.meta}>Última sincronización correcta: {status.lastSyncAt ? formatDateTime(status.lastSyncAt) : 'sin registro'}</Text>
        <Text style={styles.meta}>Último intento: {status.lastAttemptAt ? formatDateTime(status.lastAttemptAt) : '—'}</Text>
      </Card>
      {stillFailing ? <Banner tone="danger" message="Todavía no hay señal. Tus cambios siguen guardados." testID="still-failing" /> : null}
      <Banner tone="warning" icon="shield" title="Recomendación de seguridad" message="Busca un punto alto o despejado para recuperar señal, sin desviarte de la ruta segura." />
    </StatusScreen>
  );
}

const styles = StyleSheet.create({
  strong: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
});
