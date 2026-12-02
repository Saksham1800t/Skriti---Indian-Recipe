import React from 'react';
import { Tabs } from 'expo-router';
import { M3NavBar } from '@/components/m3/M3NavBar';

/** Five-tab Material 3 navigation. The custom bar provides the expanding pill + FILL 0-to-1 icon morph. */
export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <M3NavBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: '#FFF8F6' } }}>
      <Tabs.Screen name="index" options={{ title: 'Pantry' }} />
      <Tabs.Screen name="recipes" options={{ title: 'Recipes' }} />
      <Tabs.Screen name="grocery" options={{ title: 'Grocery' }} />
      <Tabs.Screen name="saved" options={{ title: 'Saved' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
