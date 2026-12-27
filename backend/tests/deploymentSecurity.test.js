import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { env, validateSecurityConfig } from '../src/config/env.js';
import { createRateLimiter } from '../src/middleware/rateLimit.js';
import { resolveUploadsDir } from '../src/modules/resume/service.js';

describe('Deployment & security configuration', () => {
  it('rejects weak, missing, or placeholder JWT_SECRET in production', () => {
    assert.throws(
      () => validateSecurityConfig({ isProduction: true, jwtSecret: '' }),
      /at least 32 characters/i
    );
    assert.throws(
      () => validateSecurityConfig({ isProduction: true, jwtSecret: 'short-secret' }),
      /at least 32 characters/i
    );
    assert.throws(
      () =>
        validateSecurityConfig({
          isProduction: true,
          jwtSecret: 'replace-with-a-strong-random-secret',
        }),
      /at least 32 characters/i
    );
    assert.doesNotThrow(() =>
      validateSecurityConfig({
        isProduction: true,
        jwtSecret: 'a-very-strong-random-production-secret-key-64-chars-long!!',
      })
    );
  });

  it('enforces CORS strictly from FRONTEND_URL', async () => {
    const app = createApp({ frontendUrl: 'https://app.example.com' });
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();

    try {
      const allowed = await fetch(`http://127.0.0.1:${port}/api/health`, {
        headers: { Origin: 'https://app.example.com' },
      });
      assert.equal(allowed.status, 200);
      assert.equal(
        allowed.headers.get('access-control-allow-origin'),
        'https://app.example.com'
      );

      const blocked = await fetch(`http://127.0.0.1:${port}/api/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.equal(blocked.status, 403);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rate limits requests beyond max with 429 and Retry-After', () => {
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const limiter = createRateLimiter({ windowMs: 60000, max: 2, message: 'Slow down' });
      const makeRes = () => {
        const headers = {};
        return {
          statusCode: 200,
          body: null,
          setHeader: (k, v) => {
            headers[k] = v;
          },
          status(code) {
            this.statusCode = code;
            return this;
          },
          json(obj) {
            this.body = obj;
            return this;
          },
          headers,
        };
      };

      const req = { ip: '1.2.3.4', baseUrl: '/api/auth', path: '/login', headers: {} };
      let nextCalls = 0;

      limiter(req, makeRes(), () => {
        nextCalls += 1;
      });
      limiter(req, makeRes(), () => {
        nextCalls += 1;
      });
      const res3 = makeRes();
      limiter(req, res3, () => {
        nextCalls += 1;
      });

      assert.equal(nextCalls, 2);
      assert.equal(res3.statusCode, 429);
      assert.equal(res3.body.error, 'Slow down');
      assert.ok(Number(res3.headers['Retry-After']) >= 1);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
    }
  });

  it('uses configurable UPLOADS_DIR when set', () => {
    const prev = env.uploadsDir;
    env.uploadsDir = '/tmp/custom-uploads';
    try {
      assert.equal(resolveUploadsDir(), path.resolve('/tmp/custom-uploads'));
    } finally {
      env.uploadsDir = prev;
    }
  });
});
