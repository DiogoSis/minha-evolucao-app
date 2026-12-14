import { StyleSheet } from 'react-native';
import { colors, radius, space, type } from '../../ui/theme';

export const nutritionStyles = StyleSheet.create({
  card: { marginTop: space.lg },
  title: { ...type.label, marginBottom: space.sm },
  line: { ...type.body, marginTop: space.xs },
  note: { ...type.small, marginTop: space.sm },
  track: { height: 10, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
});
