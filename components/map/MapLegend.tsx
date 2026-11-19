import { StyleSheet, Text, View } from 'react-native';
import { colors, severityColors, spacing } from '@/constants/theme';
import { SEVERITY_LABELS } from '@/lib/format';
import type { Severity } from '@/types/domain';

/** Severity legend (R2, C3). */
export function MapLegend({ title = 'Severidad' }: { title?: string }) {
  return (
    <View style={styles.row} accessibilityLabel={`Leyenda de ${title.toLowerCase()}`}>
      <Text style={styles.title}>{title}</Text>
      {(['alta', 'media', 'baja'] as Severity[]).map((s) => (
        <View key={s} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: severityColors[s].fg }]} />
          <Text style={styles.label}>{SEVERITY_LABELS[s]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  title: { fontSize: 12, fontWeight: '700', color: colors.text },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  label: { fontSize: 12, color: colors.textMuted },
});
