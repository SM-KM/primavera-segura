import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { IncidentCard } from '@/components/domain';
import { ActionSheet, Banner, Button, Card, Checkbox, ChipGroup, Icon, LoadingState, PromptSheet, Screen, ScreenHeader, SearchBar, Sheet, Timeline } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useAudit, useIncidents } from '@/hooks/queries';
import { formatDateTime } from '@/lib/format';
import { useServices } from '@/providers/ServicesProvider';
import type { Incident } from '@/types/domain';

type Filter = 'activos' | 'cerrados' | 'archivados' | 'todos';

/**
 * AD2 · Administrar incidentes (06 Administración) — records are archived, never deleted.
 * 1 Editar → R4 · 2 Archive (⋯) with reason → record archived · 3 Consultar bitácora completa → audit log · 4 Tab Usuarios → AD3
 * API GET /incidents?scope=admin · PATCH /incidents/{id} · POST /incidents/{id}/archive · GET /audit?entity=incident
 */
export default function ManageIncidents() {
  const router = useRouter();
  const params = useLocalSearchParams<{ bitacora?: string }>();
  const qc = useQueryClient();
  const { api } = useServices();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('activos');
  const [selected, setSelected] = useState<string[]>([]);
  const [menuFor, setMenuFor] = useState<Incident | null>(null);
  const [archiveIds, setArchiveIds] = useState<string[] | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [auditOpen, setAuditOpen] = useState(params.bitacora === '1');

  // Re-open the log when AD1 links here again (adjust state while rendering, no effect).
  const [prevBitacora, setPrevBitacora] = useState(params.bitacora);
  if (params.bitacora !== prevBitacora) {
    setPrevBitacora(params.bitacora);
    if (params.bitacora === '1') setAuditOpen(true);
  }

  const list = useIncidents({ status: filter, q: search.trim(), scope: 'admin', sort: 'recent' });
  const audit = useAudit('incident');
  const items = list.data?.data.items ?? [];
  const counts = list.data?.data.counts;
  const last = audit.data?.[0];

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const archive = async (reason: string) => {
    if (!archiveIds) return;
    setArchiving(true);
    try {
      for (const id of archiveIds) await api.incidents.archive(id, reason);
      setNotice(`${archiveIds.length === 1 ? 'Registro archivado' : `${archiveIds.length} registros archivados`} · motivo: ${reason}`);
      setSelected([]);
      setArchiveIds(null);
      await Promise.all([qc.invalidateQueries({ queryKey: ['incidents'] }), qc.invalidateQueries({ queryKey: ['audit'] })]);
    } finally {
      setArchiving(false);
    }
  };

  return (
    <Screen header={<ScreenHeader eyebrow="La Primavera · Administración / Administrador" title="Administrar incidentes" subtitle="Corrige, archiva y audita registros" />}>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Buscar por folio, nombre o zona" testID="admin-incident-search" />
      <ChipGroup<Filter>
        accessibilityLabel="Estado"
        value={filter}
        onChange={(f) => {
          setFilter(f);
          setSelected([]);
        }}
        options={[
          { value: 'activos', label: 'Activos', count: counts?.activos },
          { value: 'cerrados', label: 'Cerrados', count: counts?.cerrados },
          { value: 'archivados', label: 'Archivados', count: counts?.archivados },
          { value: 'todos', label: 'Todos' },
        ]}
      />
      {notice ? <Banner tone="success" message={notice} testID="archive-notice" /> : null}

      {selected.length ? (
        <Card tone="primary" testID="bulk-bar">
          <View style={styles.between}>
            <Text style={styles.strong}>{selected.length} seleccionados</Text>
            <Button label="Archivar seleccionados" variant="secondary" compact onPress={() => setArchiveIds(selected)} />
          </View>
        </Card>
      ) : null}

      {list.isLoading ? (
        <LoadingState />
      ) : (
        <View style={styles.list}>
          {items.map((i) => (
            <IncidentCard
              key={i.id}
              incident={i}
              owner={i.archivedReason ? `Archivado: ${i.archivedReason}` : i.assignedBrigadeName}
              left={i.status !== 'archivado' ? <Checkbox label={`Seleccionar ${i.folio}`} checked={selected.includes(i.id)} onChange={() => toggle(i.id)} /> : undefined}
              right={
                <Pressable accessibilityRole="button" accessibilityLabel={`Más opciones ${i.folio}`} onPress={() => setMenuFor(i)} hitSlop={10}>
                  <Icon name="more-horizontal" color={colors.textMuted} />
                </Pressable>
              }
            />
          ))}
        </View>
      )}

      <Card tone="muted" testID="last-audited">
        <Text style={styles.caption}>Último cambio auditado</Text>
        {last ? (
          <Text style={styles.strong}>
            {last.action} · {last.entityId} · {last.actor} · {formatDateTime(last.at)}
          </Text>
        ) : (
          <Text style={styles.caption}>Sin cambios registrados.</Text>
        )}
        <Button label="Consultar bitácora completa" variant="link" onPress={() => setAuditOpen(true)} />
      </Card>

      <ActionSheet
        visible={Boolean(menuFor)}
        title={menuFor ? `${menuFor.folio} · ${menuFor.title}` : ''}
        onClose={() => setMenuFor(null)}
        actions={
          menuFor
            ? [
                { label: 'Editar', icon: 'edit-2', onPress: () => router.push({ pathname: '/incidentes/[id]', params: { id: menuFor.id, editar: '1' } }) },
                ...(menuFor.status !== 'archivado' ? [{ label: 'Archivar', icon: 'archive' as const, danger: true, onPress: () => setArchiveIds([menuFor.id]) }] : []),
              ]
            : []
        }
      />
      <PromptSheet
        visible={Boolean(archiveIds)}
        title="Archivar registro"
        label="Motivo del archivo"
        placeholder="Ej. Duplicado de INC-026-041"
        confirmLabel="Archivar"
        danger
        minLength={5}
        loading={archiving}
        onConfirm={archive}
        onClose={() => setArchiveIds(null)}
      />
      <Sheet visible={auditOpen} title="Bitácora de incidentes" onClose={() => setAuditOpen(false)}>
        {audit.data ? (
          <Timeline testID="audit-log" items={audit.data.map((a) => ({ id: a.id, at: a.at, title: `${a.action} · ${a.entityId}`, detail: a.actor }))} />
        ) : (
          <LoadingState />
        )}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  strong: { fontSize: 13, fontWeight: '700', color: colors.text },
  caption: { fontSize: 12, color: colors.textMuted },
});
