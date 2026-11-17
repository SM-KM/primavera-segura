import { readJson, writeJson, type KeyValueStore } from '@/services/device/storage';
import type { EvidenceFile } from '@/lib/validation';
import type { NewIncidentPayload } from '@/services/api/api';
import type { GeoPoint, IncidentStatus } from '@/types/domain';

export type QueueItem =
  | { id: string; kind: 'incident.create'; createdAt: string; attempts: number; payload: NewIncidentPayload & { evidenceFiles: EvidenceFile[] } }
  | { id: string; kind: 'incident.status'; createdAt: string; attempts: number; payload: { incidentId: string; status: IncidentStatus } }
  | { id: string; kind: 'incident.event'; createdAt: string; attempts: number; payload: { incidentId: string; title: string; detail?: string } }
  | { id: string; kind: 'position'; createdAt: string; attempts: number; payload: GeoPoint };

export type NewQueueItem = { [K in QueueItem['kind']]: { kind: K; payload: Extract<QueueItem, { kind: K }>['payload'] } }[QueueItem['kind']];

const QUEUE_KEY = 'sync.queue';

let seq = 0;
export const localId = (prefix = 'q') => `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** DEVICE · local queue (SQLite / AsyncStorage). Nothing is lost when sync fails. */
export function createLocalQueue(store: KeyValueStore) {
  const listeners = new Set<(count: number) => void>();
  let chain: Promise<unknown> = Promise.resolve();
  // Serialise writes so concurrent enqueues never overwrite each other.
  const exclusive = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = chain.then(fn, fn);
    chain = next.catch(() => undefined);
    return next;
  };
  const read = () => readJson<QueueItem[]>(store, QUEUE_KEY, []);
  const write = async (items: QueueItem[]) => {
    await writeJson(store, QUEUE_KEY, items);
    listeners.forEach((l) => l(items.length));
  };

  return {
    list: read,
    count: async () => (await read()).length,
    enqueue: (item: NewQueueItem) =>
      exclusive(async () => {
        const full = { ...item, id: localId(), createdAt: new Date().toISOString(), attempts: 0 } as QueueItem;
        await write([...(await read()), full]);
        return full;
      }),
    remove: (ids: string[]) => exclusive(async () => write((await read()).filter((i) => !ids.includes(i.id)))),
    markAttempt: (ids: string[]) =>
      exclusive(async () => write((await read()).map((i) => (ids.includes(i.id) ? { ...i, attempts: i.attempts + 1 } : i)))),
    clear: () => exclusive(() => write([])),
    subscribe(listener: (count: number) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type LocalQueue = ReturnType<typeof createLocalQueue>;
