// Texts of the "Hoje" cards. Pure (tested in Node).
import { stepsDistanceKm } from '../../domain/body/index.ts';
import type { DailySummary } from '../../domain/insights.ts';
import type { Goal, Profile } from '../../domain/types.ts';
import { fmtDate, fmtKm, fmtSteps, fmtWeight } from '../../ui/format.ts';

/** 7-day average, distance and goal percent of today's (partial) steps, one per line. */
export function stepsCaption(steps: DailySummary['steps'], profile: Profile, goal: Goal | undefined): string {
  const today = steps?.today ?? null;
  const km = today != null ? stepsDistanceKm(today, profile) : null;
  return [
    steps?.average7d != null
      ? `Média de 7 dias: ${fmtSteps(steps.average7d)}`
      : 'A média aparece depois de alguns dias completos.',
    km != null ? `Distância: ${fmtKm(km)}` : null,
    today != null && goal ? `${Math.round((today / goal.target) * 100)}% da meta de ${fmtSteps(goal.target)}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Weight card without a weighing today: the last one ("hoje"/"ontem" or the date), or an invitation. */
export function weightEmptyText(last: DailySummary['weight'], now: Date): string {
  if (!last) return 'Nenhuma pesagem ainda. Quando quiser, é só subir na balança.';
  const when = fmtDate(last.at, now).replace(/^(hoje|ontem), .*/, '$1');
  return `Sem pesagem hoje · última: ${fmtWeight(last.value)}, ${when}`;
}

/** "Quinta-feira, 16 de outubro". */
export const capitalize = (text: string) => text.replace(/^./, c => c.toUpperCase());
