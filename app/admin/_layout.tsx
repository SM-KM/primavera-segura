import { Tabs } from 'expo-router';
import { tabIcon, tabScreenOptions } from '@/components/navigation/tabs';

/** Administrator area · tab bar Inicio / Incidentes / Usuarios / Ajustes. */
export default function AdminLayout() {
  return (
    <Tabs screenOptions={tabScreenOptions} backBehavior="history">
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: tabIcon('home'), tabBarButtonTestID: 'tab-admin-inicio' }} />
      <Tabs.Screen name="incidentes" options={{ title: 'Incidentes', tabBarIcon: tabIcon('clipboard'), tabBarButtonTestID: 'tab-admin-incidentes' }} />
      <Tabs.Screen name="usuarios" options={{ title: 'Usuarios', tabBarIcon: tabIcon('users'), tabBarButtonTestID: 'tab-usuarios' }} />
      <Tabs.Screen name="roles" options={{ title: 'Ajustes', tabBarIcon: tabIcon('sliders'), tabBarButtonTestID: 'tab-ajustes' }} />
    </Tabs>
  );
}
