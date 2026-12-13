import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PERIOD_OPTIONS } from '../format';
import { colors, radius, space, touch } from '../theme';
import type { UiPeriod } from '../../domain/types';

export function PeriodSelector({ value, onChange }: { value: UiPeriod; onChange: (p: UiPeriod) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.root}>
      {PERIOD_OPTIONS.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.spoken}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.active]}
          >
            <Text style={[styles.text, selected && { color: colors.onPrimary }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: space.xs, marginTop: space.xl },
  segment: {
    flex: 1,
    minHeight: touch.min,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
  },
  active: { backgroundColor: colors.primary },
  text: { color: colors.ink, fontSize: 14, fontWeight: '700', textAlign: 'center' },
});
