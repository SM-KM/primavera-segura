import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';
import { Icon } from './Icon';

/** "Datos demostrativos · Sin uso operativo" strip shown across the mockups. */
export function DemoNotice({ text = 'Datos demostrativos · Sin uso operativo' }: { text?: string }) {
  return (
    <View style={styles.box}>
      <Icon name="info" size={14} color={colors.primary} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: spacing.md },
  text: { fontSize: 12, color: colors.primary },
});
