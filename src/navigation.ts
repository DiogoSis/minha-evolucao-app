import { useNavigation, type CompositeNavigationProp, type NavigatorScreenParams } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { UiMetric } from './format';
import type { BodyMetric } from './health/types';
import type { GoalMetric } from './health/view';

export type SettingsSection = 'profile' | 'connections' | 'goals' | 'export';
/** Everything Métricas can show: stored series and the ones derived from weight + profile. */
export type ScreenMetric = UiMetric | BodyMetric;
export type TabParams = {
  Evolution: undefined;
  Today: undefined;
  /** `request` changes on every "Pesar" tap so the screen scrolls again even if the params look the same. */
  Metrics: { metric?: ScreenMetric; focusCapture?: boolean; request?: number } | undefined;
  Settings: { section?: SettingsSection; request?: number } | undefined;
};
export type RootParams = {
  Onboarding: undefined;
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  GoalForm: { metric?: GoalMetric } | undefined;
  Privacy: undefined;
};
export type AppNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<TabParams>,
  NativeStackNavigationProp<RootParams>
>;
export const useAppNavigation = () => useNavigation<AppNavigation>();
/** Opens Ajustes scrolled to one section. */
export const openSettings = (nav: AppNavigation, section: SettingsSection) =>
  nav.navigate('Tabs', { screen: 'Settings', params: { section, request: Date.now() } });
