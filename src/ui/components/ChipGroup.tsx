import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space, touch } from '../theme';

/** Multiple choice as wrapping chips (checkboxes), 48dp tall. A check icon marks the selected ones. */
export function ChipGroup<T extends string>({
  options,
  value,
  onToggle,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value: readonly T[];
  onToggle: (v: T) => void;
  label: string;
}) {
  return (
    <View accessibilityLabel={label} style={styles.chips}>
      {options.map(o => {
        const checked = value.includes(o.value);
        return (
          <Pressable
            key={o.value}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            onPress={() => onToggle(o.value)}
            style={[styles.chip, checked && styles.checked]}
          >
            {checked ? <Ionicons name="checkmark" size={16} color={colors.onPrimary} /> : null}
            <Text style={[styles.text, checked && { color: colors.onPrimary }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  chip: {
    minHeight: touch.min,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.lg,
  },
  checked: { backgroundColor: colors.primary },
  text: { color: colors.ink, fontSize: 14, fontWeight: '700' },
});
