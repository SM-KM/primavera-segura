import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/constants/theme';
import { initials } from '@/lib/format';

export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: size > 40 ? radius.md : radius.sm }]} accessibilityLabel={name}>
      <Text style={[styles.text, { fontSize: size * 0.36 }]}>{initials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  text: { color: '#FFFFFF', fontWeight: '700' },
});
