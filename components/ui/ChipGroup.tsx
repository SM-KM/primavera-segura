import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';

export interface ChipOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export interface ChipGroupProps<T extends string> {
  options: ChipOption<T>[];
  value: T | null;
  onChange: (v: T) => void;
  accessibilityLabel?: string;
  scroll?: boolean;
}

/** Filter chips (R3, C2, C3, AD2, AD3) and single-choice selectors (R5 severity). */
export function ChipGroup<T extends string>({ options, value, onChange, accessibilityLabel, scroll = true }: ChipGroupProps<T>) {
  const chips = options.map((o) => {
    const selected = o.value === value;
    const text = o.count !== undefined ? `${o.label} ${o.count}` : o.label;
    return (
      <Pressable
        key={o.value}
        accessibilityRole="radio"
        accessibilityState={{ selected, checked: selected }}
        accessibilityLabel={text}
        onPress={() => onChange(o.value)}
        style={[styles.chip, selected && styles.selected]}
      >
        <Text style={[styles.text, selected && styles.selectedText]}>{text}</Text>
      </Pressable>
    );
  });
  if (!scroll) {
    return (
      <ScrollView accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} scrollEnabled={false} contentContainerStyle={styles.wrapRow}>
        {chips}
      </ScrollView>
    );
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      contentContainerStyle={styles.row}
    >
      {chips}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingVertical: 2 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  text: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  selectedText: { color: colors.primary },
});
