import { StyleSheet, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';
import { Icon } from './Icon';

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  onSubmit,
  testID,
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  onSubmit?: () => void;
  testID?: string;
}) {
  return (
    <View style={styles.box}>
      <Icon name="search" size={16} color={colors.textMuted} />
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        style={styles.input}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  input: { flex: 1, fontSize: 14, color: colors.text },
});
