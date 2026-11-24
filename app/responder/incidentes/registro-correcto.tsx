import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { SeverityTag } from '@/components/domain';
import { Banner, Button, Card, StatusScreen, Tag } from '@/components/ui';
import { colors } from '@/constants/theme';
import { useSyncStatus } from '@/hooks/useSyncStatus';
import type { Severity } from '@/types/domain';

/**
 * R6 · Registro correcto (07 Estados)
 * 1 Ver incidente registrado → R3 · 2 Volver al mapa → R2
 * API response of POST /incidents (folio, status) · SYNC notify coordination when synced
 */
export default function RegistrationSuccess() {
  const router = useRouter();
  const p = useLocalSearchParams<{ folio?: string; titulo?: string; zona?: string; severidad?: Severity; queued?: string }>();
  const { pending } = useSyncStatus();
  const queued = p.queued === '1';

  return (
    <StatusScreen
      testID="registration-success"
      eyebrow="La Primavera · Estados / Rescatista"
      headerTitle="Confirmación"
      icon="check"
      tone="success"
      title={queued ? 'Incidente guardado en el dispositivo' : 'Incidente registrado'}
      message={
        queued
          ? 'Se enviará automáticamente cuando haya señal. Coordinación recibirá el aviso al sincronizar.'
          : 'Coordinación fue notificada. El registro queda pendiente de validación.'
      }
      actions={
        <>
          <Button label="Ver incidente registrado" onPress={() => router.dismissTo({ pathname: '/responder/incidentes', params: { q: p.folio ?? '' } })} />
          <Button label="Volver al mapa" variant="secondary" icon="map" onPress={() => router.navigate('/responder/mapa')} />
        </>
      }
    >
      <Card>
        <Text style={styles.folio} testID="folio">
          {queued ? 'Folio provisional · se asigna al sincronizar' : `Folio ${p.folio}`}
        </Text>
        {p.titulo ? <Text style={styles.title}>{p.titulo}</Text> : null}
        {p.zona ? <Text style={styles.meta}>{p.zona}</Text> : null}
        {p.severidad ? <SeverityTag severity={p.severidad} /> : null}
        <Tag label="Estado: pendiente de validación" tone="warning" />
      </Card>
      {pending > 0 ? (
        <Banner tone="warning" icon="wifi-off" testID="pending-note" message={`Sin conexión: este registro forma parte de ${pending} ${pending === 1 ? 'cambio pendiente' : 'cambios pendientes'}.`} />
      ) : null}
    </StatusScreen>
  );
}

const styles = StyleSheet.create({
  folio: { fontSize: 13, fontWeight: '800', color: colors.primary },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
});
