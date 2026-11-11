import { config } from '@/constants/config';

export type Confidence = 'ok' | 'low';

/** C1/C2: alert when the selected period has too few records (Stage 1 NFR). */
export function assessConfidence(sampleSize: number, min = config.minRecordsForConfidence): Confidence {
  return sampleSize < min ? 'low' : 'ok';
}
