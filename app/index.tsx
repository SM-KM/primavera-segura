import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { LoadingState } from '@/components/ui/States';
import { colors } from '@/constants/theme';
import { roleHome } from '@/lib/rbac';
import { useAuth } from '@/providers/AuthProvider';

/** Entry: restores a remembered session, then routes each user to the home of their role. */
export default function Index() {
  const { session, booting } = useAuth();
  if (booting) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background }}>
        <LoadingState label="Verificando sesión…" />
      </View>
    );
  }
  return <Redirect href={session ? roleHome(session.role) : '/login'} />;
}
