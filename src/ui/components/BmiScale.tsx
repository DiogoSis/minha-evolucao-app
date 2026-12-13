import { StyleSheet, Text, View } from 'react-native';
import { fmtBmi, fmtWeight } from '../format';
import { colors, radius, space, type } from '../theme';
import {
  BMI_CATEGORIES,
  BMI_DISCLAIMER,
  BMI_SCALE,
  bmiCategory,
  bmiLabel,
  bmiScalePosition,
  healthyWeightRange,
  MINOR_NOTICE,
} from '../../domain/body';

/** Soft, ordered tints (never red/green): the position on the ruler carries the meaning, the text names it. */
const BAND_COLORS = ['#d9e4f2', '#cfe3d9', '#efe5c9', '#f0d9c4', '#ead0c6', '#e2c3c6'];

/** WHO BMI ruler (6 bands over BMI_SCALE) with a marker, the healthy weight range for the height and the disclaimer. */
export function BmiScale({ value, heightCm, adult }: { value: number; heightCm: number; adult: boolean | null }) {
  const [lo, hi] = BMI_SCALE;
  const category = bmiCategory(value);
  const range = healthyWeightRange(heightCm);
  const pos = Math.max(0, Math.min(1, bmiScalePosition(value)));
  const rangeText = `Faixa de peso saudável para ${heightCm.toLocaleString('pt-BR')} cm: ${fmtWeight(range.min)} a ${fmtWeight(range.max)}.`;
  const spoken =
    adult === false
      ? `IMC ${fmtBmi(value)}. A classificação de adultos não se aplica antes dos 18 anos.`
      : `IMC ${fmtBmi(value)}, ${bmiLabel(category)}. ${rangeText}`;
  return (
    <View>
      <View accessible accessibilityRole="image" accessibilityLabel={spoken}>
        <View style={styles.valueRow}>
          <Text style={type.value}>{fmtBmi(value)}</Text>
          <Text style={[type.h3, { flexShrink: 1 }]}>{adult === false ? 'IMC' : bmiLabel(category)}</Text>
        </View>
        <View importantForAccessibility="no-hide-descendants" style={styles.ruler}>
          <View style={styles.bands}>
            {BMI_CATEGORIES.map((c, i) => {
              const from = Math.max(lo, c.min),
                to = Math.min(hi, c.max ?? hi);
              return to > from ? (
                <View
                  key={c.category}
                  style={{
                    flex: to - from,
                    backgroundColor: BAND_COLORS[i % BAND_COLORS.length],
                    borderWidth: c.category === category ? 2 : 0,
                    borderColor: colors.ink,
                  }}
                />
              ) : null;
            })}
          </View>
          <View style={[styles.marker, { left: `${pos * 100}%` }]} />
        </View>
        <View importantForAccessibility="no-hide-descendants" style={styles.legend}>
          {BMI_CATEGORIES.map((c, i) => (
            <View key={c.category} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: BAND_COLORS[i % BAND_COLORS.length] }]} />
              <Text style={[styles.legendText, c.category === category && { color: colors.ink, fontWeight: '700' }]}>
                {`${c.label} ${c.max == null ? `≥ ${fmtBmi(c.min)}` : c.min <= 0 ? `< ${fmtBmi(c.max)}` : `${fmtBmi(c.min)}–${fmtBmi(c.max)}`}`}
              </Text>
            </View>
          ))}
        </View>
        {adult === false ? (
          <Text style={[type.small, { marginTop: space.md }]}>{MINOR_NOTICE}</Text>
        ) : (
          <Text style={[type.body, { marginTop: space.md }]}>{rangeText}</Text>
        )}
      </View>
      <Text style={[type.small, { marginTop: space.md }]}>{BMI_DISCLAIMER}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  valueRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  ruler: { height: 22, marginTop: space.lg, justifyContent: 'center' },
  bands: { flexDirection: 'row', height: 12, borderRadius: radius.pill, overflow: 'hidden', gap: 2 },
  marker: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 4,
    marginLeft: -2,
    borderRadius: 2,
    backgroundColor: colors.ink,
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.xs, marginTop: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  legendText: { fontSize: 12, color: colors.inkMuted },
});
