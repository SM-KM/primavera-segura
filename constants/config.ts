/**
 * Runtime configuration.
 * EXPO_PUBLIC_API_URL → real back-end. When it is empty the app runs against the
 * in-memory demo back-end ("Entorno de demostración").
 */
export const config = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
  get demoMode() {
    return !this.apiUrl;
  },
  oauthClientId: process.env.EXPO_PUBLIC_OAUTH_CLIENT_ID ?? 'laprimavera-mobile',
  /** Stage 1 NFR: spatial queries and period comparisons < 5 s. */
  spatialTimeoutMs: 5000,
  defaultTimeoutMs: 15000,
  /** Data confidence: fewer records than this ⇒ C1/C2 show an alert. */
  minRecordsForConfidence: 10,
  evidence: { maxFiles: 3, maxBytes: 10 * 1024 * 1024 },
  sync: { retries: 3, baseDelayMs: 1000, factor: 2, maxDelayMs: 30000 },
  brigadePollingMs: process.env.NODE_ENV === 'test' ? 0 : 15000,
  storageQuotaMb: 500,
  helpUrl: 'https://ayuda.laprimavera.demo/sincronizacion',
  reportPollMs: process.env.NODE_ENV === 'test' ? 0 : 1500,
  mockLatencyMs: process.env.NODE_ENV === 'test' ? 0 : 250,
};
