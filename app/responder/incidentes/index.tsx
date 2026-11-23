import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { IncidentCard, OfflineBanner } from '@/components/domain';
import { Button, ChipGroup, EmptyState, ErrorState, LoadingState, Screen, ScreenHeader, SearchBar } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useIncidents } from '@/hooks/queries';
import type { IncidentQuery } from '@/services/api/api';

type Filter = NonNullable<IncidentQuery['status']>;
type Sort = NonNullable<IncidentQuery['sort']>;

/**
 * R3 · Lista de incidentes (02 Operación)
 * 1 Tap card → R4 · 2 Registrar incidente → R5 · 3 Search / filters → list re-queried · 4 Tab Mapa → R2
 * API GET /incidents?status=&q=&sort=priority&page= · GEO zone names · DEVICE cached list for offline reading
 */
export default function IncidentList() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string }>();
  const [search, setSearch] = useState(params.q ?? '');
  const [q, setQ] = useState(params.q ?? '');
  const [status, setStatus] = useState<Filter>('activos');
  const [sort, setSort] = useState<Sort>('priority');

  // R2 / R6 can link here with a pre-filled search.
  const [prevParamQ, setPrevParamQ] = useState(params.q);
  if (params.q !== prevParamQ) {
    setPrevParamQ(params.q);
    if (params.q !== undefined) {
      setSearch(params.q);
      setQ(params.q);
    }
  }

  // Debounced re-query while typing.
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const list = useIncidents({ status, q, sort, page: 1 });
  const counts = list.data?.data.counts;
  const items = list.data?.data.items ?? [];

  return (
    <Screen
      refreshing={list.isFetching}
      onRefresh={() => void list.refetch()}
      header={<ScreenHeader eyebrow="La Primavera · Operación / Rescatista" title="Incidentes" subtitle="Prioriza y abre un caso rápidamente" />}
      footer={<Button label="Registrar incidente" icon="plus" onPress={() => router.push('/responder/incidentes/nuevo')} />}
    >
      <OfflineBanner />
      <SearchBar value={search} onChangeText={setSearch} onSubmit={() => setQ(search.trim())} placeholder="Buscar por nombre, folio o zona" testID="incident-search" />
      <ChipGroup<Filter>
        accessibilityLabel="Filtrar incidentes"
        value={status}
        onChange={setStatus}
        options={[
          { value: 'activos', label: 'Activos', count: counts?.activos },
          { value: 'misiones', label: 'Misiones', count: counts?.misiones },
          { value: 'cerrados', label: 'Cerrados', count: counts?.cerrados },
        ]}
      />
      <View style={styles.sortRow}>
        <Text style={styles.sortLabel}>Ordenar por</Text>
        <ChipGroup<Sort>
          accessibilityLabel="Ordenar"
          value={sort}
          onChange={setSort}
          options={[
            { value: 'priority', label: 'Prioridad' },
            { value: 'recent', label: 'Más recientes' },
          ]}
        />
      </View>
      {list.data?.fromCache ? <Text style={styles.cache}>Sin conexión · lista guardada en el dispositivo.</Text> : null}

      {list.isLoading ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState message="Revisa tu conexión e inténtalo de nuevo." onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon="search" title="Sin resultados" message="Prueba con otro folio, nombre o zona." />
      ) : (
        <View style={styles.list} testID="incident-list">
          {items.map((i) => (
            <IncidentCard key={i.id} incident={i} owner={i.assignedBrigadeName ?? 'Sin asignar'} onPress={() => router.push(`/incidentes/${i.id}`)} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sortLabel: { fontSize: 12, color: colors.textMuted },
  cache: { fontSize: 12, color: colors.warning },
  list: { gap: spacing.md },
});
