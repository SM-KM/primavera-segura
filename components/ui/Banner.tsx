import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';
import { Icon, type IconName } from './Icon';

type Tone = 'info' | 'warning' | 'danger' | 'success';

const tones: Record<Tone, { bg: string; fg: string; icon: IconName }> = {
  info: { bg: colors.primarySoft, fg: colors.primary, icon: 'info' },
  warning: { bg: colors.warningSoft, fg: colors.warning, icon: 'alert-triangle' },
  danger: { bg: colors.dangerSoft, fg: colors.danger, icon: 'alert-octagon' },
  success: { bg: colors.successSoft, fg: colors.success, icon: 'check-circle' },
};

export function Banner({ tone = 'info', title, message, icon, action, testID }: { tone?: Tone; title?: string; message: string; icon?: IconName; action?: ReactNode; testID?: string }) {
  const t = tones[tone];
  return (
    <View style={[styles.box, { backgroundColor: t.bg }]} accessibilityRole={tone === 'danger' || tone === 'warning' ? 'alert' : 'text'} testID={testID}>
      <Icon name={icon ?? t.icon} size={16} color={t.fg} />
      <View style={styles.texts}>
        {title ? <Text style={[styles.title, { color: t.fg }]}>{title}</Text> : null}
        <Text style={[styles.message, { color: t.fg }]}>{message}</Text>
        {action}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, alignItems: 'flex-start' },
  texts: { flex: 1, gap: 2 },
  title: { fontSize: 13, fontWeight: '700' },
  message: { fontSize: 12, lineHeight: 17 },
});
