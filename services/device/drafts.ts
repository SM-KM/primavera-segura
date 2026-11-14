import { emptyDraft, type IncidentDraft } from '@/lib/validation';
import { readJson, writeJson, type KeyValueStore } from './storage';

const KEY = 'draft.incident';

/** R5 · Guardar borrador → saved on device. Also receives the location picked in R2. */
export function createDraftStore(store: KeyValueStore) {
  const listeners = new Set<(d: IncidentDraft | null) => void>();
  const emit = (d: IncidentDraft | null) => listeners.forEach((l) => l(d));
  return {
    load: () => readJson<IncidentDraft | null>(store, KEY, null),
    async save(d: IncidentDraft) {
      await writeJson(store, KEY, d);
      emit(d);
    },
    async patch(p: Partial<IncidentDraft>) {
      const current = (await readJson<IncidentDraft | null>(store, KEY, null)) ?? emptyDraft();
      const next = { ...current, ...p };
      await writeJson(store, KEY, next);
      emit(next);
      return next;
    },
    async clear() {
      await store.removeItem(KEY);
      emit(null);
    },
    subscribe(l: (d: IncidentDraft | null) => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

export type DraftStore = ReturnType<typeof createDraftStore>;
