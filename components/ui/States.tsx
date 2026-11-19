import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/constants/theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

export function LoadingState({ label = 'Cargando…' }: { label?: string }) {
  return (
    <View style={styles.center} accessibilityLabel={label} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.primary} />
      <Text style={styles.caption}>{label}</Text>
    </View>
  );
}

export function EmptyState({ icon = 'inbox', title, message }: { icon?: IconName; title: string; message?: string }) {
  return (
    <View style={styles.center}>
      <Icon name={icon} size={28} color={colors.textSubtle} />
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.caption}>{message}</Text> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.center} accessibilityRole="alert">
      <Icon name="alert-circle" size={28} color={colors.danger} />
      <Text style={styles.title}>No pudimos cargar la información</Text>
      <Text style={styles.caption}>{message}</Text>
      {onRetry ? <Button label="Reintentar" variant="secondary" compact onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  title: { fontSize: 15, fontWeight: '700', color: colors.text, textAlign: 'center' },
  caption: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
});
