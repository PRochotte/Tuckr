import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { CalendarDays, ChartLine, Dumbbell, House, Settings } from 'lucide-react-native';

import { useProfile } from '@/data/hooks';
import { layout, useTheme } from '@/theme/theme';
import { Loading } from '@/ui/primitives';
import { t } from '@/i18n';

export default function TabLayout() {
  const { colors } = useTheme();
  const { profile, ready } = useProfile();
  if (!ready) return <Loading />;
  if (!profile?.onboarding_done) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, minHeight: layout.tabbar_height },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '500' },
        sceneStyle: { backgroundColor: colors.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: t('Aujourd’hui', 'Today'), tabBarIcon: ({ color }) => <House color={color} size={24} /> }} />
      <Tabs.Screen name="programs" options={{ title: t('Plans', 'Plans'), tabBarIcon: ({ color }) => <CalendarDays color={color} size={24} /> }} />
      <Tabs.Screen name="library" options={{ title: t('Exercices', 'Exercises'), tabBarIcon: ({ color }) => <Dumbbell color={color} size={24} /> }} />
      <Tabs.Screen name="progress" options={{ title: t('Progrès', 'Progress'), tabBarIcon: ({ color }) => <ChartLine color={color} size={24} /> }} />
      <Tabs.Screen name="settings" options={{ title: t('Réglages', 'Settings'), tabBarIcon: ({ color }) => <Settings color={color} size={24} /> }} />
    </Tabs>
  );
}
