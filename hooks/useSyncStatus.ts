import { useCallback, useEffect, useState } from 'react';
import { useServices } from '@/providers/ServicesProvider';
import type { SyncMeta } from '@/services/sync/syncEngine';

export interface SyncStatus extends SyncMeta {
  pending: number;
  online: boolean;
  ready: boolean;
}

/** DEVICE pending-queue count + SYNC meta, live. Used by R1 banner, R8, E1. */
export function useSyncStatus(): SyncStatus & { refresh(): Promise<void> } {
  const { sync } = useServices();
  const [state, setState] = useState<SyncStatus>({
    pending: 0,
    online: sync.isOnline(),
    lastSyncAt: null,
    lastAttemptAt: null,
    lastError: null,
    ready: false,
  });

  const refresh = useCallback(async () => {
    const [pending, meta] = await Promise.all([sync.pendingCount(), sync.meta()]);
    setState({ pending, online: sync.isOnline(), ...meta, ready: true });
  }, [sync]);

  useEffect(() => {
    void refresh();
    return sync.subscribe(() => void refresh());
  }, [sync, refresh]);

  return { ...state, refresh };
}

export function useOnline(): boolean {
  const { connectivity } = useServices();
  const [online, setOnline] = useState(connectivity.isOnline());
  useEffect(() => connectivity.subscribe(setOnline), [connectivity]);
  return online;
}
