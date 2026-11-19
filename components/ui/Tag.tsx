import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/constants/theme';

export type TagTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary' | 'admin';

const tones: Record<TagTone, { fg: string; bg: string }> = {
  success: { fg: colors.success, bg: colors.successSoft },
  warning: { fg: colors.warning, bg: colors.warningSoft },
  danger: { fg: colors.danger, bg: colors.dangerSoft },
  info: { fg: colors.info, bg: colors.infoSoft },
  neutral: { fg: colors.textMuted, bg: colors.surfaceMuted },
  primary: { fg: colors.primary, bg: colors.primarySoft },
  admin: { fg: colors.admin, bg: '#EEEAF8' },
};

export function Tag({ label, tone = 'neutral', testID }: { label: string; tone?: TagTone; testID?: string }) {
  const t = tones[tone];
  return (
    <View style={[styles.tag, { backgroundColor: t.bg }]} testID={testID}>
      <Text style={[styles.text, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  text: { fontSize: 11, fontWeight: '700' },
});
