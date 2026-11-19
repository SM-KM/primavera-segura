import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Tag } from '@/components/ui/Tag';
import { colors } from '@/constants/theme';
import { formatTime } from '@/lib/format';
import type { Brigade } from '@/types/domain';

/** C4 · Field tracking card: status, GPS time, progress. */
export function BrigadeCard({ brigade }: { brigade: Brigade }) {
  return (
    <Card testID={`brigade-card-${brigade.id}`}>
      <View style={styles.top}>
        <Text style={styles.name}>{brigade.name}</Text>
        <Tag label={`${brigade.members} integrantes`} />
      </View>
      {brigade.mission ? (
        <>
          <Text style={styles.meta}>
            {brigade.mission.folio} · {brigade.mission.label}
          </Text>
          <View style={styles.top}>
            <Text style={styles.stage}>{brigade.mission.stage}</Text>
            {brigade.position ? <Text style={styles.gps}>GPS {formatTime(brigade.position.at)}</Text> : null}
          </View>
          <ProgressBar value={brigade.mission.progress} label={`Avance de ${brigade.name}`} />
        </>
      ) : (
        <Text style={styles.meta}>Disponible en base{brigade.distanceKm ? ` · A ${brigade.distanceKm} km` : ''}</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  stage: { fontSize: 12, color: colors.primary, fontWeight: '600' },
  gps: { fontSize: 11, color: colors.textSubtle },
});
