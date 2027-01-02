import { getAuth, isAuthConfigured } from '@/lib/auth';
import { apiError } from '@/lib/server/api';
import { toNextJsHandler } from 'better-auth/next-js';

export const runtime = 'nodejs';

async function handle(request: Request) {
  if (!isAuthConfigured()) {
    return apiError(
      'AUTH_NOT_CONFIGURED',
      'Accounts are not configured on this server. The app still works as a guest.',
      503
    );
  }

  const auth = getAuth();
  if (!auth) {
    return apiError('AUTH_NOT_CONFIGURED', 'Accounts are not configured on this server.', 503);
  }

  const handler = toNextJsHandler(auth);
  return request.method === 'GET' ? handler.GET(request) : handler.POST(request);
}

export const GET = handle;
export const POST = handle;
