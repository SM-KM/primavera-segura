import { createManualConnectivity } from '@/services/device/sensors';
import { createMemoryStore } from '@/services/device/storage';
import { createFilesService } from '@/services/files/filesService';
import { createHttpClient } from '@/services/http/client';
import { NetworkError } from '@/services/http/errors';
import { createMockServer } from '@/services/mock/server';
import { createAuthService } from '@/services/auth/authService';
import { DEMO_PASSWORD } from '@/services/mock/seed';
import { createLocalQueue } from '@/services/sync/queue';
import { createSyncEngine, SyncFailedError } from '@/services/sync/syncEngine';

async function setup() {
  const server = createMockServer();
  const http = createHttpClient(server.transport);
  const auth = createAuthService(http, createMemoryStore());
  await auth.login('ana.torres@brigadas.demo', DEMO_PASSWORD, false);
  const store = createMemoryStore();
  const queue = createLocalQueue(store);
  const connectivity = createManualConnectivity(true);
  const uploader = { put: jest.fn(async () => undefined) };
  const files = createFilesService(http, uploader);
  const sync = createSyncEngine({ http, queue, files, connectivity, store, backoff: { sleep: async () => undefined } as never });
  const offline = () => {
    connectivity.setOnline(false);
    server.setOnline(false);
  };
  const online = () => {
    connectivity.setOnline(true);
    server.setOnline(true);
  };
  return { server, http, queue, sync, uploader, offline, online, store };
}

describe('SYNC · Sync & Queue engine (offline-first note)', () => {
  it('performOrQueue: online → calls the API directly', async () => {
    const { sync, queue } = await setup();
    const res = await sync.performOrQueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title: 'x' } }, async () => 'sent');
    expect(res).toEqual({ queued: false, result: 'sent' });
    expect(await queue.count()).toBe(0);
  });

  it('performOrQueue: offline → writes to the local queue', async () => {
    const { sync, queue, offline } = await setup();
    offline();
    const online = jest.fn();
    const res = await sync.performOrQueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title: 'x' } }, online);
    expect(res.queued).toBe(true);
    expect(online).not.toHaveBeenCalled();
    expect(await queue.count()).toBe(1);
  });

  it('performOrQueue: signal drops mid-request → queued, nothing lost', async () => {
    const { sync, queue } = await setup();
    const res = await sync.performOrQueue({ kind: 'incident.status', payload: { incidentId: 'inc-041', status: 'cerrado' } }, async () => {
      throw new NetworkError();
    });
    expect(res.queued).toBe(true);
    expect(await queue.count()).toBe(1);
  });

  it('syncNow sends the whole queue in one POST /sync/batch and empties it', async () => {
    const { sync, queue, server } = await setup();
    await queue.enqueue({ kind: 'incident.status', payload: { incidentId: 'inc-041', status: 'en_atencion' } });
    await queue.enqueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title: 'Llegamos' } });
    const r = await sync.syncNow();
    expect(r).toEqual({ sent: 2, failed: 0 });
    expect(await queue.count()).toBe(0);
    expect(server.requestLog.filter((x) => x.path === '/sync/batch')).toHaveLength(1);
    expect((await sync.meta()).lastSyncAt).not.toBeNull();
  });

  it('uploads evidence captured offline before sending queued incidents (FILES POST /uploads)', async () => {
    const { sync, queue, server, uploader } = await setup();
    await queue.enqueue({
      kind: 'incident.create',
      payload: {
        clientId: 'c1', type: 'humo', severity: 'media', title: 'Humo', description: 'Humo blanco visible', zone: 'El Colli', sector: '',
        location: { lat: 20.61, lng: -103.51 }, affectedPeople: 0, reporterName: 'Ana', evidence: [],
        evidenceFiles: [{ uri: 'file:///a.jpg', name: 'a.jpg', sizeBytes: 1000, mimeType: 'image/jpeg' }],
      },
    });
    await sync.syncNow();
    expect(uploader.put).toHaveBeenCalledTimes(1);
    const created = server.db.incidents.find((i) => i.title === 'Humo')!;
    expect(created.evidence[0]).toMatch(/^evidence\//);
    expect(created.folio).toBe('INC-026-050');
  });

  it('keeps items the server rejected and counts the attempt', async () => {
    const { sync, queue } = await setup();
    await queue.enqueue({ kind: 'incident.status', payload: { incidentId: 'no-existe', status: 'cerrado' } });
    const r = await sync.syncNow();
    expect(r.failed).toBe(1);
    const [item] = await queue.list();
    expect(item.attempts).toBe(1);
  });

  it('offline sync fails with SyncFailedError (CON-02) and the queue stays intact (E1)', async () => {
    const { sync, queue, offline } = await setup();
    await queue.enqueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title: 'x' } });
    offline();
    await expect(sync.syncNow()).rejects.toBeInstanceOf(SyncFailedError);
    expect(await queue.count()).toBe(1);
    expect((await sync.meta()).lastError).toBe('offline');
  });

  it('retry with exponential back-off succeeds once the signal returns', async () => {
    const { queue, server } = await setup();
    await queue.enqueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title: 'x' } });
    let failures = 2;
    const original = server.transport;
    // First two batch calls lose the signal, the third succeeds.
    const http = createHttpClient(async (req) => {
      if (req.path === '/sync/batch' && failures-- > 0) throw new NetworkError();
      return original(req);
    });
    const auth = createAuthService(http, createMemoryStore());
    await auth.login('ana.torres@brigadas.demo', DEMO_PASSWORD, false);
    const sleeps: number[] = [];
    const engine = createSyncEngine({
      http, queue, files: createFilesService(http, { put: async () => undefined }), connectivity: createManualConnectivity(true), store: createMemoryStore(),
    });
    await engine.syncWithBackoff({ sleep: async (ms) => void sleeps.push(ms), baseDelayMs: 1000, factor: 2 });
    expect(sleeps).toEqual([1000, 2000]);
    expect(await queue.count()).toBe(0);
  });

  it('concurrent enqueues never overwrite each other', async () => {
    const { queue } = await setup();
    await Promise.all(Array.from({ length: 20 }, (_, i) => queue.enqueue({ kind: 'incident.event', payload: { incidentId: 'inc-041', title: `e${i}` } })));
    expect(await queue.count()).toBe(20);
  });
});
