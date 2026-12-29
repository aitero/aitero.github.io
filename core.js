// Token cost arithmetic. Prices are per million tokens. No DOM access.
export const MAX_MODELS = 12;
export class InputError extends Error { constructor(field, message, row = null) { super(message); this.field = field; this.row = row; } }

export function parseNumber(raw, label, { field, row, blank, int = false, max = 1e12 } = {}) {
  const s = String(raw ?? '').trim();
  if (!s) { if (blank !== undefined) return blank; throw new InputError(field, `${label} is empty. Enter a number, or 0.`, row); }
  // Commas only as thousands separators, so "0,5" is refused and not read as 5.
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)?(?:\.\d*)?$/.test(s) || !/\d/.test(s)) throw new InputError(field, `${label} must be a plain number, such as 1,000 or 0.25.`, row);
  const n = Number(s.replaceAll(',', ''));
  if (n > max) throw new InputError(field, `${label} is too large.`, row);
  if (int && !Number.isInteger(n)) throw new InputError(field, `${label} must be a whole number.`, row);
  return n;
}

export function readUsage(u) {
  const get = (field, label) => parseNumber(u[field], label, { field, int: true });
  const usage = { input: get('input', 'Input tokens'), cached: get('cached', 'Cached tokens'), output: get('output', 'Output tokens'), requests: get('requests', 'Requests per month') };
  if (usage.cached > usage.input) throw new InputError('cached', 'Cached tokens cannot be more than input tokens, because they are part of them.');
  return usage;
}
export function readModels(rows) {
  if (!rows.length) throw new InputError('rows', 'Add at least one model.');
  return rows.map((r, row) => {
    const name = String(r.name ?? '').trim() || `Row ${row + 1}`;
    const price = (field, label, blank) => parseNumber(r[field], `${name}: ${label}`, { field, row, blank, max: 1e9 });
    const input = price('input', 'input price');
    return { name, input, cached: price('cached', 'cached price', input), output: price('output', 'output price'), fixed: price('fixed', 'fixed cost', 0) };
  });
}

export function cost(m, u) {
  const M = 1e6, per = { input: (u.input - u.cached) * m.input / M, cached: u.cached * m.cached / M, output: u.output * m.output / M };
  const perRequest = per.input + per.cached + per.output;
  const parts = { input: per.input * u.requests, cached: per.cached * u.requests, output: per.output * u.requests, fixed: m.fixed };
  return { perRequest, parts, monthly: perRequest * u.requests + m.fixed };
}
const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b));

// Where two straight lines, start + slope * x, meet for x > 0. "low" is cheaper below that point, "high" above it.
function cross(a, b, sa, ka, sb, kb) {
  const s = same(sa, sb), k = same(ka, kb);
  if (s && k) return { kind: 'same' };
  if (s) return { kind: 'always', winner: ka < kb ? a : b };
  if (k) return { kind: 'always', winner: sa < sb ? a : b };
  const at = (sb - sa) / (ka - kb);
  if (at <= 0) return { kind: 'always', winner: sa < sb ? a : b };
  return { kind: 'cross', at, low: sa < sb ? a : b, high: sa < sb ? b : a };
}
export function breakEvenRequests(a, b, u) {
  return cross(a, b, a.fixed, cost(a, u).perRequest, b.fixed, cost(b, u).perRequest);
}
export function breakEvenOutput(a, b, u) {
  if (!u.requests) return { kind: 'none' };
  const zero = { ...u, output: 0 }, k = (m) => m.output * u.requests / 1e6;
  return cross(a, b, cost(a, zero).monthly, k(a), cost(b, zero).monthly, k(b));
}

export function money(n, symbol = '$') {
  if (n === 0) return symbol + '0';
  if (n < 0.000001) return `less than ${symbol}0.000001`;
  const digits = n >= 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : n >= 0.01 ? { minimumFractionDigits: 2, maximumFractionDigits: 4 } : { maximumSignificantDigits: 3 };
  return symbol + n.toLocaleString('en-US', digits);
}
