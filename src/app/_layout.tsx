import React, { Suspense, useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PaperProvider } from 'react-native-paper';
import { useFonts } from 'expo-font';
import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { DB_ASSET, DB_NAME, onInitDatabase } from '@/db/database';
import { AppProvider, useApp } from '@/state/AppStore';
import { m3Theme } from '@/theme/m3Theme';
import { colors } from '@/theme/m3Tokens';
import { ToastHost } from '@/components/shared/ToastHost';
import { RecipeDetailSheet } from '@/components/recipes/RecipeDetailSheet';
import { SwipeDeckModal } from '@/components/recipes/SwipeDeckModal';
import { CookingModeSheet } from '@/components/cooking/CookingModeSheet';
import { VoiceDictationModal } from '@/components/pantry/VoiceDictationModal';
import { configureNotifications } from '@/utils/notifications';

void SplashScreen.preventAutoHideAsync();

/** Hides the splash once fonts + the SQLite catalog are ready, then mounts the app and global overlays. */
function Shell() {
  const { ready } = useApp();
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.surface }} />;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
      <RecipeDetailSheet />
      <CookingModeSheet />
      <SwipeDeckModal />
      <VoiceDictationModal />
      <ToastHost />
    </>
  );
}

function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    void configureNotifications();
  }, []);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.surface }}>
      <SafeAreaProvider>
        <PaperProvider theme={m3Theme}>
          <Suspense fallback={<Loading />}>
            <SQLiteProvider databaseName={DB_NAME} assetSource={{ assetId: DB_ASSET }} onInit={onInitDatabase} useSuspense>
              <AppProvider>
                <Shell />
              </AppProvider>
            </SQLiteProvider>
          </Suspense>
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
