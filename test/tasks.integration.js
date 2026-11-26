import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { crmFixture } from './helpers.js';

const enabled = process.env.RUN_DB_TESTS === '1';

test('tasks: CRUD, my and company lists, separate status change', { skip: !enabled }, async t => {
  const { call, admin, user } = await crmFixture(t);
  const company = (await call('/companies', { method: 'POST', body: { name: 'Task co' }, expect: 201 })).data.id;
  const add = async (body, as = user) =>
    (await call('/tasks', { method: 'POST', as, body: { companyId: company, title: 'T', ...body }, expect: 201 })).data;

  const noDate = await add({});
  const later = await add({ dueDate: '2026-12-10' });
  const sooner = await add({ dueDate: '2026-12-01', responsibleUserId: admin.id });
  assert.deepEqual([noDate.status, noDate.responsibleUserId, noDate.createdById], ['todo', user.id, user.id]);
  assert.equal(later.dueDate, '2026-12-10');

  const mine = (await call('/tasks/my', { as: user, expect: 200 })).data;
  assert.deepEqual([mine.items.map(task => task.id), mine.total], [[later.id, noDate.id], 2]);
  const all = (await call(`/companies/${company}/tasks`, { expect: 200 })).data;
  assert.deepEqual(all.items.map(task => task.id), [sooner.id, later.id, noDate.id]);

  const done = await call(`/tasks/${later.id}/status`, { method: 'PATCH', as: user, body: { status: 'done' }, expect: 200 });
  assert.equal(done.data.status, 'done');
  assert.equal((await call('/tasks/my?status=done', { as: user })).data.total, 1);
  await call(`/tasks/${later.id}/status`, { method: 'PATCH', body: { status: 'archived' }, expect: 422 });
  await call(`/tasks/${later.id}`, { method: 'PATCH', body: { status: 'todo' }, expect: 422 });

  const edited = await call(`/tasks/${noDate.id}`, {
    method: 'PATCH', as: user, body: { title: 'New', description: 'Text', dueDate: '2027-01-02', responsibleUserId: admin.id }, expect: 200,
  });
  assert.deepEqual([edited.data.title, edited.data.dueDate, edited.data.responsibleUser.id], ['New', '2027-01-02', admin.id]);

  for (const body of [{ title: ' ' }, { dueDate: '2026-02-30' }, { responsibleUserId: randomUUID() }, { createdById: admin.id }]) {
    await call('/tasks', { method: 'POST', body: { companyId: company, title: 'T', ...body }, expect: 422 });
  }
  await call('/tasks', { method: 'POST', body: { title: 'T' }, expect: 422 });
  await call('/tasks', { method: 'POST', body: { title: 'T', companyId: randomUUID() }, expect: 404 });
  await call(`/companies/${randomUUID()}/tasks`, { expect: 404 });
  await call('/tasks/my', { as: null, expect: 401 });
  await call(`/tasks/${sooner.id}`, { method: 'DELETE', expect: 204 });
  await call(`/tasks/${sooner.id}`, { expect: 404 });
  await call(`/tasks/${sooner.id}/status`, { method: 'PATCH', body: { status: 'done' }, expect: 404 });
});
