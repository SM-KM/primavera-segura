import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { colors, spacing } from '@/constants/theme';
import type { IntervalCount } from '@/types/domain';

/** C2 · Current vs. reference period (paired bars). */
export function PairedBarChart({
  current,
  reference,
  currentLabel,
  referenceLabel,
  height = 120,
  testID,
}: {
  current: IntervalCount[];
  reference: IntervalCount[];
  currentLabel: string;
  referenceLabel: string;
  height?: number;
  testID?: string;
}) {
  const max = Math.max(1, ...current.map((d) => d.count), ...reference.map((d) => d.count));
  const n = Math.max(current.length, reference.length);
  return (
    <View testID={testID} accessibilityLabel={`Comparación ${currentLabel} contra ${referenceLabel}`}>
      <View style={[styles.bars, { height }]}>
        {Array.from({ length: n }, (_, i) => {
          const c = current[i]?.count ?? 0;
          const r = reference[i]?.count ?? 0;
          const hc = Math.max(3, (c / max) * height);
          const hr = Math.max(3, (r / max) * height);
          return (
            <View key={i} style={styles.group}>
              <Svg width={14} height={hr}>
                <Rect x={0} y={0} width={14} height={hr} rx={3} fill={colors.primaryTint} />
              </Svg>
              <Svg width={14} height={hc}>
                <Rect x={0} y={0} width={14} height={hc} rx={3} fill={colors.primary} />
              </Svg>
            </View>
          );
        })}
      </View>
      <View style={styles.labels}>
        {Array.from({ length: n }, (_, i) => (
          <Text key={i} style={styles.label}>
            {current[i]?.label ?? reference[i]?.label}
          </Text>
        ))}
      </View>
      <View style={styles.legend}>
        <Legend color={colors.primary} label={`Actual · ${currentLabel}`} />
        <Legend color={colors.primaryTint} label={`Referencia · ${referenceLabel}`} />
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' },
  group: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  labels: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 6 },
  label: { fontSize: 10, color: colors.textMuted },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  legendText: { fontSize: 11, color: colors.textMuted },
});
