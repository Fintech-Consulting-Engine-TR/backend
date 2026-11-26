import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { crmFixture } from './helpers.js';

const enabled = process.env.RUN_DB_TESTS === '1';
const unique = label => `${label} ${randomUUID()}`;

test('custom columns: admin manages every type, users only read', { skip: !enabled }, async t => {
  const { call, user } = await crmFixture(t);
  for (const type of ['text', 'number', 'date', 'status']) {
    const body = { name: unique(type), type, ...(type === 'status' && { options: ['SMB', 'Enterprise'] }) };
    const created = await call('/custom-columns', { method: 'POST', body, expect: 201 });
    assert.equal(created.data.type, type);
    await call('/custom-columns', { method: 'POST', body, expect: 409 });
    await call('/custom-columns', { method: 'POST', body: { ...body, name: body.name.toUpperCase() }, expect: 409 });
  }
  assert.ok((await call('/custom-columns', { as: user, expect: 200 })).data.length >= 4);
  await call('/custom-columns', { as: null, expect: 401 });
  await call('/custom-columns', { method: 'POST', as: user, body: { name: unique('no'), type: 'text' }, expect: 403 });
  await call(`/custom-columns/${randomUUID()}`, { method: 'PATCH', as: user, body: { name: 'x' }, expect: 403 });
  await call(`/custom-columns/${randomUUID()}`, { method: 'DELETE', as: user, expect: 403 });
  await call(`/custom-columns/${randomUUID()}`, { method: 'DELETE', expect: 404 });
  for (const body of [
    { name: 'x', type: 'status' }, { name: 'x', type: 'text', options: ['a'] },
    { name: 'x', type: 'file' }, { name: ' ', type: 'text' }, { name: 'x', type: 'status', options: ['a', 'A'] },
  ]) await call('/custom-columns', { method: 'POST', body, expect: 422 });
});

test('custom columns: type is immutable and delete cleans company values', { skip: !enabled }, async t => {
  const { call, db } = await crmFixture(t);
  const column = (await call('/custom-columns', { method: 'POST', body: { name: unique('Segment'), type: 'status', options: ['A', 'B'] }, expect: 201 })).data;
  const path = `/custom-columns/${column.id}`;
  const rejected = await call(path, { method: 'PATCH', body: { type: 'text' }, expect: 422 });
  assert.equal(rejected.error.code, 'COLUMN_TYPE_IMMUTABLE');
  const renamed = await call(path, { method: 'PATCH', body: { name: unique('Renamed'), type: 'status', position: 7 }, expect: 200 });
  assert.equal(renamed.data.position, 7);

  const company = await db.company.create({ data: { name: unique('Cleanup'), custom: { [column.id]: 'A', legacy: 'kept' } } });
  try {
    const inUse = await call(path, { method: 'PATCH', body: { options: ['B'] }, expect: 422 });
    assert.equal(inUse.error.code, 'OPTION_IN_USE');
    await call(path, { method: 'PATCH', body: { options: ['A', 'C'] }, expect: 200 });
    await call(path, { method: 'DELETE', expect: 204 });
    assert.deepEqual((await db.company.findUnique({ where: { id: company.id } })).custom, { legacy: 'kept' });
  } finally {
    await db.company.delete({ where: { id: company.id } });
  }
});

test('company custom values are validated, stored, merged and returned', { skip: !enabled }, async t => {
  const { call, user } = await crmFixture(t);
  const column = async (type, extra) => (await call('/custom-columns', { method: 'POST', body: { name: unique(type), type, ...extra }, expect: 201 })).data.id;
  const text = await column('text');
  const number = await column('number');
  const date = await column('date');
  const status = await column('status', { options: ['A', 'B'] });
  const custom = { [text]: 'hello', [number]: 12.5, [date]: '2026-11-26', [status]: 'A' };

  const created = await call('/companies', { method: 'POST', as: user, body: { name: unique('Values'), custom }, expect: 201 });
  assert.deepEqual(created.data.custom, custom);
  const path = `/companies/${created.data.id}`;
  const updated = await call(path, { method: 'PATCH', body: { custom: { [number]: 3, [text]: null } }, expect: 200 });
  assert.deepEqual(updated.data.custom, { [number]: 3, [date]: '2026-11-26', [status]: 'A' });

  for (const bad of [{ [number]: '3' }, { [date]: '2026-13-01' }, { [status]: 'C' }, { [text]: 1 }, { [randomUUID()]: 'x' }, { region: 'UA' }]) {
    const key = Object.keys(bad)[0];
    const patch = await call(path, { method: 'PATCH', body: { name: 'Must not change', custom: bad }, expect: 422 });
    assert.equal(patch.error.details[0].path, `custom.${key}`);
    await call('/companies', { method: 'POST', body: { name: unique('Bad'), custom: bad }, expect: 422 });
  }
  const after = (await call(path, { expect: 200 })).data;
  assert.equal(after.name, created.data.name);
  assert.deepEqual(after.custom, updated.data.custom);
  await call(`/custom-columns/${number}`, { method: 'DELETE', expect: 204 });
  assert.deepEqual((await call(path)).data.custom, { [date]: '2026-11-26', [status]: 'A' });
});
