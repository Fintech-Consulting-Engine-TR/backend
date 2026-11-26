import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkCustomValues, mergeCustomValues } from '../src/modules/custom-columns/values.js';

const definitions = [
  { id: 't', name: 'Note', type: 'text' },
  { id: 'n', name: 'Branches', type: 'number' },
  { id: 'd', name: 'Signed', type: 'date' },
  { id: 's', name: 'Segment', type: 'status', options: ['SMB', 'Enterprise'] },
];
const check = values => checkCustomValues(definitions, values);

test('custom values of the right type and null are accepted', () => {
  assert.deepEqual(check({ t: 'abc', n: 0, d: '2026-02-28', s: 'SMB' }), []);
  assert.deepEqual(check({ t: null, n: null, d: null, s: null }), []);
});

test('wrong types and unknown columns are reported with the field name', () => {
  for (const [values, name] of [
    [{ t: 5 }, 'Note'], [{ n: '5' }, 'Branches'], [{ d: '2026-02-30' }, 'Signed'], [{ d: '28.02.2026' }, 'Signed'],
    [{ s: 'smb' }, 'Segment'], [{ x: 'y' }, 'x'], [{ x: null }, 'x'],
  ]) {
    const issues = check(values);
    assert.equal(issues.length, 1, JSON.stringify(values));
    assert.equal(issues[0].path, `custom.${Object.keys(values)[0]}`);
    assert.ok(issues[0].message.includes(name), issues[0].message);
  }
});

test('merging keeps untouched values and null removes a value', () => {
  assert.deepEqual(mergeCustomValues({ a: 1, b: 2, legacy: 'x' }, { a: 3, b: null }), { a: 3, legacy: 'x' });
});
