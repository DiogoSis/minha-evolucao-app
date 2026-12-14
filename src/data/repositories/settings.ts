// SQL for the `settings` table (JSON values by key). Pure (tested in Node against node:sqlite).
import { isDayKey } from '../../domain/dates.ts';
import { sanitizeNutritionPrefs, type NutritionPrefs } from '../../domain/nutrition/preferences.ts';
import { EMPTY_PROFILE, type Connections, type Profile } from '../../domain/types.ts';
import type { SqlDb } from '../sql.ts';

export async function readSetting<T>(db: SqlDb, key: string): Promise<T | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export async function writeSetting(db: SqlDb, key: string, value: unknown): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}

/** null = never chosen (show onboarding). */
export async function readConnections(db: SqlDb): Promise<Connections | null> {
  const value = await readSetting<Partial<Connections>>(db, 'connections');
  if (!value || typeof value !== 'object') return null;
  return { scale: value.scale === true, watch: value.watch === true };
}

export async function writeConnections(db: SqlDb, connections: Connections): Promise<void> {
  await writeSetting(db, 'connections', { scale: !!connections.scale, watch: !!connections.watch });
}

/** Stored profile with every field present (EMPTY_PROFILE when never saved; invalid fields become null). */
export async function readProfile(db: SqlDb): Promise<Profile> {
  const value = await readSetting<Partial<Profile>>(db, 'profile');
  if (!value || typeof value !== 'object') return { ...EMPTY_PROFILE };
  return {
    heightCm: typeof value.heightCm === 'number' && Number.isFinite(value.heightCm) ? value.heightCm : null,
    birthDate: typeof value.birthDate === 'string' && isDayKey(value.birthDate) ? value.birthDate : null,
    sex: value.sex === 'male' || value.sex === 'female' ? value.sex : null,
  };
}

export async function writeProfile(db: SqlDb, profile: Profile): Promise<void> {
  await writeSetting(db, 'profile', {
    heightCm: profile.heightCm ?? null,
    birthDate: profile.birthDate ?? null,
    sex: profile.sex ?? null,
  });
}

/** Nutrition and routine preferences (defaults when never saved; invalid fields fall back to the default). */
export async function readNutritionPrefs(db: SqlDb): Promise<NutritionPrefs> {
  return sanitizeNutritionPrefs(await readSetting(db, 'nutrition'));
}

export async function writeNutritionPrefs(db: SqlDb, prefs: NutritionPrefs): Promise<void> {
  await writeSetting(db, 'nutrition', sanitizeNutritionPrefs(prefs));
}
