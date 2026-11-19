import { StyleSheet, View } from 'react-native';
import { Tag, type TagTone } from '@/components/ui/Tag';
import { INCIDENT_TYPE_LABELS, SEVERITY_LABELS, STATUS_LABELS } from '@/lib/format';
import type { Incident, IncidentStatus, Severity } from '@/types/domain';

const SEVERITY_TONE: Record<Severity, TagTone> = { alta: 'danger', media: 'warning', baja: 'success' };
const STATUS_TONE: Record<IncidentStatus, TagTone> = {
  pendiente_validacion: 'warning',
  pendiente: 'warning',
  asignado: 'info',
  en_ruta: 'info',
  en_atencion: 'info',
  cerrado: 'neutral',
  archivado: 'neutral',
};

export function SeverityTag({ severity, type }: { severity: Severity; type?: Incident['type'] }) {
  return <Tag tone={SEVERITY_TONE[severity]} label={type ? `${SEVERITY_LABELS[severity]} · ${INCIDENT_TYPE_LABELS[type]}` : SEVERITY_LABELS[severity]} />;
}

export function StatusTag({ status }: { status: IncidentStatus }) {
  return <Tag tone={STATUS_TONE[status]} label={STATUS_LABELS[status]} />;
}

export function IncidentTags({ incident }: { incident: Incident }) {
  return (
    <View style={styles.row}>
      <SeverityTag severity={incident.severity} type={incident.type} />
      <StatusTag status={incident.status} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' } });
