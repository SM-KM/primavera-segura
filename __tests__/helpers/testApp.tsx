import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { createServices, setServices } from '@/services/container';
import { createManualConnectivity } from '@/services/device/sensors';
import { createMemoryStore } from '@/services/device/storage';
import { createMockServer } from '@/services/mock/server';
import { DEMO_PASSWORD } from '@/services/mock/seed';
import type { Role } from '@/types/domain';

export const ACCOUNTS: Record<Role | 'responderCharlie' | 'locked', string> = {
  responder: 'ana.torres@brigadas.demo',
  responderCharlie: 'elisa.navarro@brigadas.demo',
  coordinator: 'luis.mendez@brigadas.demo',
  admin: 'elena.rosas@brigadas.demo',
  locked: 'bloqueada@brigadas.demo',
};

export const GPS_FIX = { lat: 20.6189, lng: -103.5281, accuracy: 12 };

/** Fresh back-end, device storage and sensors for every test. */
export function createTestEnv() {
  const server = createMockServer();
  const storage = createMemoryStore();
  const secure = createMemoryStore();
  const connectivity = createManualConnectivity(true);
  const location = { getCurrentPosition: jest.fn(async () => GPS_FIX) };
  const media = {
    takePhoto: jest.fn(async () => ({ uri: 'file:///foto.jpg', name: 'foto.jpg', sizeBytes: 2_000_000, mimeType: 'image/jpeg' })),
    pickFromLibrary: jest.fn(async () => ({ uri: 'file:///galeria.jpg', name: 'galeria.jpg', sizeBytes: 1_000_000, mimeType: 'image/jpeg' })),
  };
  const linker = { openUrl: jest.fn(async () => undefined) };
  const services = createServices({ mockServer: server, storage, secure, connectivity, location, media, linker });
  setServices(services);
  return {
    services,
    server,
    storage,
    secure,
    location,
    media,
    linker,
    goOffline: () => services.setSimulatedOffline(true),
    goOnline: () => services.setSimulatedOffline(false),
  };
}

export type TestEnv = ReturnType<typeof createTestEnv>;

export async function renderApp(initialUrl = '/') {
  await renderRouter('./app', { initialUrl });
  return screen;
}

/** Simulates opening a deep link (e.g. a push notification) inside the running app. */
export async function deepLink(url: string) {
  await act(() => router.navigate(url as never));
}

/**
 * Relaunch the app (same device storage). Unmounting the router leaves global
 * navigation state behind, so only use this as the LAST step of a test file.
 */
export async function relaunchApp(url = '/') {
  screen.unmount();
  await renderApp(url);
}

export async function fillLogin(email: string, password = DEMO_PASSWORD) {
  await screen.findByTestId('login-email');
  await fireEvent.changeText(screen.getByTestId('login-email'), email);
  await fireEvent.changeText(screen.getByTestId('login-password'), password);
  await fireEvent.press(screen.getByTestId('login-submit'));
}

/** Render the app at A1 and sign in. */
export async function signInAs(account: keyof typeof ACCOUNTS) {
  await renderApp('/login');
  await fillLogin(ACCOUNTS[account]);
  await waitFor(() => expect(screen.queryByTestId('login-submit')).toBeNull());
}

export async function press(text: string | RegExp) {
  await fireEvent.press(await screen.findByText(text));
}

export async function pressLabel(label: string | RegExp) {
  await fireEvent.press(await screen.findByLabelText(label));
}

export async function pressRole(name: string | RegExp, role: 'button' | 'radio' | 'switch' | 'checkbox' = 'button') {
  await fireEvent.press(await screen.findByRole(role, { name }));
}

export { fireEvent, screen, waitFor };
