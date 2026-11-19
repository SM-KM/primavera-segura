import { StyleSheet, Text } from 'react-native';
import { colors, typography } from '@/constants/theme';
import { Card } from './Card';

export function KpiCard({
  label,
  value,
  caption,
  tone = 'default',
  testID,
}: {
  label: string;
  value: string | number;
  caption?: string;
  tone?: 'default' | 'danger' | 'primary';
  testID?: string;
}) {
  const color = tone === 'danger' ? colors.danger : tone === 'primary' ? colors.primary : colors.text;
  return (
    <Card style={styles.card} testID={testID} accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[typography.kpi, { color }]}>{value}</Text>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, gap: 4, minWidth: 140 },
  label: { fontSize: 12, color: colors.textMuted },
  caption: { fontSize: 11, color: colors.textSubtle },
});
