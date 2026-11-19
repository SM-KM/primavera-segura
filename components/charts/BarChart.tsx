import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { colors, spacing } from '@/constants/theme';
import type { IntervalCount } from '@/types/domain';

/** C1 · Incidents per interval. The latest bar is highlighted. */
export function BarChart({ data, height = 120, title, testID }: { data: IntervalCount[]; height?: number; title?: string; testID?: string }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((n, d) => n + d.count, 0);
  return (
    <View testID={testID} accessibilityLabel={`${title ?? 'Gráfica de barras'}: ${data.map((d) => `${d.label} ${d.count}`).join(', ')}`}>
      <View style={[styles.bars, { height: height + 18 }]}>
        {data.map((d, i) => {
          const h = Math.max(4, (d.count / max) * height);
          const last = i === data.length - 1;
          return (
            <View key={d.label} style={styles.col}>
              <Text style={styles.value}>{d.count}</Text>
              <Svg width="100%" height={h}>
                <Rect x="15%" y={0} width="70%" height={h} rx={4} fill={last ? colors.primary : colors.primaryTint} />
              </Svg>
            </View>
          );
        })}
      </View>
      <View style={styles.labels}>
        {data.map((d) => (
          <Text key={d.label} style={styles.label}>
            {d.label}
          </Text>
        ))}
      </View>
      <Text style={styles.total}>Total del periodo: {total} incidentes</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  value: { fontSize: 12, fontWeight: '700', color: colors.text },
  labels: { flexDirection: 'row', gap: spacing.sm, marginTop: 6 },
  label: { flex: 1, textAlign: 'center', fontSize: 10, color: colors.textMuted },
  total: { fontSize: 11, color: colors.textSubtle, marginTop: spacing.sm },
});
