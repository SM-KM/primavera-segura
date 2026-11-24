import { useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Avatar, Button, Card, ListRow, LoadingState, Screen, ScreenHeader, SectionHeader, Tag, ToggleRow } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useMe, useUpdatePreferences } from '@/hooks/queries';
import { useSyncStatus } from '@/hooks/useSyncStatus';
import { formatTime } from '@/lib/format';
import { ROLE_LABELS } from '@/lib/rbac';
import { useAuth } from '@/providers/AuthProvider';
import { useServices } from '@/providers/ServicesProvider';
import { isForbidden } from '@/services/http/errors';
import type { UserPreferences } from '@/types/domain';

/**
 * R7 · Mi perfil (05 Cuenta)
 * 1 Sincronización y mapas → R8 · 2 Admin-only function → E2 · 3 Cerrar sesión → A1 · 4 Toggle preferences → saved instantly
 * API GET /me · PATCH /me/preferences · AUTH POST /auth/logout · DEVICE accessibility / high contrast
 */
export default function MyProfile() {
  const router = useRouter();
  const { logout } = useAuth();
  const { api } = useServices();
  const me = useMe();
  const update = useUpdatePreferences();
  const sync = useSyncStatus();
  const [prefOverrides, setPrefOverrides] = useState<Partial<UserPreferences>>({});
  const [loggingOut, setLoggingOut] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);

  const toggle = (key: keyof UserPreferences) => (value: boolean) => {
    setPrefOverrides((p) => ({ ...p, [key]: value })); // saved instantly (optimistic)
    update.mutate({ [key]: value });
  };

  /** Role-restricted function: the API answers 403 and the app shows E2 (handled globally). */
  const openAdminTools = async () => {
    setCheckingAdmin(true);
    try {
      await api.stats.admin();
      router.push('/admin');
    } catch (e) {
      if (!isForbidden(e)) throw e;
    } finally {
      setCheckingAdmin(false);
    }
  };

  const user = me.data?.data;
  if (!user) return <LoadingState />;
  const prefs: UserPreferences = { ...user.preferences, ...prefOverrides };

  return (
    <Screen header={<ScreenHeader eyebrow="La Primavera · Cuenta / Rescatista" title="Mi perfil" subtitle="Cuenta y preferencias del dispositivo" />}>
      <Card>
        <View style={styles.identity}>
          <Avatar name={user.name} size={56} />
          <View style={styles.flex}>
            <Text style={styles.name}>{user.name}</Text>
            <Text style={styles.meta}>{user.email}</Text>
            <View style={styles.tags}>
              <Tag label={ROLE_LABELS[user.role]} tone="primary" />
              {user.brigadeName ? <Tag label={user.brigadeName} tone="info" /> : null}
            </View>
          </View>
        </View>
        <Text style={styles.meta}>
          ID de personal: {user.staffId}
          {user.shift ? ` · ${user.shift}` : ''}
        </Text>
      </Card>

      <SectionHeader title="Preferencias operativas" />
      <Card>
        <ToggleRow title="Notificaciones de misión" subtitle="Asignaciones y cambios de estado" value={prefs.missionNotifications} onValueChange={toggle('missionNotifications')} />
        <ToggleRow title="Compartir ubicación en misión" subtitle="Solo durante tu turno activo" value={prefs.shareLocation} onValueChange={toggle('shareLocation')} />
        <ToggleRow title="Descargar con datos móviles" subtitle="Mapas solo por Wi-Fi al desactivar" value={prefs.mobileData} onValueChange={toggle('mobileData')} />
      </Card>
      {update.isError ? <Text style={styles.error}>No pudimos guardar la preferencia. Se reintentará con señal.</Text> : null}

      <SectionHeader title="Cuenta y aplicación" />
      <Card style={styles.list}>
        <ListRow
          icon="refresh-cw"
          title="Sincronización y mapas"
          subtitle={`${sync.pending} ${sync.pending === 1 ? 'cambio pendiente' : 'cambios pendientes'}${sync.lastSyncAt ? ` · Última: ${formatTime(sync.lastSyncAt)}` : ''}`}
          onPress={() => router.push('/responder/perfil/sincronizacion')}
        />
        <ToggleRow title="Accesibilidad · Alto contraste" subtitle="Texto estándar · Contraste alto" value={prefs.highContrast} onValueChange={toggle('highContrast')} />
        <ListRow icon="globe" title="Idioma" value={prefs.language === 'es' ? 'Español' : 'English'} />
        <ListRow icon="lock" title="Seguridad de la cuenta" subtitle="Contraseña y sesiones" />
        <ListRow icon="settings" title="Funciones de administración" subtitle={checkingAdmin ? 'Verificando permisos…' : 'Usuarios, roles y bitácora'} onPress={openAdminTools} />
      </Card>

      <Button
        label="Cerrar sesión"
        icon="log-out"
        variant="secondary"
        loading={loggingOut}
        onPress={async () => {
          setLoggingOut(true);
          await logout(); // guards redirect to A1
        }}
      />
      <Text style={styles.footer}>Respuesta y Monitoreo · Versión 1.0 · Entorno académico de demostración</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  flex: { flex: 1 },
  name: { fontSize: 18, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  tags: { flexDirection: 'row', gap: 6, marginTop: 4 },
  list: { paddingVertical: spacing.xs, gap: 0 },
  error: { color: colors.danger, fontSize: 12 },
  footer: { textAlign: 'center', fontSize: 11, color: colors.textSubtle },
});
