import { config } from '@/constants/config';
import type { HttpClient } from '@/services/http/client';
import type { EvidenceFile } from '@/lib/validation';
import type { MapPackage } from '@/types/domain';
import { readJson, writeJson, type KeyValueStore } from '@/services/device/storage';

export interface Uploader {
  /** PUT the local file to the pre-signed URL. */
  put(url: string, file: EvidenceFile): Promise<void>;
}

/** Default uploader: streams the local file to object storage. */
export const fetchUploader: Uploader = {
  async put(url, file) {
    const blob = await (await fetch(file.uri)).blob();
    const res = await fetch(url, { method: 'PUT', body: blob, headers: { 'Content-Type': file.mimeType } });
    if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  },
};

/** FILES · S3 / Firebase (map tiles, PDFs, photos). */
export function createFilesService(http: HttpClient, uploader: Uploader) {
  return {
    tileUrlTemplate: () => (config.apiUrl ? `${config.apiUrl}/tiles/{z}/{x}/{y}` : null),
    /** POST /uploads → pre-signed URL, then PUT the file. Returns the object key. */
    async uploadEvidence(file: EvidenceFile): Promise<string> {
      const { url, key } = await http.post<{ url: string; key: string }>('/uploads', {
        name: file.name,
        size: file.sizeBytes,
        mimeType: file.mimeType,
      });
      await uploader.put(url, file);
      return key;
    },
    signedUrl: (id: string) => http.get<{ url: string }>(`/files/${id}/signed-url`),
    packages: () => http.get<MapPackage[]>('/tiles/packages'),
    packageManifest: (id: string) => http.get<{ id: string; tiles: number; sizeMb: number }>(`/tiles/packages/${id}`),
  };
}

const PACKS_KEY = 'maps.downloaded';

/** Offline map packs kept on the device (R8 · Gestionar mapas). */
export function createOfflineMaps(files: FilesService, store: KeyValueStore) {
  const readIds = async () => readJson<string[]>(store, PACKS_KEY, []);
  return {
    async list(): Promise<MapPackage[]> {
      const ids = await readIds();
      const remote = await files.packages();
      return remote.map((p) => ({ ...p, downloaded: ids.includes(p.id) }));
    },
    async download(id: string) {
      await files.packageManifest(id);
      const ids = await readIds();
      if (!ids.includes(id)) await writeJson(store, PACKS_KEY, [...ids, id]);
    },
    async remove(id: string) {
      const ids = await readIds();
      await writeJson(store, PACKS_KEY, ids.filter((x) => x !== id));
    },
    downloadedIds: readIds,
  };
}

export type OfflineMaps = ReturnType<typeof createOfflineMaps>;

export type FilesService = ReturnType<typeof createFilesService>;
