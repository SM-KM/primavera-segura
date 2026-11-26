import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { PermissionMatrix } from '@/components/domain';
import { Banner, Button, Card, LoadingState, Screen, ScreenHeader, SectionHeader } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { usePermissions, useRoles } from '@/hooks/queries';

/**
 * AD4 · Roles y permisos (06 Administración) — the 3 roles and the least-privilege matrix.
 * 1 Gestionar asignación de roles → AD3 · 2 Back → AD1
 * AUTH GET /roles · GET /permissions · PUT /users/{id}/role
 */
export default function RolesAndPermissions() {
  const router = useRouter();
  const roles = useRoles();
  const permissions = usePermissions();

  return (
    <Screen
      header={
        <ScreenHeader
          eyebrow="La Primavera · Administración / Administrador"
          title="Roles y permisos"
          subtitle="Mínimo privilegio por rol"
          onBack={() => router.navigate('/admin')}
          right={<View />}
        />
      }
    >
      {roles.isLoading ? (
        <LoadingState />
      ) : (
        <View style={styles.roles}>
          {(roles.data ?? []).map((r) => (
            <Card key={r.role} style={styles.role} testID={`role-${r.role}`}>
              <Text style={styles.count}>{r.count}</Text>
              <Text style={styles.strong}>{r.label}</Text>
              <Text style={styles.caption}>{r.description}</Text>
            </Card>
          ))}
        </View>
      )}

      <SectionHeader title="Matriz de permisos" />
      <Card>{permissions.data ? <PermissionMatrix permissions={permissions.data} /> : <LoadingState />}</Card>
      <Banner tone="info" icon="lock" message="Configuración auditada: cada cambio de rol queda registrado en la bitácora." />
      <Button label="Gestionar asignación de roles" icon="users" onPress={() => router.navigate('/admin/usuarios')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  roles: { flexDirection: 'row', gap: spacing.sm },
  role: { flex: 1, gap: 2, padding: spacing.md },
  count: { fontSize: 24, fontWeight: '800', color: colors.primary },
  strong: { fontSize: 13, fontWeight: '700', color: colors.text },
  caption: { fontSize: 11, color: colors.textMuted },
});
