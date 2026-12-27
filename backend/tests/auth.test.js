import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';

async function request(app, method, path, { body, token } = {}) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

describe('Auth module (mocked DB)', () => {
  const originalJwtSecret = env.jwtSecret;
  let usersStore;

  beforeEach(() => {
    env.jwtSecret = 'unit-test-jwt-secret';
    usersStore = [];

    Object.defineProperty(prisma, 'user', {
      configurable: true,
      value: {
        findUnique: async ({ where }) => {
          if (where.email) {
            return usersStore.find((u) => u.email === where.email) || null;
          }
          if (where.id) {
            return usersStore.find((u) => u.id === where.id) || null;
          }
          return null;
        },
        create: async ({ data }) => {
          const created = {
            id: usersStore.length + 1,
            name: data.name,
            email: data.email,
            password: data.password,
            role: data.role,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          usersStore.push(created);
          return {
            id: created.id,
            name: created.name,
            email: created.email,
            role: created.role,
            createdAt: created.createdAt,
          };
        },
      },
    });
  });

  afterEach(() => {
    delete prisma.user;
    mock.restoreAll();
    env.jwtSecret = originalJwtSecret;
  });

  it('registers a new user as candidate only, even if role="admin" is sent', async () => {
    const app = createApp();
    const { status, data } = await request(app, 'POST', '/api/auth/register', {
      body: {
        name: 'Test Candidate',
        email: 'candidate@example.com',
        password: 'Password123!',
        role: 'admin',
      },
    });

    assert.equal(status, 201);
    assert.equal(data.role, 'candidate');
    assert.equal(data.user.role, 'candidate');
    assert.ok(data.token);
    assert.equal(usersStore[0].role, 'candidate');
  });

  it('rejects duplicate email registration with 409', async () => {
    const app = createApp();
    await request(app, 'POST', '/api/auth/register', {
      body: { name: 'First', email: 'dup@example.com', password: 'Password123!' },
    });

    const { status, data } = await request(app, 'POST', '/api/auth/register', {
      body: { name: 'Second', email: 'dup@example.com', password: 'Password123!' },
    });

    assert.equal(status, 409);
    assert.match(data.error, /already exists/i);
  });

  it('logs in valid user and rejects invalid password', async () => {
    const hashedPassword = await bcrypt.hash('Secret123!', 10);
    usersStore.push({
      id: 10,
      name: 'Admin User',
      email: 'admin@test.local',
      password: hashedPassword,
      role: 'admin',
      createdAt: new Date(),
    });

    const app = createApp();
    const ok = await request(app, 'POST', '/api/auth/login', {
      body: { email: 'admin@test.local', password: 'Secret123!' },
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.role, 'admin');
    assert.ok(ok.data.token);

    const bad = await request(app, 'POST', '/api/auth/login', {
      body: { email: 'admin@test.local', password: 'WrongPassword' },
    });
    assert.equal(bad.status, 401);
  });

  it('enforces auth on /api/auth/me and returns current user with valid token', async () => {
    const app = createApp();
    const unauth = await request(app, 'GET', '/api/auth/me');
    assert.equal(unauth.status, 401);

    const reg = await request(app, 'POST', '/api/auth/register', {
      body: { name: 'Me User', email: 'me@example.com', password: 'Password123!' },
    });

    const me = await request(app, 'GET', '/api/auth/me', { token: reg.data.token });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'me@example.com');
    assert.equal(me.data.user.role, 'candidate');
  });
});
