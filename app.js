import { readUsage, readModels, cost, breakEvenRequests, breakEvenOutput, money, MAX_MODELS } from './core.js';
const $ = (id) => document.getElementById(id), KEY = 'aitero.v1';
const el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const USE = ['input', 'cached', 'output', 'requests', 'symbol'], COLS = [['name', 'Model'], ['input', 'Input'], ['cached', 'Cached input'], ['output', 'Output'], ['fixed', 'Fixed per month']];
const PARTS = [['input', 'Uncached input', '--s1'], ['cached', 'Cached input', '--s2'], ['output', 'Output', '--s3'], ['fixed', 'Fixed', '--s4']];
const EXAMPLE = { usage: { input: '2,000', cached: '500', output: '400', requests: '50,000', symbol: '$' }, pair: [0, 2], rows: [
  { name: 'Model A (example)', input: '2.00', cached: '0.50', output: '8.00', fixed: '' }, { name: 'Model B (example)', input: '0.50', cached: '', output: '3.00', fixed: '' }, { name: 'Server C (example)', input: '0', cached: '', output: '0', fixed: '250' }] };
let rows = [], pair = [0, 1];

function drawRows() {
  $('rows').replaceChildren(...rows.map((r, i) => {
    const tr = el('tr');
    for (const [k, label] of COLS) {
      const td = el('td'), n = el('input'); td.dataset.l = label; n.value = r[k]; n.dataset.k = k;
      n.setAttribute('aria-label', `${label}, row ${i + 1}`); if (k !== 'name') n.inputMode = 'decimal'; else n.maxLength = 60;
      n.oninput = () => { r[k] = n.value; update(); }; td.append(n); tr.append(td);
    }
    const td = el('td'), b = el('button', 'Remove'); b.type = 'button'; b.setAttribute('aria-label', `Remove row ${i + 1}`);
    b.onclick = () => { rows.splice(i, 1); pair = pair.map((p) => (p > i ? p - 1 : p)); drawRows(); update(); $('add').focus(); }; td.append(b); tr.append(td); return tr;
  }));
  $('add').disabled = rows.length >= MAX_MODELS;
}
function tip(bar, m, c, sym) {
  const show = (x, y) => {
    $('tip').replaceChildren(el('b', m.name), ...PARTS.filter(([k]) => c.parts[k] > 0).map(([k, l]) => { const d = el('div'); d.append(el('span', l), el('span', money(c.parts[k], sym))); return d; }));
    $('tip').hidden = false; const r = $('tip').getBoundingClientRect();
    $('tip').style.left = Math.max(8, Math.min(x + 14, innerWidth - r.width - 8)) + 'px'; $('tip').style.top = (y + 18 + r.height > innerHeight ? y - r.height - 10 : y + 18) + 'px';
  };
  bar.onpointermove = (e) => show(e.clientX, e.clientY); bar.onpointerleave = bar.onblur = () => { $('tip').hidden = true; };
  bar.onfocus = () => { if (bar.matches(':focus-visible')) { const r = bar.getBoundingClientRect(); show(r.left, r.bottom - 14); } };
}
function drawChart(list, sym) {
  const max = Math.max(...list.map((x) => x.c.monthly));
  $('legend').replaceChildren(...PARTS.filter(([k]) => list.some((x) => x.c.parts[k] > 0)).map(([, l, v]) => { const li = el('li'), i = el('i'); i.style.background = `var(${v})`; li.append(i, l); return li; }));
  const wide = innerWidth > 760 ? 78 : 68;
  $('chart').replaceChildren(...list.map(({ m, c }) => {
    const bar = el('div', null, 'bar'), track = el('div', null, 'track'), fill = el('div', null, 'fill');
    fill.style.width = max ? `${c.monthly / max * wide}%` : '0';
    for (const [k, , v] of PARTS) if (c.parts[k] > 0) { const s = el('span'); s.style.flex = `${c.parts[k] / c.monthly} 1 0`; s.style.background = `var(${v})`; fill.append(s); }
    track.append(fill, el('span', money(c.monthly, sym), 'total')); bar.append(el('div', m.name, 'name'), track);
    bar.tabIndex = 0; bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `${m.name}: ${money(c.monthly, sym)} a month. ` + PARTS.filter(([k]) => c.parts[k] > 0).map(([k, l]) => `${l} ${money(c.parts[k], sym)}`).join(', '));
    tip(bar, m, c, sym); return bar;
  }));
}
const count = (n) => (n < 10 ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : Math.round(n).toLocaleString('en-US'));
function sayEven(r, unit, held) {
  const p = el('p');
  if (r.kind === 'same') p.append(`They cost the same at any number of ${unit}.`);
  else if (r.kind === 'none') p.append(`Enter at least 1 request per month to compare ${unit}.`);
  else if (r.kind === 'always') p.append(el('b', r.winner.name), ` costs no more than the other at any number of ${unit}${held}.`);
  else p.append('They cost the same at about ', el('b', `${count(r.at)} ${unit}`), `${held}. Below that, ${r.low.name} is cheaper. Above it, ${r.high.name} is cheaper.`);
  return p;
}
function drawEven(models, u) {
  pair = pair.map((p, i) => (p < models.length ? p : Math.min(i, models.length - 1)));
  if (pair[0] === pair[1] && models.length > 1) pair[1] = pair[0] ? 0 : 1;
  for (const [i, id] of ['ma', 'mb'].entries()) { $(id).replaceChildren(...models.map((m, j) => { const o = el('option', m.name); o.value = j; return o; })); $(id).value = pair[i]; }
  if (models.length < 2) return $('even').replaceChildren(el('p', 'Add a second model to see a break-even point.'));
  const [a, b] = pair.map((i) => models[i]);
  if (a === b) return $('even').replaceChildren(el('p', 'Choose two different models.'));
  $('even').replaceChildren(sayEven(breakEvenRequests(a, b, u), 'requests per month', ', with your tokens per request'), sayEven(breakEvenOutput(a, b, u), 'output tokens per request', ', with your requests and input'));
}
function update() {
  const usage = Object.fromEntries(USE.map((k) => [k, $(k).value]));
  document.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid')); $('err').textContent = ''; $('tip').hidden = true;
  try {
    const u = readUsage(usage), models = readModels(rows), sym = usage.symbol.trim();
    const list = models.map((m) => ({ m, c: cost(m, u) })).sort((x, y) => x.c.monthly - y.c.monthly), [first, last] = [list[0], list.at(-1)];
    $('best').textContent = list.length < 2 ? `${first.m.name} costs ${money(first.c.monthly, sym)} a month.` : first.c.monthly === last.c.monthly ? 'All of these cost the same.' : `${first.m.name} is cheapest at ${money(first.c.monthly, sym)} a month, ${money(last.c.monthly - first.c.monthly, sym)} less than ${last.m.name}.`;
    drawChart(list, sym);
    $('numbers').tBodies[0].replaceChildren(...list.map(({ m, c }) => { const tr = el('tr'), th = el('th', m.name); th.scope = 'row'; tr.append(th, ...[c.perRequest, c.parts.input, c.parts.cached, c.parts.output, c.parts.fixed, c.monthly].map((n) => el('td', money(n, sym)))); return tr; }));
    drawEven(models, u); $('results').hidden = false;
  } catch (e) {
    if (!e.field) throw e;
    $('err').textContent = e.message; $('results').hidden = true;
    (e.row == null ? $(e.field) : $('rows').children[e.row]?.querySelector(`[data-k=${e.field}]`))?.setAttribute('aria-invalid', 'true');
  }
  try { localStorage.setItem(KEY, JSON.stringify({ usage, rows, pair })); } catch {}
}
function load(d) {
  for (const k of USE) $(k).value = String(d.usage[k] ?? '');
  rows = d.rows.slice(0, MAX_MODELS).map((r) => Object.fromEntries(COLS.map(([k]) => [k, String(r[k] ?? '')])));
  pair = [0, 1].map((i) => (Number.isInteger(d.pair?.[i]) && d.pair[i] >= 0 ? d.pair[i] : i)); drawRows(); update();
}
$('add').onclick = () => { rows.push({ name: `Model ${rows.length + 1}`, input: '0', cached: '', output: '0', fixed: '' }); drawRows(); update(); const n = $('rows').lastChild.querySelector('input'); n.focus(); n.select(); };
$('reset').onclick = () => { if (confirm('Replace your numbers with the example?')) load(EXAMPLE); };
for (const k of USE) $(k).oninput = update;
$('ma').onchange = $('mb').onchange = () => { pair = [Number($('ma').value), Number($('mb').value)]; update(); };
$('form').onsubmit = (e) => e.preventDefault();
let saved; try { saved = JSON.parse(localStorage.getItem(KEY)); if (!saved?.usage || !Array.isArray(saved.rows)) saved = null; } catch {}
load(saved || EXAMPLE);
