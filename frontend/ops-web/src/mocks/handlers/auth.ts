import { http, HttpResponse } from 'msw';

// Stub auth tokens — in Phase 2 these will be replaced by the real Identity service
const MOCK_USER = {
  id: 'usr-001',
  email: 'dispatcher@test.com',
  role: 'DISPATCHER',
  operator_id: 'test-operator',
  display_name: 'Alex Rivera',
};

export const authHandlers = [
  // POST /auth/token — exchange credentials for JWT
  http.post('/auth/token', async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string };
    if (body.email && body.password) {
      return HttpResponse.json({
        access_token: 'mock.jwt.test_token',
        token_type: 'Bearer',
        expires_in: 3600,
        user: MOCK_USER,
      });
    }
    return HttpResponse.json({ error: 'invalid_credentials' }, { status: 401 });
  }),

  // GET /auth/me — return current user from token
  http.get('/auth/me', () => {
    return HttpResponse.json(MOCK_USER);
  }),

  // POST /api/auth/logout
  http.post('/api/auth/logout', () => {
    return new HttpResponse(null, { status: 204 });
  }),
];
