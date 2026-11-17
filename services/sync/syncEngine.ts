import { config } from '@/constants/config';
import { retryWithBackoff, type BackoffOptions } from '@/lib/backoff';
import type { HttpClient } from '@/services/http/client';
import { isNetworkError, NetworkError } from '@/services/http/errors';
import { readJson, writeJson, type KeyValueStore } from '@/services/device/storage';
import type { Connectivity } from '@/services/device/sensors';
import type { FilesService } from '@/services/files/filesService';
import type { LocalQueue, NewQueueItem, QueueItem } from './queue';

export class SyncFailedError extends Error {
  code = 'CON-02';
  constructor(public pending: number, cause?: unknown) {
    super('No pudimos sincronizar. Tus cambios siguen guardados en el dispositivo.');
    this.name = 'SyncFailedError';
    (this as { cause?: unknown }).cause = cause;
  }
}

export interface SyncMeta {
  lastSyncAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
}

interface BatchResult {
  results: { id: string; ok: boolean; folio?: string; error?: string }[];
}

const META_KEY = 'sync.meta';

/**
 * SYNC · Sync & Queue engine. Field writes go to the local queue when there is
 * no signal; `syncNow` sends the queue in one POST /sync/batch. Failures keep
 * the queue intact (E1) and can be retried with exponential back-off.
 */
export function createSyncEngine(deps: {
  http: HttpClient;
  queue: LocalQueue;
  files: FilesService;
  connectivity: Connectivity;
  store: KeyValueStore;
  backoff?: Partial<BackoffOptions>;
}) {
  const { http, queue, files, connectivity, store } = deps;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  queue.subscribe(notify);

  const readMeta = () => readJson<SyncMeta>(store, META_KEY, { lastSyncAt: null, lastAttemptAt: null, lastError: null });
  const writeMeta = async (patch: Partial<SyncMeta>) => {
    await writeJson(store, META_KEY, { ...(await readMeta()), ...patch });
    notify();
  };

  async function prepare(item: QueueItem) {
    if (item.kind !== 'incident.create') return item;
    // Upload evidence that was captured offline before sending the record.
    const { evidenceFiles, ...rest } = item.payload;
    const keys = [...rest.evidence];
    for (const f of evidenceFiles) keys.push(await files.uploadEvidence(f));
    return { ...item, payload: { ...rest, evidence: keys } };
  }

  async function syncOnce(): Promise<{ sent: number; failed: number }> {
    const items = await queue.list();
    await writeMeta({ lastAttemptAt: new Date().toISOString() });
    if (!connectivity.isOnline()) {
      await writeMeta({ lastError: 'offline' });
      throw new SyncFailedError(items.length, new NetworkError());
    }
    if (items.length === 0) {
      await writeMeta({ lastSyncAt: new Date().toISOString(), lastError: null });
      return { sent: 0, failed: 0 };
    }
    try {
      const prepared = await Promise.all(items.map(prepare));
      const res = await http.post<BatchResult>('/sync/batch', { items: prepared });
      const okIds = res.results.filter((r) => r.ok).map((r) => r.id);
      const failedIds = res.results.filter((r) => !r.ok).map((r) => r.id);
      await queue.remove(okIds);
      if (failedIds.length) await queue.markAttempt(failedIds);
      await writeMeta({ lastSyncAt: new Date().toISOString(), lastError: null });
      return { sent: okIds.length, failed: failedIds.length };
    } catch (e) {
      await queue.markAttempt(items.map((i) => i.id));
      await writeMeta({ lastError: e instanceof Error ? e.message : 'error' });
      if (isNetworkError(e)) throw new SyncFailedError(items.length, e);
      throw e;
    }
  }

  const engine = {
    queue,
    meta: readMeta,
    pendingCount: () => queue.count(),
    isOnline: () => connectivity.isOnline(),
    subscribe(listener: () => void) {
      listeners.add(listener);
      const unsubNet = connectivity.subscribe(() => listener());
      return () => {
        listeners.delete(listener);
        unsubNet();
      };
    },

    /** R8 · Comprobar conexión y sincronizar. */
    syncNow: syncOnce,

    /** E1 · Reintentar sincronización (exponential back-off). */
    syncWithBackoff(opts?: Partial<BackoffOptions>) {
      return retryWithBackoff(() => syncOnce(), {
        ...config.sync,
        ...deps.backoff,
        ...opts,
        shouldRetry: (e) => e instanceof SyncFailedError && connectivity.isOnline(),
      });
    },

    /**
     * Online → call the API directly. Offline (or the call fails for lack of
     * signal) → enqueue so nothing is lost.
     */
    async performOrQueue<T>(item: NewQueueItem, online: () => Promise<T>): Promise<{ queued: true; item: QueueItem } | { queued: false; result: T }> {
      if (connectivity.isOnline()) {
        try {
          return { queued: false, result: await online() };
        } catch (e) {
          if (!isNetworkError(e)) throw e;
        }
      }
      const queued = await queue.enqueue(item);
      return { queued: true, item: queued };
    },

    remoteStatus: () => http.get<{ pending: number; lastSyncAt: string | null }>('/sync/status'),
  };
  return engine;
}

export type SyncEngine = ReturnType<typeof createSyncEngine>;
