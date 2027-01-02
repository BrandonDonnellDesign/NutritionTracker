import { isAuthConfigured } from '@/lib/auth';
import { requireUser, apiOk, isAuthFailure } from '@/lib/server/api';

export const runtime = 'nodejs';

export async function GET() {
  if (!isAuthConfigured()) {
    return apiOk({ configured: false, user: null });
  }

  const authResult = await requireUser();
  if (isAuthFailure(authResult)) {
    return apiOk({ configured: true, user: null });
  }

  return apiOk({
    configured: true,
    user: {
      id: authResult.session.user.id,
      email: authResult.session.user.email,
      name: authResult.session.user.name,
    },
  });
}
