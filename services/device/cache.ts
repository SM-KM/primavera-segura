import { isNetworkError } from '@/services/http/errors';
import { readJson, writeJson, type KeyValueStore } from './storage';

export interface Cached<T> {
  data: T;
  fromCache: boolean;
  cachedAt?: string;
}

/**
 * Offline-first read: field screens (R1–R8) read from the network when there is
 * signal and fall back to the last copy stored on the device.
 */
export function createCache(store: KeyValueStore) {
  const keyOf = (key: string) => `cache:${key}`;
  return {
    async read<T>(key: string, fetcher: () => Promise<T>): Promise<Cached<T>> {
      try {
        const data = await fetcher();
        await writeJson(store, keyOf(key), { data, cachedAt: new Date().toISOString() });
        return { data, fromCache: false };
      } catch (error) {
        if (!isNetworkError(error)) throw error;
        const hit = await readJson<{ data: T; cachedAt: string } | null>(store, keyOf(key), null);
        if (!hit) throw error;
        return { data: hit.data, fromCache: true, cachedAt: hit.cachedAt };
      }
    },
    get<T>(key: string) {
      return readJson<{ data: T; cachedAt: string } | null>(store, keyOf(key), null);
    },
    set(key: string, data: unknown) {
      return writeJson(store, keyOf(key), { data, cachedAt: new Date().toISOString() });
    },
  };
}

export type DeviceCache = ReturnType<typeof createCache>;
