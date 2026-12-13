// Small shared pieces: screen header, demo banner, section header, metric chips, card and skeleton.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { METRIC_LABELS } from '../format';
import { isDemo } from '../../app/runtime';
import { colors, metricColor, radius, space, type } from '../theme';
import type { BodyMetric, MetricType } from '../../domain/types';

export function ScreenHeader({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <View style={styles.header}>
      {eyebrow ? <Text style={type.eyebrow}>{eyebrow}</Text> : null}
      <Text accessibilityRole="header" style={[type.display, eyebrow ? { marginTop: space.sm } : null]}>
        {title}
      </Text>
      {subtitle ? <Text style={[type.body, styles.subtitle]}>{subtitle}</Text> : null}
    </View>
  );
}

const DEMO_TEXT = 'Dados simulados de 90 dias para você explorar as telas. Nada vem da balança nem do relógio.';
/** Shown only in Expo Go. */
export function DemoBanner({ text = DEMO_TEXT }: { text?: string }) {
  if (!isDemo) return null;
  return (
    <View style={styles.demo}>
      <Text style={styles.demoTitle}>Modo demonstração · Expo Go</Text>
      <Text style={styles.demoText}>{text}</Text>
    </View>
  );
}

export function SectionHeader({ title, trailing }: { title: string; trailing?: string }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[type.h2, { flexShrink: 1 }]}>
        {title}
      </Text>
      {trailing ? <Text style={type.small}>{trailing}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Grey placeholder block while the first read is in progress. */
export const Skeleton = ({ width, height }: { width: number | `${number}%`; height: number }) => (
  <View
    importantForAccessibility="no"
    style={{ width, height, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted }}
  />
);

export function MetricChips<M extends MetricType | BodyMetric>({
  value,
  onChange,
  metrics,
}: {
  value: M;
  onChange: (m: M) => void;
  metrics: readonly M[];
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerStyle={styles.chips}
    >
      {metrics.map(metric => {
        const selected = metric === value;
        return (
          <Pressable
            key={metric}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={METRIC_LABELS[metric].long}
            onPress={() => onChange(metric)}
            hitSlop={4}
            style={[styles.chip, selected && styles.chipActive]}
          >
            {selected ? null : <View style={[styles.chipBar, { backgroundColor: metricColor[metric] }]} />}
            <Text style={[styles.chipText, selected && { color: colors.onPrimary }]}>
              {METRIC_LABELS[metric].short}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export const screenStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.xl, paddingBottom: 40 },
  footer: { ...type.small, textAlign: 'center', marginTop: 30 },
});

const styles = StyleSheet.create({
  header: { marginTop: 18 },
  subtitle: { marginTop: space.xs },
  demo: { backgroundColor: colors.demoBg, padding: space.lg, borderRadius: radius.md, marginTop: 20 },
  demoTitle: { color: colors.demoInk, fontWeight: '700', fontSize: 14 },
  demoText: { color: colors.demoInk, fontSize: 13, lineHeight: 20, marginTop: 5 },
  section: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space.sm,
    marginTop: space.xxl,
    marginBottom: space.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.xl,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: space.lg,
  },
  chips: { gap: space.sm, paddingVertical: space.xs, marginTop: space.xl },
  chip: {
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    gap: space.sm,
  },
  chipActive: { backgroundColor: colors.ink },
  chipBar: { width: 3, height: 16, borderRadius: 2 },
  chipText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
});
