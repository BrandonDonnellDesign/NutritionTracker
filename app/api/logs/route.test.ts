/**
 * @jest-environment node
 */

jest.mock('../../../lib/auth', () => ({
  isAuthConfigured: jest.fn(),
  getAuth: jest.fn(),
}));

jest.mock('../../../lib/server/api', () => ({
  requireUser: jest.fn(),
  isAuthFailure: (result: { error?: unknown }) => Boolean(result && 'error' in result),
  apiError: (code: string, message: string, status: number) =>
    Response.json({ error: { code, message } }, { status }),
  apiOk: (data: unknown, status = 200) => Response.json(data, { status }),
}));

jest.mock('../../../lib/db', () => ({
  getDb: jest.fn(),
}));

import { GET, PUT } from './route';
import { requireUser } from '../../../lib/server/api';

const mockedRequireUser = requireUser as jest.MockedFunction<typeof requireUser>;

describe('/api/logs auth gating', () => {
  beforeEach(() => {
    mockedRequireUser.mockReset();
  });

  it('rejects unauthenticated reads', async () => {
    mockedRequireUser.mockResolvedValue({
      error: Response.json(
        { error: { code: 'UNAUTHENTICATED', message: 'Sign in is required for this action.' } },
        { status: 401 }
      ),
    } as never);

    const response = await GET(new Request('http://localhost:3000/api/logs?date=2024-01-15'));
    expect(response).toBeDefined();
    const body = await response!.json();

    expect(response!.status).toBe(401);
    expect(body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects writes when accounts are not configured', async () => {
    mockedRequireUser.mockResolvedValue({
      error: Response.json(
        { error: { code: 'AUTH_NOT_CONFIGURED', message: 'Accounts are not configured on this server.' } },
        { status: 503 }
      ),
    } as never);

    const response = await PUT(
      new Request('http://localhost:3000/api/logs', {
        method: 'PUT',
        body: JSON.stringify({ date: '2024-01-15', entries: [] }),
      })
    );
    expect(response).toBeDefined();
    const body = await response!.json();

    expect(response!.status).toBe(503);
    expect(body.error.code).toBe('AUTH_NOT_CONFIGURED');
  });

  it('rejects a missing date for an authenticated user', async () => {
    mockedRequireUser.mockResolvedValue({
      userId: 'user-1',
      session: { user: { id: 'user-1' } },
    } as never);

    const response = await GET(new Request('http://localhost:3000/api/logs'));
    expect(response).toBeDefined();
    const body = await response!.json();

    expect(response!.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });
});
