import { Ionicons } from '@expo/vector-icons';
import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { RootParams, TabParams } from './src/navigation';
import { PeriodProvider } from './src/PeriodContext';
import { EvolutionScreen } from './src/screens/EvolutionScreen';
import { GoalFormScreen } from './src/screens/GoalFormScreen';
import { useConnections } from './src/health/useHealth';
import { MetricsScreen } from './src/screens/MetricsScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { PrivacyScreen } from './src/screens/PrivacyScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { colors } from './src/theme';

const Tab = createBottomTabNavigator<TabParams>();
const Stack = createNativeStackNavigator<RootParams>();
const theme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.surface,
    text: colors.ink,
    border: colors.border,
  },
};
const ICONS: Record<keyof TabParams, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  Evolution: ['trending-up', 'trending-up-outline'],
  Today: ['today', 'today-outline'],
  Metrics: ['stats-chart', 'stats-chart-outline'],
  Settings: ['settings', 'settings-outline'],
};

function Tabs() {
  return (
    <Tab.Navigator
      initialRouteName="Evolution"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, minHeight: 56 },
        tabBarLabelStyle: { fontSize: 12 },
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons name={ICONS[route.name][focused ? 0 : 1]} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Evolution" component={EvolutionScreen} options={{ title: 'Evolução' }} />
      <Tab.Screen name="Today" component={TodayScreen} options={{ title: 'Hoje' }} />
      <Tab.Screen name="Metrics" component={MetricsScreen} options={{ title: 'Métricas' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: 'Ajustes' }} />
    </Tab.Navigator>
  );
}

export default function App() {
  const connections = useConnections();
  // Wait for the first read only; later reloads keep the current screens.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!connections.loading) setReady(true);
  }, [connections.loading]);
  // No saved choice yet (first use): ask what the person will use. A read error falls through to the app.
  const onboarding = connections.data === null && !connections.error;
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <SafeAreaProvider>
      <PeriodProvider>
        <NavigationContainer theme={theme}>
          <StatusBar style="dark" />
          <Stack.Navigator
            screenOptions={{
              headerTintColor: colors.ink,
              headerStyle: { backgroundColor: colors.bg },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            {onboarding ? (
              <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ headerShown: false }} />
            ) : (
              <>
                <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
                <Stack.Screen name="GoalForm" component={GoalFormScreen} options={{ title: 'Nova meta' }} />
                <Stack.Screen name="Privacy" component={PrivacyScreen} options={{ title: 'Privacidade' }} />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </PeriodProvider>
    </SafeAreaProvider>
  );
}
