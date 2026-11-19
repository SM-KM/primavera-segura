import { Pressable } from 'react-native';
import { Icon } from '@/components/ui/Icon';
import { colors } from '@/constants/theme';
import { useAuth } from '@/providers/AuthProvider';

/** Header action for roles without a profile screen (coordinator, admin). */
export function LogoutButton() {
  const { logout } = useAuth();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Cerrar sesión" onPress={() => void logout()} hitSlop={10}>
      <Icon name="log-out" size={20} color={colors.textMuted} />
    </Pressable>
  );
}
