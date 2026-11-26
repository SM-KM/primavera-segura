import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { ReportFileRow } from '@/components/domain';
import { Banner, Button, Card, ChipGroup, LoadingState, Screen, ScreenHeader, SectionHeader, SelectField } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { config } from '@/constants/config';
import { PERIODS, type PeriodKey } from '@/constants/periods';
import { qk, useReports } from '@/hooks/queries';
import { useServices } from '@/providers/ServicesProvider';
import type { ReportFile } from '@/types/domain';

const REPORT_TYPES = [
  { value: 'Resumen operativo', label: 'Resumen operativo' },
  { value: 'Incidentes por zona', label: 'Incidentes por zona' },
  { value: 'Desempeño de brigadas', label: 'Desempeño de brigadas' },
];
const COVERAGE = [
  { value: 'todo', label: 'Todo el bosque' },
  { value: 'Las Planillas', label: 'Las Planillas' },
  { value: 'Río Caliente', label: 'Río Caliente' },
  { value: 'El Colli', label: 'El Colli' },
];

const wait = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

/**
 * C5 · Reportes (04 Informes)
 * 1 Generar reporte PDF → async job → file ready · 2 CSV · Datos / GeoJSON → export download
 * 3 Download recent file → opens file · 4 Tab Resumen → C1
 * API POST /reports (async job) · FILES signed URL · GEO GET /export.geojson
 */
export default function Reports() {
  const qc = useQueryClient();
  const { api, files, geo, device } = useServices();
  const reports = useReports();
  const [type, setType] = useState(REPORT_TYPES[0].value);
  const [period, setPeriod] = useState<PeriodKey>('mes');
  const [coverage, setCoverage] = useState('todo');
  const [job, setJob] = useState<'idle' | 'running' | 'ready' | 'failed'>('idle');
  const [exporting, setExporting] = useState<'csv' | 'geojson' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const p = PERIODS[period];

  const download = async (file: ReportFile) => {
    const { url } = await files.signedUrl(file.id);
    await device.linker.openUrl(url);
  };

  const generatePdf = async () => {
    setJob('running');
    setMessage(null);
    try {
      let r = await api.reports.create(type, p.from, p.to, coverage);
      await qc.invalidateQueries({ queryKey: qk.reports });
      for (let i = 0; i < 20 && r.status === 'processing'; i++) {
        await wait(config.reportPollMs);
        r = await api.reports.get(r.id);
      }
      await qc.invalidateQueries({ queryKey: qk.reports });
      if (r.status === 'ready') {
        setJob('ready');
        setMessage(`"${r.name}" está listo para descargar.`);
      } else setJob('failed');
    } catch {
      setJob('failed');
    }
  };

  const exportCsv = async () => {
    setExporting('csv');
    try {
      const r = await api.reports.exportCsv(p.from, p.to);
      await qc.invalidateQueries({ queryKey: qk.reports });
      await download(r);
    } finally {
      setExporting(null);
    }
  };

  const exportGeoJson = async () => {
    setExporting('geojson');
    try {
      const { url } = await geo.exportGeoJsonUrl(p.from, p.to);
      await device.linker.openUrl(url);
    } finally {
      setExporting(null);
    }
  };

  return (
    <Screen header={<ScreenHeader eyebrow="La Primavera · Informes / Coordinador" title="Reportes" subtitle="Genera reportes y exporta datos filtrados" />}>
      <Card>
        <SelectField label="Tipo de reporte" value={type} options={REPORT_TYPES} onChange={setType} />
        <View style={styles.group}>
          <Text style={styles.caption}>Periodo</Text>
          <ChipGroup<PeriodKey>
            accessibilityLabel="Periodo del reporte"
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'mes', label: PERIODS.mes.label },
              { value: 'semana', label: 'Semana' },
              { value: 'hoy', label: 'Hoy' },
            ]}
          />
        </View>
        <SelectField label="Cobertura" value={coverage} options={COVERAGE} onChange={setCoverage} />
        <Button label="Generar reporte PDF" icon="file-text" loading={job === 'running'} onPress={generatePdf} testID="generate-pdf" />
        {job === 'running' ? <Text style={styles.caption}>Generando en segundo plano…</Text> : null}
      </Card>
      {message ? <Banner tone="success" message={message} testID="report-ready" /> : null}
      {job === 'failed' ? <Banner tone="danger" message="No pudimos generar el reporte. Inténtalo de nuevo." /> : null}

      <SectionHeader title="Otros formatos" />
      <View style={styles.row}>
        <Button label="CSV · Datos" icon="grid" variant="secondary" style={styles.flex} loading={exporting === 'csv'} onPress={exportCsv} />
        <Button label="GeoJSON" icon="map" variant="secondary" style={styles.flex} loading={exporting === 'geojson'} onPress={exportGeoJson} />
      </View>

      <SectionHeader title="Archivos recientes" />
      {reports.isLoading ? (
        <LoadingState />
      ) : (
        <Card style={styles.list} testID="recent-files">
          {(reports.data ?? []).map((f) => (
            <ReportFileRow key={f.id} file={f} onDownload={download} />
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  caption: { fontSize: 12, color: colors.textMuted },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  list: { gap: 0, paddingVertical: spacing.xs },
});
