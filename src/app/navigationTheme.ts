import { DefaultTheme, type Theme } from '@react-navigation/native';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { colors } from '../ui/theme';

/** react-navigation colors from the app tokens (light theme only). */
export const navigationTheme: Theme = {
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

export const stackScreenOptions: NativeStackNavigationOptions = {
  headerTintColor: colors.ink,
  headerStyle: { backgroundColor: colors.bg },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.bg },
};
