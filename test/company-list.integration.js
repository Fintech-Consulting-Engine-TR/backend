import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { crmFixture } from './helpers.js';

const enabled = process.env.RUN_DB_TESTS === '1';

test('company list combines search, filters, sorting and pagination with a correct total', { skip: !enabled }, async t => {
  const { call, db, admin, addUser } = await crmFixture(t);
  const tag = randomUUID().slice(0, 8);
  // Emails sort the opposite way to names, so only sorting by name passes.
  const anna = await addUser('user', { name: 'Anna', email: `z-${tag}@example.invalid` });
  const boris = await addUser('user', { name: 'Boris', email: `a-${tag}@example.invalid` });
  const rows = [
    ['C', 'client', boris.id, '2026-01-10T00:00:00.000Z'],
    ['A', 'lead', anna.id, '2026-02-10T23:59:59.000Z'],
    ['D', 'client', null, '2026-02-11T00:00:00.000Z'],
    ['B', 'lost', anna.id, '2026-03-10T00:00:00.000Z'],
  ];
  for (const [letter, status, responsibleUserId, createdAt] of rows) {
    await db.company.create({
      data: { name: `${letter} ${tag}`, status, responsibleUserId, createdAt: new Date(createdAt), createdById: admin.id },
    });
  }
  const list = async query => {
    const { data } = await call(`/companies?search=${tag}&${query}`, { expect: 200 });
    return { letters: data.items.map(row => row.name[0]).join(''), total: data.total, items: data.items };
  };

  assert.equal((await list('')).letters, 'CADB');
  assert.equal((await list('order=desc')).letters, 'BDAC');
  assert.equal((await list('sort_by=name')).letters, 'ABCD');
  assert.equal((await list('sort_by=name&order=desc')).letters, 'DCBA');
  assert.equal((await list('sort_by=responsible')).letters, 'ABCD');
  assert.equal((await list('sort_by=responsible&order=desc')).letters, 'CABD');
  const page = await list('sort_by=name&limit=3&page=2');
  assert.deepEqual([page.letters, page.total], ['D', 4]);
  assert.deepEqual([(await list('page=9')).letters, (await list('page=9')).total], ['', 4]);
  assert.equal((await list('status=client&sort_by=name')).letters, 'CD');
  assert.equal((await list('status=client,lost&sort_by=name')).letters, 'BCD');
  assert.equal((await list('status=client&status=lost&sort_by=name')).letters, 'BCD');
  assert.equal((await list(`responsible_id=${anna.id}&sort_by=name`)).letters, 'AB');
  assert.equal((await list('responsible_id=none')).letters, 'D');
  assert.equal((await list('created_from=2026-02-10&created_to=2026-02-10')).letters, 'A');
  assert.equal((await list('created_from=2026-02-11')).letters, 'DB');
  const combined = await list(`status=lead,lost&responsible_id=${anna.id}&created_to=2026-03-10&sort_by=name&order=desc&limit=1`);
  assert.deepEqual([combined.letters, combined.total], ['B', 2]);
  assert.equal(combined.items[0].contactsCount, 0);

  for (const bad of ['limit=101', 'page=0', 'sort_by=id', 'order=up', 'status=new', 'responsible_id=me',
    'created_from=2026-2-1', 'created_from=2026-03-01&created_to=2026-02-01']) {
    await call(`/companies?${bad}`, { expect: 422 });
  }
});
