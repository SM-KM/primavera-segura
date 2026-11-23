import { Tabs } from 'expo-router';
import { tabIcon, tabScreenOptions } from '@/components/navigation/tabs';

/** Field Responder area · tab bar Inicio / Mapa / Incidentes / Perfil. */
export default function ResponderLayout() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: tabIcon('home'), tabBarButtonTestID: 'tab-inicio' }} />
      <Tabs.Screen name="mapa" options={{ title: 'Mapa', tabBarIcon: tabIcon('map'), tabBarButtonTestID: 'tab-mapa' }} />
      <Tabs.Screen name="incidentes" options={{ title: 'Incidentes', tabBarIcon: tabIcon('alert-triangle'), tabBarButtonTestID: 'tab-incidentes' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: tabIcon('user'), tabBarButtonTestID: 'tab-perfil' }} />
    </Tabs>
  );
}
