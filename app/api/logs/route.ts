import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { foodLogEntries } from '@/lib/db/schema';
import { apiError, apiOk, isAuthFailure, requireUser } from '@/lib/server/api';
import { formatLocalDateKey, parseLocalDateKey } from '@/lib/nutritional-calculator/utils/dates';

export const runtime = 'nodejs';

function isDateKey(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function serializeEntry(row: typeof foodLogEntries.$inferSelect) {
  return {
    id: row.id,
    foodItem: row.foodItem,
    servingSize: row.servingSize,
    servingUnit: row.servingUnit,
    timestamp: row.timestamp,
    nutritionalValues: row.nutritionalValues,
    updatedAt: row.updatedAt,
  };
}

export async function GET(request: Request) {
  const authResult = await requireUser();
  if (isAuthFailure(authResult)) return authResult.error;

  const date = new URL(request.url).searchParams.get('date');
  if (!isDateKey(date)) {
    return apiError('VALIDATION_ERROR', 'A date query in YYYY-MM-DD format is required.', 400);
  }

  try {
    parseLocalDateKey(date);
  } catch {
    return apiError('VALIDATION_ERROR', 'Invalid date.', 400);
  }

  const rows = await getDb()
    .select()
    .from(foodLogEntries)
    .where(
      and(
        eq(foodLogEntries.userId, authResult.userId),
        eq(foodLogEntries.date, date),
        isNull(foodLogEntries.deletedAt)
      )
    );

  return apiOk({ date, entries: rows.map(serializeEntry) });
}

export async function PUT(request: Request) {
  const authResult = await requireUser();
  if (isAuthFailure(authResult)) return authResult.error;

  let body: { date?: string; entries?: Array<Record<string, unknown>> };
  try {
    body = await request.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Request body must be JSON.', 400);
  }

  if (!isDateKey(body.date || null) || !Array.isArray(body.entries)) {
    return apiError('VALIDATION_ERROR', 'date and entries are required.', 400);
  }

  const date = body.date as string;
  const db = getDb();
  const now = new Date();

  const existing = await db
    .select()
    .from(foodLogEntries)
    .where(and(eq(foodLogEntries.userId, authResult.userId), eq(foodLogEntries.date, date)));

  const incomingIds = new Set(
    body.entries
      .map((entry) => (typeof entry.id === 'string' ? entry.id : null))
      .filter((id): id is string => Boolean(id))
  );

  for (const row of existing) {
    if (!incomingIds.has(row.id) && !row.deletedAt) {
      await db
        .update(foodLogEntries)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(eq(foodLogEntries.id, row.id), eq(foodLogEntries.userId, authResult.userId)));
    }
  }

  for (const entry of body.entries) {
    if (typeof entry.id !== 'string' || !entry.foodItem || typeof entry.servingSize !== 'number') {
      return apiError('VALIDATION_ERROR', 'Each entry needs an id, foodItem, and servingSize.', 400);
    }

    const updatedAt = entry.updatedAt ? new Date(String(entry.updatedAt)) : now;
    const timestamp = entry.timestamp ? new Date(String(entry.timestamp)) : now;
    const current = existing.find((row) => row.id === entry.id);

    if (current && current.userId !== authResult.userId) {
      return apiError('FORBIDDEN', 'You cannot modify another user\'s food log.', 403);
    }

    if (current && current.updatedAt > updatedAt) {
      continue;
    }

    const values = {
      id: entry.id,
      userId: authResult.userId,
      date,
      foodItem: entry.foodItem,
      servingSize: entry.servingSize,
      servingUnit: typeof entry.servingUnit === 'string' ? entry.servingUnit : 'serving',
      timestamp,
      nutritionalValues: entry.nutritionalValues ?? {},
      updatedAt,
      deletedAt: null,
    };

    if (current) {
      await db
        .update(foodLogEntries)
        .set(values)
        .where(and(eq(foodLogEntries.id, entry.id), eq(foodLogEntries.userId, authResult.userId)));
    } else {
      await db.insert(foodLogEntries).values(values);
    }
  }

  const rows = await db
    .select()
    .from(foodLogEntries)
    .where(
      and(
        eq(foodLogEntries.userId, authResult.userId),
        eq(foodLogEntries.date, date),
        isNull(foodLogEntries.deletedAt)
      )
    );

  return apiOk({ date: date || formatLocalDateKey(new Date()), entries: rows.map(serializeEntry) });
}
