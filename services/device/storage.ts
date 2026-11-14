import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Minimal async key/value contract used for cache, queue, drafts and tokens. */
export interface KeyValueStore {
	getItem(key: string): Promise<string | null>;
	setItem(key: string, value: string): Promise<void>;
	removeItem(key: string): Promise<void>;
	/** Total bytes used by the store (R8 · local storage usage). */
	usageBytes?(): Promise<number>;
}

export function createMemoryStore(initial: Record<string, string> = {}): KeyValueStore & { dump(): Record<string, string> } {
	const data = new Map(Object.entries(initial));
	return {
		getItem: async (k) => data.get(k) ?? null,
		setItem: async (k, v) => {
			data.set(k, v);
		},
		removeItem: async (k) => {
			data.delete(k);
		},
		usageBytes: async () => [...data.values()].reduce((n, v) => n + v.length, 0),
		dump: () => Object.fromEntries(data),
	};
}

/** Local cache / queue persisted on device. */
export const asyncStorageStore: KeyValueStore = {
	getItem: (k) => AsyncStorage.getItem(k),
	setItem: (k, v) => AsyncStorage.setItem(k, v),
	removeItem: (k) => AsyncStorage.removeItem(k),
	usageBytes: async () => {
		const keys = await AsyncStorage.getAllKeys();
		const pairs = await AsyncStorage.multiGet(keys);
		return pairs.reduce((n, [, v]) => n + (v?.length ?? 0), 0);
	},
};

/**
 * Refresh token lives in the OS keychain / keystore (A1 · DEVICE).
 * Browsers have no keychain (expo-secure-store has no web implementation), so the
 * web build falls back to browser storage — acceptable for the demo, not for production web.
 */
export const secureStore: KeyValueStore =
	Platform.OS === 'web'
		? {
			getItem: (k) => AsyncStorage.getItem(`secure:${k}`),
			setItem: (k, v) => AsyncStorage.setItem(`secure:${k}`, v),
			removeItem: (k) => AsyncStorage.removeItem(`secure:${k}`),
		}
		: {
			getItem: (k) => SecureStore.getItemAsync(k),
			setItem: (k, v) => SecureStore.setItemAsync(k, v),
			removeItem: (k) => SecureStore.deleteItemAsync(k),
		};

export async function readJson<T>(store: KeyValueStore, key: string, fallback: T): Promise<T> {
	const raw = await store.getItem(key);
	if (!raw) return fallback;
	try {
		return JSON.parse(raw) as T;
	} catch {
		return fallback;
	}
}

export async function writeJson(store: KeyValueStore, key: string, value: unknown): Promise<void> {
	await store.setItem(key, JSON.stringify(value));
}
