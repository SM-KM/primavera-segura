import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, DemoNotice, Icon, KpiCard, ListRow, LoadingState, Screen, ScreenHeader, SectionHeader, Tag, Timeline } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useAdminStats, useAudit, useHealth } from '@/hooks/queries';
import { formatDateTime } from '@/lib/format';
import { useSession } from '@/providers/AuthProvider';
import { LogoutButton } from '@/components/navigation/LogoutButton';

/**
 * AD1 · Inicio del administrador (08 Perfiles)
 * 1 Administrar incidentes → AD2 · 2 Usuarios → AD3 · 3 Roles y permisos → AD4 · 4 Ver resumen de coordinación → C1
 * API GET /health · GET /stats/admin · GET /audit?limit=3
 */
export default function AdminHome() {
  const router = useRouter();
  const session = useSession();
  const health = useHealth();
  const stats = useAdminStats();
  const audit = useAudit(undefined, 3);
  const s = stats.data;
  const firstName = session.claims.name.split(' ')[0];
  const healthy = health.data?.status === 'ok';

  return (
    <Screen header={<ScreenHeader eyebrow="La Primavera · Inicio / Administrador" title={`Hola, ${firstName}`} subtitle="Administradora · Estado general del sistema" right={<LogoutButton />} />}>
      <Card tone={healthy ? 'primary' : 'warning'} testID="service-health">
        <View style={styles.row}>
          <Icon name="server" color={healthy ? colors.primary : colors.warning} />
          <View style={styles.flex}>
            <Text style={styles.strong}>{health.isLoading ? 'Verificando servicios…' : healthy ? 'Servicios disponibles' : 'Servicio degradado'}</Text>
            {health.data ? <Text style={styles.caption}>Última revisión: {formatDateTime(health.data.checkedAt)}</Text> : null}
          </View>
        </View>
        <View style={styles.tags}>
          {health.data?.services.map((svc) => (
            <Tag key={svc.name} label={svc.name} tone={svc.status === 'ok' ? 'success' : 'warning'} />
          ))}
        </View>
        <Text style={styles.caption}>La conectividad de cada dispositivo puede variar.</Text>
      </Card>
      <DemoNotice />

      {s ? (
        <View style={styles.grid}>
          <KpiCard testID="kpi-users" label="Usuarios activos" value={`${s.activeUsers} / ${s.totalUsers}`} caption={`${s.suspendedUsers} cuentas suspendidas`} />
          <KpiCard testID="kpi-incidents" label="Incidentes activos" value={s.activeIncidents} caption={`${s.reportedInPeriod} reportados · 1–19 oct`} />
        </View>
      ) : (
        <LoadingState />
      )}

      <SectionHeader title="Gestión del sistema" />
      <Card style={styles.list}>
        <ListRow icon="clipboard" title="Administrar incidentes" subtitle="Estados, correcciones y archivo" value={s ? `${s.activeIncidents} activos` : undefined} onPress={() => router.navigate('/admin/incidentes')} />
        <ListRow icon="users" title="Usuarios" subtitle="Altas, suspensiones y cuentas" value={s ? `${s.totalUsers} cuentas` : undefined} onPress={() => router.navigate('/admin/usuarios')} />
        <ListRow icon="shield" title="Roles y permisos" subtitle="Rescatista, coordinador y administrador" value={s ? `${s.roles} roles` : undefined} onPress={() => router.navigate('/admin/roles')} />
        <ListRow icon="clock" title="Bitácora de actividad" subtitle="Trazabilidad de cambios y accesos" onPress={() => router.navigate({ pathname: '/admin/incidentes', params: { bitacora: '1' } })} />
      </Card>

      <SectionHeader title="Actividad reciente" actionLabel="Ver bitácora" onAction={() => router.navigate({ pathname: '/admin/incidentes', params: { bitacora: '1' } })} />
      <Card>
        {audit.data ? (
          <Timeline testID="recent-activity" items={audit.data.map((a) => ({ id: a.id, at: a.at, title: a.action, detail: `${a.actor} · ${a.entityId}` }))} />
        ) : (
          <LoadingState />
        )}
      </Card>

      <Button label="Ver resumen de coordinación" icon="bar-chart-2" variant="secondary" onPress={() => router.push('/coordinador')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  flex: { flex: 1 },
  strong: { fontSize: 15, fontWeight: '700', color: colors.text },
  caption: { fontSize: 12, color: colors.textMuted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  grid: { flexDirection: 'row', gap: spacing.md },
  list: { gap: 0, paddingVertical: spacing.xs },
});
