import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { crmFixture } from './helpers.js';

const enabled = process.env.RUN_DB_TESTS === '1';

function form(csv, mapping) {
  const data = new FormData();
  data.append('file', new Blob([csv], { type: 'text/csv' }), 'companies.csv');
  if (mapping !== undefined) data.append('mapping', typeof mapping === 'string' ? mapping : JSON.stringify(mapping));
  return data;
}

test('CSV import reports added, duplicate and broken rows', { skip: !enabled }, async t => {
  const { call, db, user, admin } = await crmFixture(t);
  const tag = randomUUID().slice(0, 8);
  const column = async (type, extra) =>
    (await call('/custom-columns', { method: 'POST', body: { name: `${type} ${tag}`, type, ...extra }, expect: 201 })).data.id;
  const number = await column('number');
  const date = await column('date');
  const status = await column('status', { options: ['SMB', 'Big'] });
  await call('/companies', { method: 'POST', body: { name: `Альфа ${tag}` }, expect: 201 });

  const lines = [
    `Назва;Статус;number ${tag};Дата;status ${tag};Відповідальний;Зайве`,
    `"Бета; ${tag}";Клієнт;12,5;2026-01-31;SMB;${admin.email};x`, // 2 added
    `АЛЬФА ${tag};;;;;;`, // 3 exists, different case
    `Гамма ${tag};client;abc;;;;`, // 4 bad number
    `Дельта ${tag};;;31.01.2026;;;`, // 5 bad date
    `Епсилон ${tag};;;;Medium;;`, // 6 bad option
    `;lead;1;;;;`, // 7 no name
    `Зета ${tag};;;`, // 8 wrong number of values
    '', // 9 blank, ignored
    `бета; ${tag}`, // 10 wrong number of values
    `"бета; ${tag}";;;;;;`, // 11 duplicate inside the file
    `Ета ${tag};unknown;;;;nobody@example.invalid;`, // 12 bad status and user
    `Тета ${tag};;;;;;`, // 13 added
  ];
  const options = { method: 'POST', form: form(`﻿${lines.join('\r\n')}\r\n`, { 'Дата': date }), expect: 200 };
  const { data: report } = await call('/companies/import', options);
  assert.equal(report.added, 2);
  assert.equal(report.skipped, 9);
  assert.deepEqual(report.ignoredColumns, ['Зайве']);
  assert.deepEqual(report.skippedRows.map(item => item.row), [3, 4, 5, 6, 7, 8, 10, 11, 12]);
  const reason = row => report.skippedRows.find(item => item.row === row).reason;
  assert.match(reason(3), /already exists/);
  assert.match(reason(4), /number .*expected a number/);
  assert.match(reason(5), /date .*YYYY-MM-DD/);
  assert.match(reason(6), /expected one of: SMB, Big/);
  assert.match(reason(7), /name is empty/);
  assert.match(reason(8), /Expected 7 values, found 4/);
  assert.match(reason(11), /Duplicate of row 2/);
  assert.match(reason(12), /No user with email.*status/);

  const beta = await db.company.findFirst({ where: { name: `Бета; ${tag}` } });
  assert.equal(beta.status, 'client');
  assert.equal(beta.responsibleUserId, admin.id);
  assert.equal(beta.createdById, admin.id);
  assert.deepEqual(beta.custom, { [number]: 12.5, [date]: '2026-01-31', [status]: 'SMB' });

  const again = (await call('/companies/import', { method: 'POST', form: form(lines.join('\n'), { 'Дата': date }), expect: 200 })).data;
  assert.equal(again.added, 0);

  await call('/companies/import', { method: 'POST', as: user, form: form('name\nX'), expect: 403 });
  await call('/companies/import', { method: 'POST', as: null, form: form('name\nX'), expect: 401 });
  for (const bad of [
    form('industry\nBank'), form('name\n'), form(''), form('name\n"broken'), form(new Uint8Array([0x6e, 0x0a, 0xc0, 0xff])),
    form('name\nX', 'not json'), form('name\nX', { missing: 'name' }), form('name,b\nX,y', { b: 'no-such-field' }),
    form('name,Назва\nX,Y'), new FormData(),
  ]) {
    await call('/companies/import', { method: 'POST', form: bad, expect: 422 });
  }
  await call('/companies/import', { method: 'POST', form: form(`name\n${'x'.repeat(2 * 1024 * 1024)}`), expect: 413 });
});
