/* eslint-disable @typescript-eslint/no-require-imports */

// Native modules → JS fakes. Business services are injected per test (see __tests__/helpers).

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-native-community/netinfo', () => require('@react-native-community/netinfo/jest/netinfo-mock.js'));

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  CryptoEncoding: { HEX: 'hex', BASE64: 'base64' },
  getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)),
  digestStringAsync: async (_alg: string, data: string, opts?: { encoding?: 'hex' | 'base64' }) =>
    require('crypto').createHash('sha256').update(data).digest(opts?.encoding === 'base64' ? 'base64' : 'hex'),
  randomUUID: () => require('crypto').randomUUID(),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

/** react-native-maps → plain views so pins, zones and routes are testable. */
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View, Pressable } = require('react-native');
  const MapView = ({ children, testID, onPress }: any) =>
    React.createElement(
      Pressable,
      {
        testID,
        accessibilityLabel: 'Mapa',
        onPress: onPress ? () => onPress({ nativeEvent: { coordinate: { latitude: 20.6301, longitude: -103.5305 } } }) : undefined,
      },
      children,
    );
  const Marker = ({ children, testID, onPress, title }: any) =>
    React.createElement(Pressable, { testID, onPress, accessibilityLabel: title }, children);
  const Shape = ({ testID, onPress }: any) => React.createElement(Pressable, { testID, onPress });
  return {
    __esModule: true,
    default: MapView,
    Marker,
    Polyline: Shape,
    Polygon: Shape,
    UrlTile: () => React.createElement(View, { testID: 'url-tile' }),
  };
});

jest.mock('@expo/vector-icons/Feather', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return ({ name }: { name: string }) => React.createElement(Text, { accessibilityElementsHidden: true, importantForAccessibility: 'no' }, '');
});

// react-query notifies subscribers asynchronously after assertions finish; those
// late updates are expected in integration tests and only add noise.
const originalError = console.error;
beforeAll(() => {
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    const msg = String(args[0] ?? '');
    if (msg.includes('not wrapped in act') || msg.includes('overlapping act()')) return;
    originalError(...(args as Parameters<typeof console.error>));
  });
});
