import { Stack } from 'expo-router';

export const unstable_settings = { anchor: 'index' };

/** R7 → R8 stack inside the "Perfil" tab. */
export default function ProfileStackLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
