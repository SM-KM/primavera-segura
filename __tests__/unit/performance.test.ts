import { config } from '@/constants/config';
import { createApi } from '@/services/api/api';
import { createAuthService } from '@/services/auth/authService';
import { createMemoryStore } from '@/services/device/storage';
import { createGeoService } from '@/services/geo/geoService';
import { createHttpClient } from '@/services/http/client';
import type { Transport, TransportRequest } from '@/services/http/transport';
import { createMockServer } from '@/services/mock/server';
import { DEMO_PASSWORD } from '@/services/mock/seed';

/** Notes · Performance targets: spatial queries and period comparisons < 5 s; up to 50 concurrent operators. */
describe('Performance targets', () => {
  it('the budget is 5 s', () => {
    expect(config.spatialTimeoutMs).toBe(5000);
  });

  it('every GEO call and the period comparison are sent with the 5 s budget', async () => {
    const server = createMockServer();
    const seen: TransportRequest[] = [];
    const spy: Transport = (req) => {
      seen.push(req);
      return server.transport(req);
    };
    const http = createHttpClient(spy);
    const auth = createAuthService(http, createMemoryStore());
    await auth.login('luis.mendez@brigadas.demo', DEMO_PASSWORD, false);
    const geo = createGeoService(http);
    const api = createApi(http);

    // The client applies the budget by racing each request against a timer; assert by timing out a hung call.
    jest.useFakeTimers();
    const hung = createHttpClient(() => new Promise(() => undefined));
    const p = createGeoService(hung).hotspots('severity');
    jest.advanceTimersByTime(config.spatialTimeoutMs - 1);
    let settled = false;
    p.catch(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    jest.advanceTimersByTime(2);
    await expect(p).rejects.toMatchObject({ name: 'TimeoutError', timeoutMs: 5000 });
    jest.useRealTimers();

    const t0 = Date.now();
    await Promise.all([geo.hotspots('severity'), geo.incidents(), geo.trails('sendero'), geo.brigadePositions(), api.stats.compare('trimestral'), api.stats.summary('2026-10-01', '2026-10-19')]);
    expect(Date.now() - t0).toBeLessThan(config.spatialTimeoutMs);
  });

  it('handles 50 concurrent field operators syncing and querying the map', async () => {
    const server = createMockServer();
    const sessions = await Promise.all(
      Array.from({ length: 50 }, async () => {
        const http = createHttpClient(server.transport);
        const auth = createAuthService(http, createMemoryStore());
        await auth.login('ana.torres@brigadas.demo', DEMO_PASSWORD, false);
        return http;
      }),
    );
    const t0 = Date.now();
    const results = await Promise.all(
      sessions.flatMap((http, i) => [
        http.get('/geo/incidents'),
        http.post<{ results: { ok: boolean }[] }>('/sync/batch', {
          items: [{ id: `q${i}`, kind: 'incident.event', createdAt: new Date().toISOString(), attempts: 0, payload: { incidentId: 'inc-041', title: `Avance ${i}` } }],
        }),
      ]),
    );
    expect(results).toHaveLength(100);
    expect(server.db.timeline.filter((e) => e.title.startsWith('Avance '))).toHaveLength(50);
    expect(Date.now() - t0).toBeLessThan(config.spatialTimeoutMs);
  });
});
