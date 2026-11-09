export type PeriodKey = 'mes' | 'semana' | 'hoy';

/** Operational periods (demo calendar: cut-off 19 oct 2026, 09:41). */
export const PERIODS: Record<PeriodKey, { label: string; from: string; to: string }> = {
  mes: { label: '1–19 oct 2026', from: '2026-10-01T00:00:00-06:00', to: '2026-10-19T23:59:59-06:00' },
  semana: { label: '13–19 oct', from: '2026-10-13T00:00:00-06:00', to: '2026-10-19T23:59:59-06:00' },
  hoy: { label: 'Hoy', from: '2026-10-19T00:00:00-06:00', to: '2026-10-19T23:59:59-06:00' },
};
