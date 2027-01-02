import { and, eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { customFoods, foodLogEntries, nutritionGoals, userPreferences } from '@/lib/db/schema';
import { apiError, apiOk, isAuthFailure, requireUser } from '@/lib/server/api';
import { mergeByLastWriteWins } from '@/lib/sync/merge';
import { FoodItem, LogEntry } from '@/lib/nutritional-calculator/types';

export const runtime = 'nodejs';

interface ImportBody {
  logs?: Record<string, LogEntry[]>;
  customFoods?: FoodItem[];
  goals?: {
    calories: number;
    protein: number;
    carbohydrates: number;
    fat: number;
    updatedAt?: string;
  } | null;
  preferences?: {
    units: unknown;
    theme?: string | null;
    updatedAt?: string;
  } | null;
}

export async function POST(request: Request) {
  const authResult = await requireUser();
  if (isAuthFailure(authResult)) return authResult.error;

  let body: ImportBody;
  try {
    body = await request.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Request body must be JSON.', 400);
  }

  const db = getDb();
  const userId = authResult.userId;
  const now = new Date();

  if (body.logs && typeof body.logs === 'object') {
    for (const [date, entries] of Object.entries(body.logs)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(entries)) {
        return apiError('VALIDATION_ERROR', 'Each log must use a YYYY-MM-DD date key.', 400);
      }

      const existing = await db
        .select()
        .from(foodLogEntries)
        .where(and(eq(foodLogEntries.userId, userId), eq(foodLogEntries.date, date)));

      const remoteEntries = existing.map((row) => ({
        id: row.id,
        foodItem: row.foodItem as FoodItem,
        servingSize: row.servingSize,
        servingUnit: row.servingUnit,
        timestamp: row.timestamp,
        nutritionalValues: row.nutritionalValues as LogEntry['nutritionalValues'],
        updatedAt: row.updatedAt,
        deletedAt: row.deletedAt,
      }));

      const merged = mergeByLastWriteWins(
        entries.map((entry) => ({
          ...entry,
          updatedAt: (entry as LogEntry & { updatedAt?: string }).updatedAt || entry.timestamp,
        })),
        remoteEntries.map((entry) => ({
          ...entry,
          updatedAt: entry.updatedAt || entry.timestamp,
        }))
      );

      for (const entry of merged) {
        const current = existing.find((row) => row.id === entry.id);
        const updatedAt = new Date(
          (entry as LogEntry & { updatedAt?: string | Date }).updatedAt || entry.timestamp || now
        );
        const values = {
          id: entry.id,
          userId,
          date,
          foodItem: entry.foodItem,
          servingSize: entry.servingSize,
          servingUnit: entry.servingUnit,
          timestamp: new Date(entry.timestamp),
          nutritionalValues: entry.nutritionalValues,
          updatedAt,
          deletedAt: null,
        };

        if (current) {
          await db
            .update(foodLogEntries)
            .set(values)
            .where(and(eq(foodLogEntries.id, entry.id), eq(foodLogEntries.userId, userId)));
        } else {
          await db.insert(foodLogEntries).values(values);
        }
      }
    }
  }

  if (Array.isArray(body.customFoods)) {
    for (const food of body.customFoods) {
      if (!food?.id) continue;
      const existing = await db
        .select()
        .from(customFoods)
        .where(and(eq(customFoods.id, food.id), eq(customFoods.userId, userId)));
      const updatedAt = food.updatedAt ? new Date(food.updatedAt) : now;

      if (existing[0] && existing[0].updatedAt > updatedAt) {
        continue;
      }

      if (existing[0]) {
        await db
          .update(customFoods)
          .set({ food, updatedAt, deletedAt: null })
          .where(and(eq(customFoods.id, food.id), eq(customFoods.userId, userId)));
      } else {
        await db.insert(customFoods).values({
          id: food.id,
          userId,
          food,
          updatedAt,
        });
      }
    }
  }

  if (body.goals) {
    const existing = await db.select().from(nutritionGoals).where(eq(nutritionGoals.userId, userId));
    const updatedAt = body.goals.updatedAt ? new Date(body.goals.updatedAt) : now;
    if (!existing[0] || existing[0].updatedAt <= updatedAt) {
      const values = {
        userId,
        calories: body.goals.calories,
        protein: body.goals.protein,
        carbohydrates: body.goals.carbohydrates,
        fat: body.goals.fat,
        updatedAt,
      };
      if (existing[0]) {
        await db.update(nutritionGoals).set(values).where(eq(nutritionGoals.userId, userId));
      } else {
        await db.insert(nutritionGoals).values(values);
      }
    }
  }

  if (body.preferences?.units) {
    const existing = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId));
    const updatedAt = body.preferences.updatedAt ? new Date(body.preferences.updatedAt) : now;
    if (!existing[0] || existing[0].updatedAt <= updatedAt) {
      const values = {
        userId,
        units: body.preferences.units,
        theme: body.preferences.theme ?? null,
        updatedAt,
      };
      if (existing[0]) {
        await db.update(userPreferences).set(values).where(eq(userPreferences.userId, userId));
      } else {
        await db.insert(userPreferences).values(values);
      }
    }
  }

  return apiOk({ imported: true });
}
