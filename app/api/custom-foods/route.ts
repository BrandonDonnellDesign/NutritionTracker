import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { customFoods } from '@/lib/db/schema';
import { apiError, apiOk, isAuthFailure, requireUser } from '@/lib/server/api';
import { validateCustomFood } from '@/lib/nutritional-calculator/utils/validation';
import { FoodItem } from '@/lib/nutritional-calculator/types';

export const runtime = 'nodejs';

export async function GET() {
  const authResult = await requireUser();
  if (isAuthFailure(authResult)) return authResult.error;

  const rows = await getDb()
    .select()
    .from(customFoods)
    .where(and(eq(customFoods.userId, authResult.userId), isNull(customFoods.deletedAt)));

  return apiOk({
    foods: rows.map((row) => ({ ...(row.food as FoodItem), updatedAt: row.updatedAt })),
  });
}

export async function POST(request: Request) {
  const authResult = await requireUser();
  if (isAuthFailure(authResult)) return authResult.error;

  let food: FoodItem;
  try {
    food = await request.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Request body must be JSON.', 400);
  }

  const validation = validateCustomFood(food);
  if (!validation.isValid) {
    return apiError('VALIDATION_ERROR', validation.errors.join(' '), 400);
  }

  const now = new Date();
  const saved: FoodItem = {
    ...food,
    id: food.id?.trim() || `custom-${Date.now()}`,
    name: food.name.trim(),
    isCustom: true,
    updatedAt: now.toISOString(),
  };

  const db = getDb();
  const existing = await db
    .select()
    .from(customFoods)
    .where(and(eq(customFoods.id, saved.id), eq(customFoods.userId, authResult.userId)));

  if (existing[0] && existing[0].updatedAt > now) {
    return apiOk({ food: existing[0].food });
  }

  if (existing[0]) {
    await db
      .update(customFoods)
      .set({ food: saved, updatedAt: now, deletedAt: null })
      .where(and(eq(customFoods.id, saved.id), eq(customFoods.userId, authResult.userId)));
  } else {
    const conflict = await db.select().from(customFoods).where(eq(customFoods.id, saved.id));
    if (conflict[0] && conflict[0].userId !== authResult.userId) {
      return apiError('VALIDATION_ERROR', 'That custom food id is already in use.', 409);
    }
    await db.insert(customFoods).values({
      id: saved.id,
      userId: authResult.userId,
      food: saved,
      updatedAt: now,
    });
  }

  return apiOk({ food: saved });
}

export async function DELETE(request: Request) {
  const authResult = await requireUser();
  if (isAuthFailure(authResult)) return authResult.error;

  const id = new URL(request.url).searchParams.get('id');
  if (!id) {
    return apiError('VALIDATION_ERROR', 'A custom food id is required.', 400);
  }

  const now = new Date();
  await getDb()
    .update(customFoods)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(customFoods.id, id), eq(customFoods.userId, authResult.userId)));

  return apiOk({ deleted: true });
}
