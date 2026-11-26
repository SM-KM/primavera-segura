import { Stack } from 'expo-router';

export const unstable_settings = { anchor: '(tabs)' };

/** Coordinator area · tabs (C1, C3, C4, C5) with C2 pushed on top from C1. */
export default function CoordinatorLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
