import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { colors, spacing } from '@/constants/theme';
import { formatKm, STATUS_LABELS } from '@/lib/format';
import type { Mission } from '@/types/domain';
import { SeverityTag } from './IncidentTags';

/** R1 · Active mission card (INC-026-041, ETA 12 min). */
export function MissionCard({ mission, onOpen }: { mission: Mission; onOpen: () => void }) {
  const { incident, brigade } = mission;
  return (
    <Card tone="primary" testID="mission-card">
      <View style={styles.top}>
        <Text style={styles.eyebrow}>TU MISIÓN ACTIVA</Text>
        <SeverityTag severity={incident.severity} />
      </View>
      <Text style={styles.title}>
        {incident.type === 'rescate' ? 'Rescate en' : 'Atención en'} {incident.zone}
      </Text>
      <Text style={styles.meta}>
        {incident.folio} · {incident.title}
      </Text>
      <View style={styles.row}>
        <View>
          <Text style={styles.stage}>{STATUS_LABELS[incident.status]}</Text>
          <Text style={styles.meta}>
            {brigade.members} integrantes · {formatKm(mission.distanceKm)}
          </Text>
        </View>
        <View style={styles.eta}>
          <Text style={styles.etaValue}>{mission.etaMinutes} min</Text>
          <Text style={styles.meta}>Llegada estimada</Text>
        </View>
      </View>
      <Button label="Ver misión y actualizar estado" icon="arrow-right" onPress={onOpen} />
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { fontSize: 10, fontWeight: '800', color: colors.primary, letterSpacing: 0.6 },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingVertical: spacing.sm },
  stage: { fontSize: 14, fontWeight: '700', color: colors.text },
  eta: { alignItems: 'flex-end' },
  etaValue: { fontSize: 24, fontWeight: '800', color: colors.primary },
});
