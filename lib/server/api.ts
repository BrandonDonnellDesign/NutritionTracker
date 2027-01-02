import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { getAuth, isAuthConfigured } from '@/lib/auth';

export type ApiErrorCode =
  | 'AUTH_NOT_CONFIGURED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'SERVER_ERROR';

export function apiError(code: ApiErrorCode, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export function apiOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export type AuthSuccess = {
  userId: string;
  session: NonNullable<Awaited<ReturnType<NonNullable<ReturnType<typeof getAuth>>['api']['getSession']>>>;
};

export type AuthFailure = {
  error: NextResponse;
};

export async function requireUser(): Promise<AuthSuccess | AuthFailure> {
  if (!isAuthConfigured()) {
    return {
      error: apiError(
        'AUTH_NOT_CONFIGURED',
        'Accounts are not configured on this server. The app still works as a guest.',
        503
      ),
    };
  }

  const auth = getAuth();
  if (!auth) {
    return {
      error: apiError('AUTH_NOT_CONFIGURED', 'Accounts are not configured on this server.', 503),
    };
  }

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return {
      error: apiError('UNAUTHENTICATED', 'Sign in is required for this action.', 401),
    };
  }

  return { userId: session.user.id, session };
}

export function isAuthFailure(result: AuthSuccess | AuthFailure): result is AuthFailure {
  return 'error' in result;
}
