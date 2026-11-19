import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/constants/theme';
import { formatTime } from '@/lib/format';

export interface TimelineItem {
  id: string;
  at: string;
  title: string;
  detail?: string;
}

/** R4 · Cronología and AD1 · Actividad reciente. */
export function Timeline({ items, testID }: { items: TimelineItem[]; testID?: string }) {
  return (
    <View testID={testID} style={styles.list}>
      {items.map((it) => (
        <View key={it.id} style={styles.row} accessibilityLabel={`${formatTime(it.at)} ${it.title}`}>
          <Text style={styles.time}>{formatTime(it.at)}</Text>
          <View style={styles.texts}>
            <Text style={styles.title}>{it.title}</Text>
            {it.detail ? <Text style={styles.detail}>{it.detail}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  time: { width: 44, fontSize: 12, fontWeight: '700', color: colors.text },
  texts: { flex: 1, gap: 2 },
  title: { fontSize: 13, fontWeight: '700', color: colors.text },
  detail: { fontSize: 12, color: colors.textMuted },
});
