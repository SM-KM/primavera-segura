import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import NetInfo from '@react-native-community/netinfo';
import type { GeoPoint } from '@/types/domain';
import type { EvidenceFile } from '@/lib/validation';

export interface LocationService {
  getCurrentPosition(): Promise<GeoPoint>;
}

export interface MediaService {
  takePhoto(): Promise<EvidenceFile | null>;
  pickFromLibrary(): Promise<EvidenceFile | null>;
}

export interface Connectivity {
  isOnline(): boolean;
  subscribe(listener: (online: boolean) => void): () => void;
}

export interface Linker {
  openUrl(url: string): Promise<void>;
}

export class PermissionDeniedError extends Error {
  constructor(what: string) {
    super(`Permiso de ${what} denegado`);
    this.name = 'PermissionDeniedError';
  }
}

/** GPS sensor (R1, R2, R5). */
export const expoLocation: LocationService = {
  async getCurrentPosition() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') throw new PermissionDeniedError('ubicación');
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy ?? undefined };
  },
};

function toEvidence(result: ImagePicker.ImagePickerResult): EvidenceFile | null {
  if (result.canceled || !result.assets?.length) return null;
  const a = result.assets[0];
  return {
    uri: a.uri,
    name: a.fileName ?? a.uri.split('/').pop() ?? 'evidencia.jpg',
    sizeBytes: a.fileSize ?? 0,
    mimeType: a.mimeType ?? 'image/jpeg',
  };
}

/** Camera / library (R5 evidence). */
export const expoMedia: MediaService = {
  async takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new PermissionDeniedError('cámara');
    return toEvidence(await ImagePicker.launchCameraAsync({ quality: 0.7 }));
  },
  async pickFromLibrary() {
    return toEvidence(await ImagePicker.launchImageLibraryAsync({ quality: 0.7 }));
  },
};

export function createNetInfoConnectivity(): Connectivity {
  let online = true;
  NetInfo.addEventListener((s) => {
    online = Boolean(s.isConnected && s.isInternetReachable !== false);
  });
  return {
    isOnline: () => online,
    subscribe: (listener) =>
      NetInfo.addEventListener((s) => {
        online = Boolean(s.isConnected && s.isInternetReachable !== false);
        listener(online);
      }),
  };
}

/** Controllable connectivity: demo "Simular sin señal" and tests. */
export function createManualConnectivity(initial = true): Connectivity & { setOnline(v: boolean): void } {
  let online = initial;
  const listeners = new Set<(o: boolean) => void>();
  return {
    isOnline: () => online,
    subscribe: (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    setOnline: (v) => {
      online = v;
      listeners.forEach((l) => l(v));
    },
  };
}

/** Combines the real network state with the demo "simulate no signal" switch. */
export function combineConnectivity(a: Connectivity, b: Connectivity): Connectivity {
  return {
    isOnline: () => a.isOnline() && b.isOnline(),
    subscribe: (l) => {
      const u1 = a.subscribe(() => l(a.isOnline() && b.isOnline()));
      const u2 = b.subscribe(() => l(a.isOnline() && b.isOnline()));
      return () => {
        u1();
        u2();
      };
    },
  };
}

export const expoLinker: Linker = {
  async openUrl(url) {
    await Linking.openURL(url);
  },
};
