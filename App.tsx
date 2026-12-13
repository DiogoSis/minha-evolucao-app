import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { RootParams } from './src/app/navigation';
import { navigationTheme, stackScreenOptions } from './src/app/navigationTheme';
import { PeriodProvider } from './src/app/PeriodContext';
import { TabsNavigator } from './src/app/TabsNavigator';
import { useConnections } from './src/hooks/useData';
import { GoalFormScreen } from './src/screens/GoalForm/GoalFormScreen';
import { OnboardingScreen } from './src/screens/Onboarding/OnboardingScreen';
import { PrivacyScreen } from './src/screens/Privacy/PrivacyScreen';
import { colors } from './src/ui/theme';

const Stack = createNativeStackNavigator<RootParams>();

export default function App() {
  const connections = useConnections();
  // Wait for the first read only; later reloads keep the current screens.
  const [ready, setReady] = useState(false);
  if (!ready && !connections.loading) setReady(true);
  // No saved choice yet (first use): ask what the person will use. A read error falls through to the app.
  const onboarding = connections.data === null && !connections.error;
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <SafeAreaProvider>
      <PeriodProvider>
        <NavigationContainer theme={navigationTheme}>
          <StatusBar style="dark" />
          <Stack.Navigator screenOptions={stackScreenOptions}>
            {onboarding ? (
              <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ headerShown: false }} />
            ) : (
              <>
                <Stack.Screen name="Tabs" component={TabsNavigator} options={{ headerShown: false }} />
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
