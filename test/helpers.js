import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDatabase } from '../src/database/client.js';
import { startServer } from '../src/server.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { signToken } from '../src/modules/auth/middleware.js';
import { loadConfig } from '../src/config/env.js';

const secret = 'integration-test-secret-32-characters';
const logger = { info() {}, warn() {}, error() {} };

// A real server on PostgreSQL with one admin and one regular user. Everything created is removed.
export async function crmFixture(t) {
  assert.ok(process.env.DATABASE_URL, 'Use a dedicated test database');
  const database = createDatabase(process.env.DATABASE_URL);
  await database.connect();
  const db = database.client;
  const users = [];
  const companies = new Set();
  const columns = new Set();
  let running;
  t.after(async () => {
    await running?.stop();
    try {
      const authored = await db.company.findMany({ where: { createdById: { in: users } }, select: { id: true } });
      const ids = [...new Set([...companies, ...authored.map(row => row.id)])];
      await db.contact.deleteMany({ where: { companyId: { in: ids } } });
      await db.company.deleteMany({ where: { id: { in: ids } } });
      await db.customColumnDefinition.deleteMany({ where: { id: { in: [...columns] } } });
      await db.user.deleteMany({ where: { id: { in: users } } });
    } finally { await database.disconnect(); }
  });

  async function addUser(role = 'user', extra = {}) {
    const user = await db.user.create({
      data: { email: `${randomUUID()}@example.invalid`, role, password_hash: hashPassword('password123'), ...extra },
    });
    users.push(user.id);
    return { ...user, token: signToken(user, secret) };
  }
  const admin = await addUser('admin');
  const user = await addUser('user');
  running = await startServer({
    config: loadConfig({ DATABASE_URL: process.env.DATABASE_URL, PORT: '0', JWT_SECRET: secret }), logger,
  });
  const base = `http://127.0.0.1:${running.server.address().port}/api/v1`;

  async function call(path, { method = 'GET', body, form, as = admin, expect } = {}) {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(!form && { 'Content-Type': 'application/json' }),
        ...(as && { Authorization: `Bearer ${as.token}` }),
      },
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    const result = response.status === 204 ? null : await response.json();
    if (method === 'POST' && path === '/companies' && result?.data?.id) companies.add(result.data.id);
    if (method === 'POST' && path === '/custom-columns' && result?.data?.id) columns.add(result.data.id);
    if (expect) assert.equal(response.status, expect, `${method} ${path}: ${JSON.stringify(result)}`);
    return { status: response.status, body: result, data: result?.data, error: result?.error };
  }
  return { db, call, addUser, admin, user };
}
