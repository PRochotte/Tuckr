import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { Suspense, useEffect } from 'react';
import { ActivityIndicator, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ProfileProvider } from '@/data/hooks';
import { DATABASE_NAME, migrateDbIfNeeded } from '@/db/migrate';
import { ThemeProvider, useTheme } from '@/theme/theme';
import { tokens } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { colors, scheme } = useTheme();
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
          headerBackButtonDisplayMode: 'minimal',
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="workout/[id]" options={{ title: 'Séance', gestureEnabled: false }} />
        <Stack.Screen name="summary/[id]" options={{ title: 'Bilan', headerBackVisible: false }} />
        <Stack.Screen name="exercise/[id]" options={{ title: 'Exercice' }} />
        <Stack.Screen name="coach" options={{ title: 'Coach' }} />
        <Stack.Screen name="program/[id]" options={{ title: 'Programme' }} />
        <Stack.Screen name="program/new" options={{ title: 'Nouveau programme' }} />
        <Stack.Screen name="program/edit/[id]" options={{ title: 'Programme' }} />
        <Stack.Screen name="program/choose" options={{ title: 'Choisir une routine', presentation: 'modal' }} />
        <Stack.Screen name="routine/[id]" options={{ title: 'Routine' }} />
        <Stack.Screen name="routine/pick" options={{ title: 'Ajouter des exercices', presentation: 'modal' }} />
        <Stack.Screen name="routine/item/[id]" options={{ title: 'Réglages' }} />
        <Stack.Screen name="trees" options={{ title: 'Arbres de progression' }} />
        <Stack.Screen name="tree/[slug]" options={{ title: 'Arbre' }} />
        <Stack.Screen name="dev/figures" options={{ title: 'Illustrations' }} />
      </Stack>
    </>
  );
}

// Shown while the database opens, before ThemeProvider exists: reads tokens directly.
function Boot() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: tokens[scheme].bg }}>
      <ActivityIndicator color={tokens.accents[tokens.accentDefault][scheme].accent} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Suspense fallback={<Boot />}>
        <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded} useSuspense>
          <ThemeProvider>
            <ProfileProvider>
              <Navigator />
            </ProfileProvider>
          </ThemeProvider>
        </SQLiteProvider>
      </Suspense>
    </SafeAreaProvider>
  );
}
