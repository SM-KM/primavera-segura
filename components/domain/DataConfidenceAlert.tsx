import { Banner } from '@/components/ui/Banner';
import { assessConfidence } from '@/lib/dataConfidence';
import { config } from '@/constants/config';

/** C1 / C2 · alert when the selected period has too few records for a reliable comparison. */
export function DataConfidenceAlert({ sampleSize }: { sampleSize: number }) {
  if (assessConfidence(sampleSize) === 'ok') return null;
  return (
    <Banner
      tone="warning"
      testID="data-confidence-alert"
      title="Datos insuficientes"
      message={`El periodo tiene ${sampleSize} registros (mínimo ${config.minRecordsForConfidence}). Las tendencias pueden no ser confiables; amplía el periodo.`}
    />
  );
}
