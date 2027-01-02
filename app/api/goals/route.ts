import { eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { nutritionGoals } from '@/lib/db/schema';
import { apiError, apiOk, isAuthFailure, requireUser } from '@/lib/server/api';

export const runtime = 'nodejs';

function isValidGoals(value: unknown): value is {
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  updatedAt?: string;
} {
  if (!value || typeof value !== 'object') return false;
  const goals = value as Record<string, unknown>;
  return ['calories', 'protein', 'carbohydrates', 'fat'].every(
    (key) => typeof goals[key] === 'number' && (goals[key] as number) > 0
  );
}

export async function GET() {
  const authResult = await requireUser();
  if (isAuthFailure(authResult)) return authResult.error;

  const rows = await getDb()
    .select()
    .from(nutritionGoals)
    .where(eq(nutritionGoals.userId, authResult.userId));

  if (!rows[0]) {
    return apiOk({ goals: null });
  }

  return apiOk({
    goals: {
      calories: rows[0].calories,
      protein: rows[0].protein,
      carbohydrates: rows[0].carbohydrates,
      fat: rows[0].fat,
      updatedAt: rows[0].updatedAt,
    },
  });
}

export async function PUT(request: Request) {
  const authResult = await requireUser();
  if (isAuthFailure(authResult)) return authResult.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Request body must be JSON.', 400);
  }

  if (!isValidGoals(body)) {
    return apiError('VALIDATION_ERROR', 'Goals must include positive calories and macros.', 400);
  }

  const now = body.updatedAt ? new Date(body.updatedAt) : new Date();
  const db = getDb();
  const existing = await db
    .select()
    .from(nutritionGoals)
    .where(eq(nutritionGoals.userId, authResult.userId));

  if (existing[0] && existing[0].updatedAt > now) {
    return apiOk({
      goals: {
        calories: existing[0].calories,
        protein: existing[0].protein,
        carbohydrates: existing[0].carbohydrates,
        fat: existing[0].fat,
        updatedAt: existing[0].updatedAt,
      },
    });
  }

  const values = {
    userId: authResult.userId,
    calories: body.calories,
    protein: body.protein,
    carbohydrates: body.carbohydrates,
    fat: body.fat,
    updatedAt: now,
  };

  if (existing[0]) {
    await db.update(nutritionGoals).set(values).where(eq(nutritionGoals.userId, authResult.userId));
  } else {
    await db.insert(nutritionGoals).values(values);
  }

  return apiOk({ goals: { ...body, updatedAt: now } });
}
