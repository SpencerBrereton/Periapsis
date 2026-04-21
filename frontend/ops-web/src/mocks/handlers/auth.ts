import { http, HttpResponse } from 'msw';

// Stub auth tokens — in Phase 2 these will be replaced by the real Identity service
const MOCK_USER = {
  id: 'usr-001',
  email: 'dispatcher@test.com',
  role: 'DISPATCHER',
  operator_id: 'op-001',
};

export const authHandlers = [
  // POST /api/auth/token — exchange credentials for JWT
  http.post('/api/auth/token', async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string };
    if (body.email && body.password) {
      return HttpResponse.json({
        access_token: 'mock.jwt.access_token',
        token_type: 'Bearer',
        expires_in: 3600,
        user: MOCK_USER,
      });
    }
    return HttpResponse.json({ error: 'invalid_credentials' }, { status: 401 });
  }),

  // GET /api/auth/me — return current user from token
  http.get('/api/auth/me', () => {
    return HttpResponse.json(MOCK_USER);
  }),

  // POST /api/auth/refresh
  http.post('/api/auth/refresh', () => {
    return HttpResponse.json({
      access_token: 'mock.jwt.refreshed_token',
      token_type: 'Bearer',
      expires_in: 3600,
    });
  }),

  // POST /api/auth/logout
  http.post('/api/auth/logout', () => {
    return new HttpResponse(null, { status: 204 });
  }),
];
