import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { Icon, type IconName } from './Icon';
import { Screen } from './Screen';
import { ScreenHeader } from './ScreenHeader';

/**
 * Shared layout for the "07 Estados" screens: R6 success seal, E1 recoverable
 * error (CON-02), E2 access denied (SEG-403).
 */
export function StatusScreen({
  eyebrow,
  headerTitle,
  icon,
  tone,
  code,
  title,
  message,
  children,
  actions,
  onBack,
  testID,
}: {
  eyebrow: string;
  headerTitle: string;
  icon: IconName;
  tone: 'success' | 'warning' | 'danger';
  code?: string;
  title: string;
  message: string;
  children?: ReactNode;
  actions: ReactNode;
  onBack?: () => void;
  testID?: string;
}) {
  const fg = tone === 'success' ? colors.primary : tone === 'warning' ? colors.warning : colors.danger;
  const bg = tone === 'success' ? colors.primarySoft : tone === 'warning' ? colors.warningSoft : colors.dangerSoft;
  return (
    <Screen testID={testID} edges={['top', 'bottom']} header={<ScreenHeader eyebrow={eyebrow} title={headerTitle} onBack={onBack} right={<View />} />}>
      <View style={styles.hero}>
        <View style={[styles.seal, { backgroundColor: bg }]}>
          <Icon name={icon} size={36} color={fg} />
        </View>
        {code ? (
          <Text style={[styles.code, { color: fg }]} accessibilityLabel={`Código ${code}`}>
            {code}
          </Text>
        ) : null}
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.message}>{message}</Text>
      </View>
      {children}
      <View style={styles.actions}>{actions}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xl },
  seal: { width: 84, height: 84, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  code: { fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  title: { ...typography.h2, textAlign: 'center' },
  message: { ...typography.caption, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  actions: { gap: spacing.sm },
});
