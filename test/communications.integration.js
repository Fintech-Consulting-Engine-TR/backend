import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { crmFixture } from './helpers.js';

const enabled = process.env.RUN_DB_TESTS === '1';

test('communications: CRUD, newest-first pagination, pair check and rights', { skip: !enabled }, async t => {
  const { call, admin, user, addUser } = await crmFixture(t);
  const other = await addUser('user');
  const company = async name => (await call('/companies', { method: 'POST', body: { name }, expect: 201 })).data.id;
  const a = await company('Comm A');
  const b = await company('Comm B');
  const contact = (await call('/contacts', { method: 'POST', body: { firstName: 'A', lastName: 'B', companyId: a }, expect: 201 })).data;
  const foreign = (await call('/contacts', { method: 'POST', body: { firstName: 'C', lastName: 'D', companyId: b }, expect: 201 })).data;

  const add = async (body, expect = 201) =>
    call('/communications', { method: 'POST', as: user, body: { type: 'note', text: 'x', companyId: a, ...body }, expect });
  const old = (await add({ type: 'call', occurredAt: '2026-01-01', contactId: contact.id })).data;
  const recent = (await add({ type: 'email', occurredAt: '2026-03-01T10:00:00+02:00' })).data;
  const middle = (await add({ type: 'meeting', occurredAt: '2026-02-01T00:00:00Z', contactId: contact.id })).data;
  assert.equal(old.authorId, user.id);
  assert.equal(recent.occurredAt, '2026-03-01T08:00:00.000Z');

  const history = (await call(`/companies/${a}/communications`, { expect: 200 })).data;
  assert.deepEqual(history.items.map(item => item.id), [recent.id, middle.id, old.id]);
  assert.equal(history.total, 3);
  const second = (await call(`/companies/${a}/communications?limit=2&page=2`)).data;
  assert.deepEqual([second.items.map(item => item.id), second.total], [[old.id], 3]);
  const byContact = (await call(`/contacts/${contact.id}/communications`, { expect: 200 })).data;
  assert.deepEqual(byContact.items.map(item => item.id), [middle.id, old.id]);

  for (const contactId of [foreign.id, randomUUID()]) {
    assert.equal((await add({ contactId }, 422)).error.code, 'INVALID_CONTACT');
    await call(`/communications/${old.id}`, { method: 'PATCH', as: user, body: { contactId }, expect: 422 });
  }
  await add({ companyId: randomUUID() }, 404);
  await add({ type: 'sms' }, 422);
  await add({ text: ' ' }, 422);
  await add({ occurredAt: 'yesterday' }, 422);
  await add({ authorId: admin.id }, 422);
  await call(`/communications/${old.id}`, { method: 'PATCH', as: user, body: { companyId: b }, expect: 422 });
  await call(`/companies/${randomUUID()}/communications`, { expect: 404 });
  await call(`/contacts/${randomUUID()}/communications`, { expect: 404 });
  await call(`/communications/${old.id}`, { as: null, expect: 401 });

  const path = `/communications/${old.id}`;
  await call(path, { method: 'PATCH', as: other, body: { text: 'no' }, expect: 403 });
  await call(path, { method: 'DELETE', as: other, expect: 403 });
  assert.equal((await call(path, { method: 'PATCH', as: user, body: { text: 'by author', contactId: null }, expect: 200 })).data.contactId, null);
  assert.equal((await call(path, { method: 'PATCH', as: admin, body: { text: 'by admin' }, expect: 200 })).data.authorId, user.id);
  await call(path, { method: 'DELETE', as: user, expect: 204 });
  await call(path, { expect: 404 });
  await call(`/communications/${middle.id}`, { method: 'DELETE', as: admin, expect: 204 });
  // Deleting a contact keeps the company history.
  await call(`/communications/${recent.id}`, { method: 'PATCH', as: user, body: { contactId: contact.id }, expect: 200 });
  await call(`/contacts/${contact.id}`, { method: 'DELETE', expect: 204 });
  assert.equal((await call(`/communications/${recent.id}`, { expect: 200 })).data.contactId, null);
});
