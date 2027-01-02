/**
 * @jest-environment node
 */

jest.mock('../../../../lib/auth', () => ({
  isAuthConfigured: jest.fn(),
  getAuth: jest.fn(),
}));

jest.mock('../../../../lib/server/api', () => ({
  requireUser: jest.fn(),
  isAuthFailure: (result: { error?: unknown }) => Boolean(result && 'error' in result),
  apiOk: (data: unknown, status = 200) => Response.json(data, { status }),
}));

import { GET } from './route';
import { isAuthConfigured } from '../../../../lib/auth';
import { requireUser } from '../../../../lib/server/api';

describe('/api/account/status', () => {
  it('reports guest mode when accounts are not configured', async () => {
    (isAuthConfigured as jest.Mock).mockReturnValue(false);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ configured: false, user: null });
  });

  it('returns a null user for configured but signed-out visitors', async () => {
    (isAuthConfigured as jest.Mock).mockReturnValue(true);
    (requireUser as jest.Mock).mockResolvedValue({
      error: Response.json(
        { error: { code: 'UNAUTHENTICATED', message: 'Sign in is required for this action.' } },
        { status: 401 }
      ),
    });

    const response = await GET();
    const body = await response.json();

    expect(body).toEqual({ configured: true, user: null });
  });
});
