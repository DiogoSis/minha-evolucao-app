import { useAppNavigation } from '../../app/navigation';
import type { DailySummary } from '../../domain/insights';
import type { Profile } from '../../domain/types';
import { useGoals } from '../../hooks/useData';
import { useWatchState, type Visibility } from '../../hooks/useDevices';
import { MetricCard } from '../../ui/components/MetricCard';
import { fmtDate, historyText, valueParts, watchEmptyText } from '../../ui/format';
import { stepsCaption } from './viewModel';

type Props = { steps: DailySummary['steps']; loading: boolean; profile: Profile; visibility: Visibility; now: Date };

/** Today's partial step count, its 7-day average, distance and goal percent. */
export function TodayStepsCard({ steps, loading, profile, visibility, now }: Props) {
  const nav = useAppNavigation();
  const watch = useWatchState();
  const goal = useGoals('steps').data[0];
  const today = steps?.today ?? null;
  const parts = today != null ? valueParts('steps', today) : null;
  const footnote = !visibility.connected
    ? historyText('watch')
    : steps?.updatedAt
      ? `Parcial · atualizado ${fmtDate(steps.updatedAt, now)}`
      : undefined;
  return (
    <MetricCard
      metric="steps"
      title="PASSOS HOJE"
      value={parts?.value ?? null}
      unit={parts?.unit}
      caption={stepsCaption(steps, profile, goal)}
      state={loading ? 'loading' : today != null ? 'ok' : 'empty'}
      emptyText={
        visibility.connected ? watchEmptyText(watch, 'Nenhum passo registrado hoje ainda.') : 'Nenhum passo hoje.'
      }
      footnote={footnote}
      onPress={() => nav.navigate('Metrics', { metric: 'steps' })}
    />
  );
}
