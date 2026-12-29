import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, readUsage, readModels, cost, breakEvenRequests, breakEvenOutput, money } from '../core.js';
const u = { input: 2000, cached: 500, output: 400, requests: 10000 };
const m = (name, input, cached, output, fixed = 0) => ({ name, input, cached, output, fixed });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test('cost by hand', () => {
  const c = cost(m('A', 2, 0.5, 8, 10), u);
  close(c.perRequest, 0.003 + 0.00025 + 0.0032); close(c.monthly, 74.5);
  close(c.parts.input + c.parts.cached + c.parts.output + c.parts.fixed, c.monthly);
  assert.equal(cost(m('A', 2, 1, 8, 10), { ...u, requests: 0 }).monthly, 10);
});
test('number parsing', () => {
  for (const [s, n] of [['1,000,000', 1e6], ['.5', 0.5], ['2.', 2], [' 7 ', 7], ['0', 0]]) assert.equal(parseNumber(s, 'x'), n);
  for (const s of ['', '.', '-1', '1e3', '0,5', '1,00', '$2', 'NaN', '9999999999999']) assert.throws(() => parseNumber(s, 'x'), undefined, s);
  assert.throws(() => parseNumber('1.5', 'x', { int: true }));
});
test('usage and model rows', () => {
  assert.throws(() => readUsage({ input: '10', cached: '11', output: '1', requests: '1' }), { field: 'cached' });
  assert.deepEqual(readModels([{ name: '', input: '2', cached: '', output: '8', fixed: '' }]), [m('Row 1', 2, 2, 8)]);
  assert.equal(readModels([{ input: '2', cached: '0', output: '8' }])[0].cached, 0);
  assert.throws(() => readModels([{ input: '1', output: '1' }, { input: 'x', output: '1' }]), { row: 1, field: 'input' });
  assert.throws(() => readModels([]));
});
test('request break-even: totals match at the crossing and order flips around it', () => {
  const a = m('Pay', 2, 0.5, 8), b = m('Hosted', 0.1, 0.1, 0.1, 300), r = breakEvenRequests(a, b, u);
  assert.equal(r.kind, 'cross'); assert.equal(r.low, a); assert.equal(r.high, b);
  const at = (n) => [cost(a, { ...u, requests: n }).monthly, cost(b, { ...u, requests: n }).monthly];
  close(...at(r.at)); assert.ok(at(r.at * 0.9)[0] < at(r.at * 0.9)[1]); assert.ok(at(r.at * 1.1)[0] > at(r.at * 1.1)[1]);
  const s = breakEvenRequests(b, a, u); close(s.at, r.at); assert.equal(s.low, a);
});
test('no crossing', () => {
  const a = m('A', 1, 1, 1), b = m('B', 2, 2, 2);
  assert.deepEqual(breakEvenRequests(a, b, u), { kind: 'always', winner: a });
  assert.equal(breakEvenRequests(a, { ...a }, u).kind, 'same');
  assert.equal(breakEvenRequests({ ...a, fixed: 5 }, a, u).winner, a);
  assert.equal(breakEvenRequests(a, { ...b, fixed: 5 }, u).winner, a);
  assert.equal(breakEvenOutput(a, b, { ...u, requests: 0 }).kind, 'none');
});
test('output break-even', () => {
  const a = m('A', 1, 1, 10), b = m('B', 4, 4, 4), r = breakEvenOutput(a, b, u);
  close(r.at, 1000); assert.equal(r.low, a);
  close(cost(a, { ...u, output: r.at }).monthly, cost(b, { ...u, output: r.at }).monthly);
});
test('money', () => {
  assert.equal(money(1234.5), '$1,234.50'); assert.equal(money(0.00645), '$0.00645'); assert.equal(money(0), '$0'); assert.equal(money(0.5, '€'), '€0.50'); assert.match(money(1e-9), /less than/);
});
