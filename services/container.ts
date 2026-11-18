import { config } from '@/constants/config';
import { createApi } from '@/services/api/api';
import { createAuthService } from '@/services/auth/authService';
import { createCache } from '@/services/device/cache';
import {
  combineConnectivity,
  createManualConnectivity,
  createNetInfoConnectivity,
  expoLinker,
  expoLocation,
  expoMedia,
  type Connectivity,
  type Linker,
  type LocationService,
  type MediaService,
} from '@/services/device/sensors';
import { asyncStorageStore, secureStore, type KeyValueStore } from '@/services/device/storage';
import { createDraftStore } from '@/services/device/drafts';
import { createFilesService, createOfflineMaps, fetchUploader, type Uploader } from '@/services/files/filesService';
import { createGeoService } from '@/services/geo/geoService';
import { createHttpClient } from '@/services/http/client';
import { createFetchTransport, type Transport } from '@/services/http/transport';
import { createMockServer, type MockServer } from '@/services/mock/server';
import { createLocalQueue } from '@/services/sync/queue';
import { createSyncEngine } from '@/services/sync/syncEngine';

export interface ContainerDeps {
  transport?: Transport;
  mockServer?: MockServer;
  storage?: KeyValueStore;
  secure?: KeyValueStore;
  connectivity?: Connectivity;
  location?: LocationService;
  media?: MediaService;
  linker?: Linker;
  uploader?: Uploader;
}

/** Wires the six back-end sources (AUTH · API · GEO · FILES · SYNC · DEVICE). */
export function createServices(deps: ContainerDeps = {}) {
  const mockServer = deps.mockServer ?? (deps.transport ? undefined : config.demoMode ? createMockServer({ latencyMs: config.mockLatencyMs }) : undefined);
  const transport = deps.transport ?? mockServer?.transport ?? createFetchTransport(config.apiUrl);
  const storage = deps.storage ?? asyncStorageStore;

  // Demo builds expose a "Simular sin señal" switch on top of the real network state.
  const simulated = createManualConnectivity(true);
  const baseConnectivity = deps.connectivity ?? createNetInfoConnectivity();
  const connectivity = combineConnectivity(baseConnectivity, simulated);
  const setSimulatedOffline = (offline: boolean) => {
    mockServer?.setOnline(!offline);
    simulated.setOnline(!offline);
  };

  const http = createHttpClient(transport);
  const auth = createAuthService(http, deps.secure ?? secureStore);
  const api = createApi(http);
  const geo = createGeoService(http);
  const files = createFilesService(http, deps.uploader ?? (mockServer ? { put: async () => undefined } : fetchUploader));
  const offlineMaps = createOfflineMaps(files, storage);
  const queue = createLocalQueue(storage);
  const sync = createSyncEngine({ http, queue, files, connectivity, store: storage });
  const cache = createCache(storage);
  const drafts = createDraftStore(storage);

  return {
    http,
    auth,
    api,
    geo,
    files,
    offlineMaps,
    sync,
    cache,
    drafts,
    storage,
    connectivity,
    setSimulatedOffline,
    device: {
      location: deps.location ?? expoLocation,
      media: deps.media ?? expoMedia,
      linker: deps.linker ?? expoLinker,
    },
    mockServer,
    demoMode: Boolean(mockServer),
  };
}

export type Services = ReturnType<typeof createServices>;

let instance: Services | null = null;

export function getServices(): Services {
  return (instance ??= createServices());
}

/** Tests inject a fresh container (mock server, in-memory storage, fake sensors). */
export function setServices(s: Services | null) {
  instance = s;
}
