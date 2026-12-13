import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, space, touch, type } from '../theme';

export type IconName = keyof typeof Ionicons.glyphMap;
export type ButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  icon?: IconName;
  accessibilityHint?: string;
  busy?: boolean;
};

/** Primary/secondary button (extracted from the original App.tsx). `busy` defaults to titles ending in "…". */
export function Button({
  title,
  onPress,
  disabled = false,
  secondary = false,
  icon,
  accessibilityHint,
  busy,
}: ButtonProps) {
  const ink = secondary ? colors.ink : colors.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: busy ?? title.endsWith('…') }}
      accessibilityHint={accessibilityHint}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, secondary && styles.secondary, disabled && styles.disabled]}
    >
      {icon ? <Ionicons name={icon} size={18} color={ink} /> : null}
      <Text style={[styles.text, { color: ink }]}>{title}</Text>
    </Pressable>
  );
}

/** Text-only action ("Excluir", "Definir meta"), with a 48dp touch area. */
export function LinkButton({
  title,
  onPress,
  danger = false,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  danger?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={12}
      style={styles.link}
    >
      <Text style={[styles.linkText, danger && { color: colors.danger }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.primary,
    padding: 17,
    minHeight: touch.min,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: space.sm,
    marginTop: 10,
  },
  secondary: { backgroundColor: colors.surfaceMuted },
  disabled: { opacity: 0.4 },
  text: { ...type.button, textAlign: 'center', flexShrink: 1 },
  link: { minHeight: 32, justifyContent: 'center', paddingVertical: space.xs },
  linkText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
});
