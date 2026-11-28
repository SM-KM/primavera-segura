import { backoffDelay, retryWithBackoff } from '@/lib/backoff';
import { assessConfidence } from '@/lib/dataConfidence';
import { base64UrlDecode, base64UrlEncode, decodeJwt, isExpired } from '@/lib/jwt';
import { createPkcePair, s256 } from '@/lib/pkce';
import { emptyDraft, validateEvidence, validateIncidentDraft } from '@/lib/validation';

describe('Data confidence (Stage 1 NFR)', () => {
  it('flags periods with fewer than 10 records', () => {
    expect(assessConfidence(6)).toBe('low');
    expect(assessConfidence(9)).toBe('low');
    expect(assessConfidence(10)).toBe('ok');
    expect(assessConfidence(48)).toBe('ok');
  });
});

describe('Exponential back-off (E1)', () => {
  it('doubles the delay and caps it', () => {
    const opts = { baseDelayMs: 1000, factor: 2, maxDelayMs: 5000 };
    expect([0, 1, 2, 3, 4].map((a) => backoffDelay(a, opts))).toEqual([1000, 2000, 4000, 5000, 5000]);
  });

  it('stops after the configured retries and rethrows', async () => {
    const fn = jest.fn(async () => {
      throw new Error('sin señal');
    });
    await expect(retryWithBackoff(fn, { retries: 2, baseDelayMs: 1, factor: 2, maxDelayMs: 10, sleep: async () => undefined })).rejects.toThrow('sin señal');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('does not retry errors that will never succeed', async () => {
    const fn = jest.fn(async () => {
      throw new Error('403');
    });
    await expect(retryWithBackoff(fn, { retries: 5, baseDelayMs: 1, factor: 2, maxDelayMs: 10, shouldRetry: () => false, sleep: async () => undefined })).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('R5 validation', () => {
  const valid = () => ({
    ...emptyDraft('Ana Torres'),
    type: 'rescate' as const,
    severity: 'alta' as const,
    description: 'Persona lesionada en el sendero',
    zone: 'Las Planillas',
    location: { lat: 20.6, lng: -103.5, accuracy: 12 },
  });

  it('accepts a complete draft', () => {
    expect(validateIncidentDraft(valid())).toEqual({});
  });

  it('reports every missing required field', () => {
    const errs = validateIncidentDraft(emptyDraft(''));
    expect(Object.keys(errs).sort()).toEqual(['description', 'location', 'reporterName', 'severity', 'type', 'zone'].sort());
  });

  it('rejects a negative number of affected people', () => {
    expect(validateIncidentDraft({ ...valid(), affectedPeople: '-1' }).affectedPeople).toBeTruthy();
  });

  it('evidence: max 3 files × 10 MB', () => {
    const f = (n: number, size = 1000) => ({ uri: `file:///${n}`, name: `${n}.jpg`, sizeBytes: size, mimeType: 'image/jpeg' });
    expect(validateEvidence([f(1), f(2), f(3)])).toBeUndefined();
    expect(validateEvidence([f(1), f(2), f(3), f(4)])).toBe('Máximo 3 archivos.');
    expect(validateEvidence([f(1, 10 * 1024 * 1024 + 1)])).toMatch(/supera 10 MB/);
  });
});

describe('JWT & PKCE (A1 · OAuth 2.0 + PKCE)', () => {
  it('base64url round-trips UTF-8', () => {
    const txt = 'Brigada Ñandú · Río Caliente';
    expect(base64UrlDecode(base64UrlEncode(txt))).toBe(txt);
  });

  it('decodes the role claim and detects expiry', () => {
    const payload = base64UrlEncode(JSON.stringify({ sub: 'u1', role: 'coordinator', name: 'Luis', email: 'l@x', iat: 0, exp: 100 }));
    const claims = decodeJwt(`h.${payload}.s`);
    expect(claims.role).toBe('coordinator');
    expect(isExpired(claims, 200_000)).toBe(true);
    expect(isExpired({ exp: 10_000 }, 0)).toBe(false);
  });

  it('S256 challenge matches the verifier', async () => {
    const pair = await createPkcePair();
    expect(pair.method).toBe('S256');
    expect(pair.verifier.length).toBeGreaterThanOrEqual(43);
    expect(await s256(pair.verifier)).toBe(pair.challenge);
    expect(pair.challenge).not.toMatch(/[+/=]/);
  });
});
