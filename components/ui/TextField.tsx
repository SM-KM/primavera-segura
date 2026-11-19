import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';
import { Icon, type IconName } from './Icon';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  icon?: IconName;
  /** Adds the show / hide toggle used for passwords (A1). */
  secureToggle?: boolean;
  multiline?: boolean;
}

export function TextField({ label, error, icon, secureToggle, multiline, testID, ...input }: TextFieldProps) {
  const [hidden, setHidden] = useState(Boolean(secureToggle));
  return (
    <View style={styles.wrap}>
      <View style={[styles.box, error ? styles.boxError : null]}>
        <View style={styles.inputCol}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            accessibilityLabel={label}
            placeholderTextColor={colors.textSubtle}
            secureTextEntry={hidden}
            multiline={multiline}
            testID={testID}
            style={[styles.input, multiline && styles.multiline]}
            {...input}
          />
        </View>
        {secureToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar contraseña' : 'Ocultar contraseña'}
            onPress={() => setHidden((h) => !h)}
            hitSlop={10}
          >
            <Icon name={hidden ? 'eye-off' : 'eye'} color={colors.textMuted} />
          </Pressable>
        ) : icon ? (
          <Icon name={icon} color={colors.textMuted} />
        ) : null}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  boxError: { borderColor: colors.danger },
  inputCol: { flex: 1 },
  label: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  input: { fontSize: 15, color: colors.text, paddingVertical: 2 },
  multiline: { minHeight: 64, textAlignVertical: 'top' },
  error: { color: colors.danger, fontSize: 12 },
});
