import { openSettings, useAppNavigation } from '../../app/navigation';
import { usePeriod } from '../../app/PeriodContext';
import { stepsDistanceKm } from '../../domain/body';
import { trendDirection } from '../../domain/comparison';
import { seriesTotal } from '../../domain/series';
import type { Profile } from '../../domain/types';
import { useGoals } from '../../hooks/useData';
import { useVisibility, useWatchState } from '../../hooks/useDevices';
import { useMetricData } from '../../hooks/useMetricData';
import { MetricCard } from '../../ui/components/MetricCard';
import { compareLabel, fmtKm, historyText, periodPhrase, valueParts, watchEmptyText } from '../../ui/format';

/** Mean steps per complete day of the period, distance and comparison with the previous period. */
export function StepsCard({ profile }: { profile: Profile }) {
  const nav = useAppNavigation();
  const { period } = usePeriod();
  const steps = useMetricData('steps', period);
  const visibility = useVisibility('steps');
  const watch = useWatchState();
  const goal = useGoals('steps').data[0];
  if (visibility.visibility === 'hidden') return null;

  const s = steps.stats;
  const parts = s ? valueParts('steps', s.mean) : null;
  const km = s ? stepsDistanceKm(seriesTotal(steps.complete), profile) : null; // only with complete days
  const caption = ['Média por dia', km != null ? `${fmtKm(km)} no período` : null].filter(Boolean).join(' · ');
  const empty = `Sem passos ${periodPhrase(period)}.`;
  const blocked = watch === 'no_permission' || watch === 'unavailable';
  return (
    <MetricCard
      metric="steps"
      title="PASSOS"
      value={parts?.value ?? null}
      unit={parts?.unit}
      caption={caption}
      state={steps.loading && !s ? 'loading' : s ? 'ok' : 'empty'}
      emptyText={visibility.connected ? watchEmptyText(watch, empty) : empty}
      trend={{
        metric: 'steps',
        delta: steps.comparison.delta,
        direction: trendDirection('steps', steps.comparison.delta, goal),
        compareLabel: compareLabel(period),
      }}
      sparkline={steps.complete.length > 1 ? steps.complete.map((p, i) => ({ x: i, y: p.value })) : undefined}
      footnote={visibility.connected ? undefined : historyText('watch')}
      onPress={() =>
        visibility.connected && !s && blocked
          ? openSettings(nav, 'connections')
          : nav.navigate('Metrics', { metric: 'steps' })
      }
    />
  );
}
