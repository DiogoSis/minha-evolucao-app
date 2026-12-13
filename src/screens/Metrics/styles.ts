import { StyleSheet } from 'react-native';
import { colors, space } from '../../ui/theme';

export const metricStyles = StyleSheet.create({
  record: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  row: { paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
});

/** Page size of the history lists. */
export const PAGE = 50;
