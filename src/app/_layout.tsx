import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { Suspense, useEffect } from 'react';
import { ActivityIndicator, AppState, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ProfileProvider } from '@/data/hooks';
import { DATABASE_NAME, migrateDbIfNeeded } from '@/db/migrate';
import { ThemeProvider, useTheme } from '@/theme/theme';
import { tokens } from '@/theme/tokens';
import { LanguageProvider, t } from '@/i18n';
import { refreshWidget } from '@/widget';

SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { colors, scheme } = useTheme();
  useEffect(() => {
    SplashScreen.hideAsync();
    // the home-screen widget is redrawn whenever the app is left, so it shows what was just planned or done
    const sub = AppState.addEventListener('change', (state) => state === 'background' && refreshWidget());
    return () => sub.remove();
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
        <Stack.Screen name="workout/[id]" options={{ title: t('Séance', 'Workout'), gestureEnabled: false }} />
        <Stack.Screen name="summary/[id]" options={{ title: t('Bilan', 'Summary'), headerBackVisible: false }} />
        <Stack.Screen name="exercise/[id]" options={{ title: t('Exercice', 'Exercise') }} />
        <Stack.Screen name="coach" options={{ title: 'Coach' }} />
        <Stack.Screen name="program/[id]" options={{ title: t('Programme', 'Program') }} />
        <Stack.Screen name="program/new" options={{ title: t('Nouveau programme', 'New program') }} />
        <Stack.Screen name="program/edit/[id]" options={{ title: t('Programme', 'Program') }} />
        <Stack.Screen name="program/choose" options={{ title: t('Choisir une routine', 'Choose a routine'), presentation: 'modal' }} />
        <Stack.Screen name="routine/[id]" options={{ title: t('Routine', 'Routine') }} />
        <Stack.Screen name="routine/pick" options={{ title: t('Ajouter des exercices', 'Add exercises'), presentation: 'modal' }} />
        <Stack.Screen name="routine/item/[id]" options={{ title: t('Réglages', 'Settings') }} />
        <Stack.Screen name="trees" options={{ title: t('Arbres de progression', 'Skill trees') }} />
        <Stack.Screen name="tree/[slug]" options={{ title: t('Arbre', 'Tree') }} />
        <Stack.Screen name="run/index" options={{ title: t('Course', 'Running') }} />
        <Stack.Screen name="run/new" options={{ title: t('Nouvelle course', 'New run'), presentation: 'modal' }} />
        <Stack.Screen name="test" options={{ title: t('Test du mois', 'Monthly test') }} />
        <Stack.Screen name="dev/figures" options={{ title: t('Illustrations', 'Illustrations') }} />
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
          <LanguageProvider fallback={<Boot />}>
            <ThemeProvider>
              <ProfileProvider>
                <Navigator />
              </ProfileProvider>
            </ThemeProvider>
          </LanguageProvider>
        </SQLiteProvider>
      </Suspense>
    </SafeAreaProvider>
  );
}
