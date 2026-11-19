import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/ui/Card';
import { colors, spacing } from '@/constants/theme';
import { formatTime } from '@/lib/format';
import type { Incident } from '@/types/domain';
import { IncidentTags } from './IncidentTags';

/** R3 / AD2 incident card: severity, status, owner. */
export function IncidentCard({
  incident,
  owner,
  onPress,
  left,
  right,
}: {
  incident: Incident;
  owner?: string;
  onPress?: () => void;
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <Card onPress={onPress} testID={`incident-${incident.id}`} accessibilityLabel={`${incident.folio} ${incident.title}`}>
      <View style={styles.row}>
        {left}
        <View style={styles.body}>
          <IncidentTags incident={incident} />
          <Text style={styles.title}>{incident.title}</Text>
          <Text style={styles.meta}>
            {incident.folio} · {incident.zone} · {formatTime(incident.reportedAt)}
          </Text>
          {owner ? <Text style={styles.owner}>{owner}</Text> : null}
        </View>
        {right}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  body: { flex: 1, gap: 4 },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  owner: { fontSize: 12, color: colors.primary, fontWeight: '600' },
});
