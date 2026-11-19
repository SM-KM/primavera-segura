import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { Icon } from './Icon';

export interface ScreenHeaderProps {
  /** Breadcrumb, e.g. "LA PRIMAVERA · INICIO / RESCATISTA". */
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
}

export function ScreenHeader({ eyebrow, title, subtitle, onBack, right }: ScreenHeaderProps) {
  return (
    <View style={styles.wrap}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
      <View style={styles.row}>
        {onBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack} hitSlop={12} style={styles.back}>
            <Icon name="arrow-left" size={22} />
          </Pressable>
        ) : null}
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {right ?? <Icon name="bell" size={20} color={colors.textMuted} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, paddingBottom: spacing.sm },
  eyebrow: typography.eyebrow,
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  back: { paddingRight: 2 },
  titles: { flex: 1 },
  title: typography.title,
  subtitle: { ...typography.caption, marginTop: 2 },
});
