import { config } from '@/constants/config';
import type { GeoPoint, IncidentType, Severity } from '@/types/domain';

export interface EvidenceFile {
  uri: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
}

export interface IncidentDraft {
  type: IncidentType | null;
  severity: Severity | null;
  title: string;
  description: string;
  zone: string;
  sector: string;
  location: GeoPoint | null;
  evidence: EvidenceFile[];
  affectedPeople: string;
  reporterName: string;
}

export const emptyDraft = (reporterName = ''): IncidentDraft => ({
  type: null,
  severity: null,
  title: '',
  description: '',
  zone: '',
  sector: '',
  location: null,
  evidence: [],
  affectedPeople: '0',
  reporterName,
});

export type DraftErrors = Partial<Record<keyof IncidentDraft, string>>;

/** R5 · action 2: missing required fields → inline validation errors. */
export function validateIncidentDraft(d: IncidentDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!d.type) errors.type = 'Selecciona el tipo de incidente.';
  if (!d.severity) errors.severity = 'Selecciona la severidad.';
  if (d.description.trim().length < 10) errors.description = 'Describe el incidente (mínimo 10 caracteres).';
  if (!d.zone) errors.zone = 'Selecciona la zona o sector.';
  if (!d.location) errors.location = 'Captura la ubicación GPS o ajústala en el mapa.';
  const affected = Number(d.affectedPeople);
  if (!Number.isInteger(affected) || affected < 0) errors.affectedPeople = 'Indica un número válido de personas.';
  if (!d.reporterName.trim()) errors.reporterName = 'Indica quién reporta.';
  const evidenceError = validateEvidence(d.evidence);
  if (evidenceError) errors.evidence = evidenceError;
  return errors;
}

/** Evidence limit: max 3 files × 10 MB. */
export function validateEvidence(files: EvidenceFile[]): string | undefined {
  if (files.length > config.evidence.maxFiles) return `Máximo ${config.evidence.maxFiles} archivos.`;
  const tooBig = files.find((f) => f.sizeBytes > config.evidence.maxBytes);
  if (tooBig) return `"${tooBig.name}" supera 10 MB.`;
  return undefined;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
