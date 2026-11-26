import { useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { PairedBarChart } from '@/components/charts/PairedBarChart';
import { DataConfidenceAlert } from '@/components/domain';
import { Banner, Card, ChipGroup, ErrorState, LoadingState, Screen, ScreenHeader, SectionHeader } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useStatsCompare } from '@/hooks/queries';
import type { ComparePeriod } from '@/types/domain';

/**
 * C2 · Comparación histórica (03 Coordinación)
 * 1 Change period → charts recalculated (< 5 s) · 2 Insufficient data → data-confidence alert · 3 Back → C1
 * API GET /stats/compare?current=&reference= · GEO spatio-temporal aggregation queries
 */
export default function HistoricalComparison() {
  const router = useRouter();
  const [period, setPeriod] = useState<ComparePeriod>('mensual');
  const compare = useStatsCompare(period);
  const c = compare.data;

  return (
    <Screen
      header={
        <ScreenHeader
          eyebrow="La Primavera · Coordinación / Coordinador"
          title="Comparación histórica"
          subtitle="Periodos equivalentes para detectar tendencias"
          onBack={() => (router.canGoBack() ? router.back() : router.navigate('/coordinador'))}
          right={<View />}
        />
      }
    >
      <ChipGroup<ComparePeriod>
        accessibilityLabel="Periodo de comparación"
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'mensual', label: 'Mensual' },
          { value: 'trimestral', label: 'Trimestral' },
          { value: 'personalizado', label: 'Personalizado' },
        ]}
      />

      {compare.isLoading ? (
        <LoadingState label="Recalculando…" />
      ) : compare.isError || !c ? (
        <ErrorState message="La comparación superó el límite de 5 s. Intenta con un periodo más corto." onRetry={() => void compare.refetch()} />
      ) : (
        <>
          <DataConfidenceAlert sampleSize={c.sampleSize} />
          <View style={styles.periods}>
            <Card style={styles.flex}>
              <Text style={styles.caption}>Periodo actual</Text>
              <Text style={styles.strong} testID="current-label">
                {c.current.label}
              </Text>
            </Card>
            <Card style={styles.flex}>
              <Text style={styles.caption}>Periodo de referencia</Text>
              <Text style={styles.strong}>{c.reference.label}</Text>
            </Card>
          </View>

          <SectionHeader title="Volumen de incidentes" />
          <Card>
            <PairedBarChart testID="paired-chart" current={c.current.intervals} reference={c.reference.intervals} currentLabel={c.current.label} referenceLabel={c.reference.label} />
          </Card>

          <SectionHeader title="Indicadores" />
          <Card testID="indicator-table">
            <View style={[styles.tr, styles.th]}>
              <Text style={[styles.td, styles.thText, styles.first]}>Indicador</Text>
              <Text style={[styles.td, styles.thText]}>Actual</Text>
              <Text style={[styles.td, styles.thText]}>Ref.</Text>
              <Text style={[styles.td, styles.thText]}>Cambio</Text>
            </View>
            {c.indicators.map((r) => (
              <View key={r.label} style={styles.tr}>
                <Text style={[styles.td, styles.first]}>{r.label}</Text>
                <Text style={styles.td}>{r.current}</Text>
                <Text style={styles.td}>{r.reference}</Text>
                <Text style={[styles.td, styles.delta]}>{r.delta}</Text>
              </View>
            ))}
          </Card>
          <Banner tone="info" icon="trending-up" title="Hallazgo" message={c.insight} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  periods: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  caption: { fontSize: 11, color: colors.textMuted },
  strong: { fontSize: 15, fontWeight: '700', color: colors.text },
  tr: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  th: { borderBottomColor: colors.textSubtle },
  thText: { fontWeight: '800', color: colors.textMuted, fontSize: 11 },
  td: { flex: 1, fontSize: 12, color: colors.text },
  first: { flex: 1.6 },
  delta: { fontWeight: '700', color: colors.primary },
});
