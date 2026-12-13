import { StyleSheet, Text, View } from 'react-native';
import { space, type } from '../../ui/theme';

export type SummaryValue = { label: string; value: string };

/** Row of small labelled numbers under a chart ("Média", "Mín.", "Máx."…), read as one sentence. */
export function Summary({ values }: { values: SummaryValue[] }) {
  return (
    <View style={styles.summary} accessible accessibilityLabel={values.map(v => `${v.label} ${v.value}`).join(', ')}>
      {values.map(v => (
        <View key={v.label} style={styles.cell}>
          <Text style={type.small}>{v.label}</Text>
          <Text style={[type.h3, { fontVariant: ['tabular-nums'] }]}>{v.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.lg, rowGap: space.md },
  cell: { flexGrow: 1, flexBasis: '25%', minWidth: 72 },
});
