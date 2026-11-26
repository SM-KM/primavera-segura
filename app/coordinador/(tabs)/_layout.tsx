import { Tabs } from 'expo-router';
import { tabIcon, tabScreenOptions } from '@/components/navigation/tabs';

/** Coordinator tab bar · Resumen / Zonas / Brigadas / Informes. */
export default function CoordinatorLayout() {
  return (
    <Tabs screenOptions={tabScreenOptions} backBehavior="history">
      <Tabs.Screen name="index" options={{ title: 'Resumen', tabBarIcon: tabIcon('grid'), tabBarButtonTestID: 'tab-resumen' }} />
      <Tabs.Screen name="zonas" options={{ title: 'Zonas', tabBarIcon: tabIcon('map'), tabBarButtonTestID: 'tab-zonas' }} />
      <Tabs.Screen name="brigadas" options={{ title: 'Brigadas', tabBarIcon: tabIcon('users'), tabBarButtonTestID: 'tab-brigadas' }} />
      <Tabs.Screen name="informes" options={{ title: 'Informes', tabBarIcon: tabIcon('file-text'), tabBarButtonTestID: 'tab-informes' }} />
    </Tabs>
  );
}
