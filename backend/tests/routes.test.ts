import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/server';

const app = createApp();

describe('Backend Route Protection & Fallbacks', () => {
  it('blocks unauthenticated access to protected routes with 401', async () => {
    const res = await request(app).get('/api/employees');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('blocks unauthenticated biometric registration with 401', async () => {
    const res = await request(app)
      .post('/api/biometrics/register')
      .send({ empId: 'EMP-001', images: ['img'] });
    expect(res.status).toBe(401);
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});
