import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { EvolutionScreen } from '../screens/Evolution/EvolutionScreen';
import { MetricsScreen } from '../screens/Metrics/MetricsScreen';
import { NutritionScreen } from '../screens/Nutrition/NutritionScreen';
import { SettingsScreen } from '../screens/Settings/SettingsScreen';
import { TodayScreen } from '../screens/Today/TodayScreen';
import { useReminderOpen, useReminderSync } from '../hooks/useReminders';
import { colors } from '../ui/theme';
import { useAppNavigation, type TabParams } from './navigation';

const Tab = createBottomTabNavigator<TabParams>();
type IconName = keyof typeof Ionicons.glyphMap;
/** [focused, unfocused] icon of each tab. */
const ICONS: Record<keyof TabParams, [IconName, IconName]> = {
  Evolution: ['trending-up', 'trending-up-outline'],
  Today: ['today', 'today-outline'],
  Nutrition: ['nutrition', 'nutrition-outline'],
  Metrics: ['stats-chart', 'stats-chart-outline'],
  Settings: ['settings', 'settings-outline'],
};

export function TabsNavigator() {
  const nav = useAppNavigation();
  useReminderSync();
  // Tapping a meal or water reminder opens Nutrição, also when the tap launched the app.
  useReminderOpen(() => nav.navigate('Tabs', { screen: 'Nutrition' }));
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
      <Tab.Screen name="Nutrition" component={NutritionScreen} options={{ title: 'Nutrição' }} />
      <Tab.Screen name="Metrics" component={MetricsScreen} options={{ title: 'Métricas' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: 'Ajustes' }} />
    </Tab.Navigator>
  );
}
