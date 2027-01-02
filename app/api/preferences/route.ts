import { eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { userPreferences } from '@/lib/db/schema';
import { apiError, apiOk, isAuthFailure, requireUser } from '@/lib/server/api';

export const runtime = 'nodejs';

export async function GET() {
  const authResult = await requireUser();
  if (isAuthFailure(authResult)) return authResult.error;

  const rows = await getDb()
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, authResult.userId));

  if (!rows[0]) {
    return apiOk({ preferences: null });
  }

  return apiOk({
    preferences: {
      units: rows[0].units,
      theme: rows[0].theme,
      updatedAt: rows[0].updatedAt,
    },
  });
}

export async function PUT(request: Request) {
  const authResult = await requireUser();
  if (isAuthFailure(authResult)) return authResult.error;

  let body: { units?: unknown; theme?: string; updatedAt?: string };
  try {
    body = await request.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Request body must be JSON.', 400);
  }

  if (!body.units || typeof body.units !== 'object') {
    return apiError('VALIDATION_ERROR', 'Unit preferences are required.', 400);
  }

  const now = body.updatedAt ? new Date(body.updatedAt) : new Date();
  const db = getDb();
  const existing = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, authResult.userId));

  if (existing[0] && existing[0].updatedAt > now) {
    return apiOk({
      preferences: {
        units: existing[0].units,
        theme: existing[0].theme,
        updatedAt: existing[0].updatedAt,
      },
    });
  }

  const values = {
    userId: authResult.userId,
    units: body.units,
    theme: body.theme ?? existing[0]?.theme ?? null,
    updatedAt: now,
  };

  if (existing[0]) {
    await db.update(userPreferences).set(values).where(eq(userPreferences.userId, authResult.userId));
  } else {
    await db.insert(userPreferences).values(values);
  }

  return apiOk({ preferences: { units: values.units, theme: values.theme, updatedAt: now } });
}
