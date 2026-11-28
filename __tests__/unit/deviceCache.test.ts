import { createCache } from '@/services/device/cache';
import { createDraftStore } from '@/services/device/drafts';
import { createMemoryStore } from '@/services/device/storage';
import { ApiError, NetworkError } from '@/services/http/errors';
import { emptyDraft } from '@/lib/validation';

describe('DEVICE · local cache (field screens read from the cache when offline)', () => {
  it('stores successful reads and serves them when there is no signal', async () => {
    const cache = createCache(createMemoryStore());
    await cache.read('incidents', async () => ['a', 'b']);
    const offline = await cache.read('incidents', async () => {
      throw new NetworkError();
    });
    expect(offline).toMatchObject({ data: ['a', 'b'], fromCache: true });
    expect(offline.cachedAt).toBeTruthy();
  });

  it('without a cached copy the network error surfaces', async () => {
    const cache = createCache(createMemoryStore());
    await expect(cache.read('x', async () => Promise.reject(new NetworkError()))).rejects.toBeInstanceOf(NetworkError);
  });

  it('server errors (e.g. 403) are never hidden behind the cache', async () => {
    const cache = createCache(createMemoryStore());
    await cache.read('x', async () => 1);
    await expect(cache.read('x', async () => Promise.reject(new ApiError(403, 'SEG-403', 'no')))).rejects.toBeInstanceOf(ApiError);
  });
});

describe('DEVICE · incident drafts (R5 · Guardar borrador)', () => {
  it('saves, patches (location from R2) and clears', async () => {
    const drafts = createDraftStore(createMemoryStore());
    const listener = jest.fn();
    drafts.subscribe(listener);
    await drafts.save({ ...emptyDraft('Ana'), description: 'Humo' });
    await drafts.patch({ location: { lat: 1, lng: 2 } });
    expect(await drafts.load()).toMatchObject({ description: 'Humo', location: { lat: 1, lng: 2 } });
    expect(listener).toHaveBeenCalledTimes(2);
    await drafts.clear();
    expect(await drafts.load()).toBeNull();
  });
});
