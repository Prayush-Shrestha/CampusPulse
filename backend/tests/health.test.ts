import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';

describe('CampusPulse API scaffold', () => {
  it('returns a success envelope from GET /health', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: 'CampusPulse API is healthy',
    });
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.environment).toBe('test');
  });

  it('returns API metadata from GET /api/v1', async () => {
    const response = await request(app).get('/api/v1');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: {
        name: 'CampusPulse API',
        version: 'v1',
      },
    });
  });

  it('returns the standard 404 envelope for unknown routes', async () => {
    const response = await request(app).get('/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.errors).toEqual([]);
    expect(response.body.message).toContain('not found');
  });

  it('returns a 400 envelope for malformed JSON', async () => {
    const response = await request(app)
      .post('/api/v1')
      .set('Content-Type', 'application/json')
      .send('{"broken"');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      message: 'Invalid JSON payload',
    });
  });

  it('sets Helmet security headers', async () => {
    const response = await request(app).get('/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  it('allows the configured frontend origin with credentials', async () => {
    const response = await request(app)
      .get('/health')
      .set('Origin', 'http://localhost:3000');

    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('rejects disallowed CORS origins', async () => {
    const response = await request(app)
      .get('/health')
      .set('Origin', 'https://untrusted.example');

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      success: false,
      message: 'Origin is not allowed by CORS',
    });
  });
});
