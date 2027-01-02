import { FoodItem, LogEntry } from '@/lib/nutritional-calculator/types';
import { formatLocalDateKey } from '@/lib/nutritional-calculator/utils/dates';
import { getUserPreferredUnits } from '@/lib/nutritional-calculator/utils/units';

const FOOD_LOG_PREFIX = 'nutritional_calculator_log_';
const CUSTOM_FOODS_KEY = 'nutritional_calculator_custom_foods';
const GOALS_KEY = 'nutritional_calculator_goals';
const IMPORT_FLAG_PREFIX = 'nourish_imported_';

export interface LocalSnapshot {
  logs: Record<string, LogEntry[]>;
  customFoods: FoodItem[];
  goals: Record<string, unknown> | null;
  preferences: {
    units: ReturnType<typeof getUserPreferredUnits>;
    theme: string | null;
    updatedAt: string;
  };
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function collectLocalSnapshot(): LocalSnapshot {
  const logs: Record<string, LogEntry[]> = {};

  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key?.startsWith(FOOD_LOG_PREFIX)) continue;
    const date = key.slice(FOOD_LOG_PREFIX.length);
    const stored = readJson<{ entries?: LogEntry[] }>(key);
    if (stored?.entries?.length) {
      logs[date] = stored.entries;
    }
  }

  return {
    logs,
    customFoods: readJson<FoodItem[]>(CUSTOM_FOODS_KEY) || [],
    goals: readJson<Record<string, unknown>>(GOALS_KEY),
    preferences: {
      units: getUserPreferredUnits(),
      theme: localStorage.getItem('nutritional_calculator_theme'),
      updatedAt: new Date().toISOString(),
    },
  };
}

export function hasLocalGuestData(snapshot = collectLocalSnapshot()): boolean {
  return (
    Object.keys(snapshot.logs).length > 0 ||
    snapshot.customFoods.length > 0 ||
    Boolean(snapshot.goals)
  );
}

export function markImported(userId: string) {
  localStorage.setItem(`${IMPORT_FLAG_PREFIX}${userId}`, '1');
}

export function hasImported(userId: string): boolean {
  return localStorage.getItem(`${IMPORT_FLAG_PREFIX}${userId}`) === '1';
}

export function cacheRemoteLog(date: Date, entries: LogEntry[]) {
  const dateKey = formatLocalDateKey(date);
  localStorage.setItem(
    `${FOOD_LOG_PREFIX}${dateKey}`,
    JSON.stringify({
      date: dateKey,
      entries,
      lastModified: new Date().toISOString(),
      version: 1,
    })
  );
}
