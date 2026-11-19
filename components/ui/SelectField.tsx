import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Seleccionar',
  error,
  testID,
}: {
  label: string;
  value: string | null;
  options: SelectOption[];
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  testID?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected?.label ?? placeholder }}
        onPress={() => setOpen(true)}
        style={[styles.box, error ? { borderColor: colors.danger } : null]}
        testID={testID}
      >
        <View style={styles.texts}>
          <Text style={styles.label}>{label}</Text>
          <Text style={[styles.value, !selected && { color: colors.textSubtle }]}>{selected?.label ?? placeholder}</Text>
        </View>
        <Icon name="chevron-down" color={colors.textMuted} />
      </Pressable>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        {options.map((o) => (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            onPress={() => {
              onChange(o.value);
              setOpen(false);
            }}
            style={styles.option}
          >
            <View style={styles.texts}>
              <Text style={styles.optionText}>{o.label}</Text>
              {o.description ? <Text style={styles.label}>{o.description}</Text> : null}
            </View>
            {o.value === value ? <Icon name="check" color={colors.primary} /> : null}
          </Pressable>
        ))}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  texts: { flex: 1, gap: 2 },
  label: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  value: { fontSize: 15, color: colors.text },
  error: { color: colors.danger, fontSize: 12 },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md },
  optionText: { fontSize: 15, color: colors.text },
});
