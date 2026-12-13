import { Text } from 'react-native';
import { openSettings, useAppNavigation } from '../../app/navigation';
import { dayKey } from '../../domain/dates';
import type { DailySummary } from '../../domain/insights';
import type { Profile } from '../../domain/types';
import type { Visibility } from '../../hooks/useDevices';
import { useMetricData } from '../../hooks/useMetricData';
import { BmiLine } from '../../ui/components/BmiLine';
import { Button } from '../../ui/components/Button';
import { MetricCard } from '../../ui/components/MetricCard';
import { fmtTime, fmtWeight, historyText, valueParts } from '../../ui/format';
import { space, type } from '../../ui/theme';
import { weightEmptyText } from './viewModel';

type Props = { last: DailySummary['weight']; loading: boolean; profile: Profile; visibility: Visibility; now: Date };

/** Today's weighing (or the last one), the 7-day average and the "Pesar" shortcut. */
export function TodayWeightCard({ last, loading, profile, visibility, now }: Props) {
  const nav = useAppNavigation();
  const avg7 = useMetricData('weight', '7d').average7d.at(-1)?.value;
  const today = last && dayKey(last.at) === dayKey(now) ? last : null;
  const weigh = () => nav.navigate('Metrics', { metric: 'weight', focusCapture: true, request: Date.now() });
  return (
    <MetricCard
      variant="hero"
      metric="weight"
      title="PESO"
      value={today ? valueParts('weight', today.value).value : null}
      unit="kg"
      caption={today ? `Pesado às ${fmtTime(today.at)}` : ''}
      state={loading ? 'loading' : today ? 'ok' : 'empty'}
      emptyText={weightEmptyText(last, now)}
    >
      {today && avg7 != null ? (
        <Text style={[type.body, { marginTop: space.sm }]}>{`Média de 7 dias: ${fmtWeight(avg7)}`}</Text>
      ) : null}
      {last ? (
        <BmiLine
          kg={last.value}
          profile={profile}
          at={new Date(last.at)}
          onOpenProfile={() => openSettings(nav, 'profile')}
        />
      ) : null}
      {visibility.connected ? (
        <Button
          title="Pesar"
          icon="scale-outline"
          onPress={weigh}
          accessibilityHint="Abre a captura da balança em Métricas"
        />
      ) : (
        <Text style={[type.small, { marginTop: space.md }]}>{historyText('scale')}</Text>
      )}
    </MetricCard>
  );
}
