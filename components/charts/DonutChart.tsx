import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { colors, spacing } from '@/constants/theme';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

/** C1 · Response status. Center shows the share of the first slice. */
export function DonutChart({ slices, size = 108, centerCaption = 'cerrados', testID }: { slices: DonutSlice[]; size?: number; centerCaption?: string; testID?: string }) {
  const total = slices.reduce((n, s) => n + s.value, 0) || 1;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offsets = slices.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + (slices[i - 1].value / total) * c], []);
  const pct = Math.round((slices[0]?.value ?? 0) / total * 100);
  return (
    <View style={styles.row} testID={testID}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceMuted} strokeWidth={stroke} fill="none" />
            {slices.map((s, i) => {
              const len = (s.value / total) * c;
              return (
                <Circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={s.color}
                  strokeWidth={stroke}
                  fill="none"
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offsets[i]}
                />
              );
            })}
          </G>
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <Text style={styles.pct}>{pct} %</Text>
          <Text style={styles.caption}>{centerCaption}</Text>
        </View>
      </View>
      <View style={styles.legend}>
        {slices.map((s) => (
          <View key={s.label} style={styles.legendRow} accessibilityLabel={`${s.label}: ${s.value}`}>
            <View style={[styles.swatch, { backgroundColor: s.color }]} />
            <Text style={styles.legendLabel}>{s.label}</Text>
            <Text style={styles.legendValue}>{s.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
  center: { alignItems: 'center', justifyContent: 'center' },
  pct: { fontSize: 20, fontWeight: '800', color: colors.text },
  caption: { fontSize: 10, color: colors.textMuted },
  legend: { flex: 1, gap: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  legendLabel: { flex: 1, fontSize: 12, color: colors.textMuted },
  legendValue: { fontSize: 12, fontWeight: '700', color: colors.text },
});
