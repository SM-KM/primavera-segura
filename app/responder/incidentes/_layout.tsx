import { Stack } from 'expo-router';

export const unstable_settings = { anchor: 'index' };

/** R3 → R5 → R6 stack inside the "Incidentes" tab. */
export default function IncidentsStackLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
