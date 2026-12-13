// SQL for the `goals` table. Pure (tested in Node against node:sqlite).
import type { Goal, GoalDirection, MetricType } from '../../domain/types.ts';
import { toIso, type SqlDb } from '../sql.ts';

export type GoalRow = {
  id: string;
  type: string;
  target: number;
  direction: string;
  start_at: string;
  deadline: string | null;
};

export function rowToGoal(row: GoalRow): Goal {
  const goal: Goal = {
    id: row.id,
    type: row.type as MetricType,
    target: row.target,
    direction: row.direction as GoalDirection,
    startAt: row.start_at,
  };
  if (row.deadline != null) goal.deadline = row.deadline;
  return goal;
}

/** Insert or replace by id. */
export async function upsertGoal(db: SqlDb, goal: Goal): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO goals (id, type, target, direction, start_at, deadline) VALUES (?, ?, ?, ?, ?, ?)',
    goal.id,
    goal.type,
    goal.target,
    goal.direction,
    toIso(goal.startAt),
    goal.deadline ? toIso(goal.deadline) : null,
  );
}

/** Goals (all, or of one metric), newest start first. */
export async function queryGoals(db: SqlDb, type?: MetricType): Promise<Goal[]> {
  const rows = type
    ? await db.getAllAsync<GoalRow>('SELECT * FROM goals WHERE type = ? ORDER BY start_at DESC', type)
    : await db.getAllAsync<GoalRow>('SELECT * FROM goals ORDER BY start_at DESC');
  return rows.map(rowToGoal);
}

export async function deleteGoalById(db: SqlDb, id: string): Promise<void> {
  await db.runAsync('DELETE FROM goals WHERE id = ?', id);
}
