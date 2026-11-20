import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useForbiddenRedirect } from '@/hooks/useHttpRedirects';
import { canOpenArea } from '@/lib/rbac';
import { AppProviders } from '@/providers/AppProviders';
import { useAuth } from '@/providers/AuthProvider';
import { getServices } from '@/services/container';

export const unstable_settings = { anchor: 'index' };

function RootNavigator() {
  const { session } = useAuth();
  const role = session?.role;
  useForbiddenRedirect();

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />

        {/* A1 · Entry, all roles */}
        <Stack.Protected guard={!session}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>

        {/* Field Responder · R1–R8 */}
        <Stack.Protected guard={canOpenArea(role, 'responder')}>
          <Stack.Screen name="responder" />
        </Stack.Protected>

        {/* Coordinator · C1–C5 (also reachable by admins from AD1) */}
        <Stack.Protected guard={canOpenArea(role, 'coordinador')}>
          <Stack.Screen name="coordinador" />
        </Stack.Protected>

        {/* Administrator · AD1–AD4 */}
        <Stack.Protected guard={canOpenArea(role, 'admin')}>
          <Stack.Screen name="admin" />
        </Stack.Protected>

        {/* Shared, any signed-in role: R4 detail and the 07 Estados screens */}
        <Stack.Protected guard={Boolean(session)}>
          <Stack.Screen name="incidentes/[id]" />
          <Stack.Screen name="error-sincronizacion" options={{ presentation: 'modal' }} />
          <Stack.Screen name="acceso-denegado" options={{ presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AppProviders services={getServices()}>
      <RootNavigator />
    </AppProviders>
  );
}
