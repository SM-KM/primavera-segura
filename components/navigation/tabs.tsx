import type { ColorValue } from 'react-native';
import { Icon, type IconName } from '@/components/ui/Icon';
import { colors } from '@/constants/theme';

export function tabIcon(name: IconName) {
  function TabIcon({ color }: { color: ColorValue }) {
    return <Icon name={name} size={20} color={typeof color === 'string' ? color : colors.textMuted} />;
  }
  return TabIcon;
}

/** Shared tab-bar look for the three role areas. */
export const tabScreenOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.textMuted,
  tabBarLabelStyle: { fontSize: 11, fontWeight: '600' as const },
  tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
};
