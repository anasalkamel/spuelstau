// SpülStau core: how many reusable cups an event needs, minute by minute. Whole cups only, no estimates inside the model.
// Order inside a minute: washed cups come back, dirty cups arrive, washing starts, drinks are served.
export const LIMITS = { minutes: 4 * 1440, perHour: 200000, blocks: 200 };
const lines = s => String(s).replace(/^\ufeff/, '').split(/\r\n|\r|\n/).map((t, i) => ({ t, n: i + 1 })).filter(l => l.t.replace(/[;\t]/g, '').trim());
// 1200, 1.200, 1,200 and 1 200 all mean 1200. Anything else, such as 1.5 or 12.00, is refused instead of guessed.
export function whole(s) { const x = String(s).trim().replace(/[\u00a0\u202f ]/g, ' '); return /^\d+$/.test(x) ? +x : /^\d{1,3}([. ,]\d{3})+$/.test(x) && new Set(x.replace(/\d/g, '')).size === 1 ? +x.replace(/\D/g, '') : null; }
export function clock(s) { const m = /^(\d{1,2})(?:[:.](\d{2}))?(?: ?(?:uhr|h))?$/i.exec(String(s).trim()); return m && +m[1] <= 24 && +(m[2] ?? 0) < 60 && !(+m[1] === 24 && +(m[2] ?? 0)) ? +m[1] * 60 + +(m[2] ?? 0) : null; }

// Lines "time; drinks per hour" with an optional third value "washing per hour"; the last line is "time; end".
export function parsePlan(text) {
  const errors = [], blocks = []; let day = 0, last = -1, end = null; const err = (n, t, x = '') => errors.push({ n, t, x });
  for (const { t, n } of lines(text)) {
    const c = t.split(/[;\t]/).map(x => x.trim()); while (c.length > 1 && !c.at(-1)) c.pop();
    if (end !== null) { err(n, 'afterEnd'); break; }
    const at = clock(c[0]); if (at === null) { err(n, 'time', c[0]); continue; }
    let abs = at + day * 1440; if (last >= 0 && at % 1440 === last % 1440) { err(n, 'sameTime', c[0]); continue; }
    while (abs <= last) { day++; abs = at + day * 1440; } last = abs;
    if (/^(ende|end|schluss|stop)$/i.test(c[1] ?? '')) { if (c.length > 2) err(n, 'cols'); end = abs; continue; }
    const d = whole(c[1] ?? ''), w = c[2] === undefined ? undefined : whole(c[2]);
    if (d === null || d > LIMITS.perHour) { err(n, 'number', c[1] ?? ''); continue; } if (w === null || w > LIMITS.perHour) { err(n, 'number', c[2]); continue; }
    if (c.length > 3) { err(n, 'cols'); continue; } blocks.push({ at: abs, perHour: d, wash: w });
  }
  if (!errors.length) { if (!blocks.length) err(0, 'none'); else if (end === null) err(0, 'noEnd'); else if (end - blocks[0].at > LIMITS.minutes) err(0, 'long'); else if (blocks.length > LIMITS.blocks) err(0, 'many'); else if (!blocks.some(b => b.perHour)) err(0, 'zero'); }
  return errors.length ? { errors } : { blocks, start: blocks[0].at, end };
}
// p: { back: minutes until the cup is returned, share: percent returned, turn: minutes for washing until ready again, wash: cups per hour, more: extra demand in percent }
// Fractions of a cup are carried on across sections, so splitting a section changes nothing. Demand is rounded up, washing down.
export function timeline(plan, p) {
  const n = plan.end - plan.start, demand = new Array(n), cap = new Array(n); let d = 0, given = 0, w = 0, could = 0;
  plan.blocks.forEach((b, i) => { const to = plan.blocks[i + 1]?.at ?? plan.end; for (let m = b.at - plan.start; m < to - plan.start; m++) { d += b.perHour * (100 + (p.more ?? 0)); const x = Math.ceil(d / 6000); demand[m] = x - given; given = x; w += b.wash ?? p.wash; const y = Math.floor(w / 60); cap[m] = y - could; could = y; } });
  return { n, demand, cap };
}
// stock = null: unlimited cups; "need" is then the smallest stock that serves everything.
// stop: the washing line stands still for 60 minutes from this minute on; cups already inside are ready 60 minutes later.
export function run({ n, demand, cap }, p, stock = null, keep = false, stop = null) {
  const served = new Int32Array(n), ready = new Int32Array(n); let used = 0, back = 0, dirty = 0, clean = 0, washed = 0, need = 0, unmet = 0, first = -1, peakDirty = 0, peakAt = -1, needAt = 0, total = 0, got = 0; const log = keep ? [] : null;
  for (let m = 0; m < n; m++) {
    clean += ready[m];
    if (m >= p.back) { total += served[m - p.back]; const r = Math.floor(total * p.share / 100); dirty += r - got; got = r; back = r; }
    const w = stop !== null && m >= stop && m < stop + 60 ? 0 : Math.min(dirty, cap[m]); if (w) { let f = m + p.turn; if (stop !== null && m < stop && f >= stop) f += 60; if (f < n) ready[f] += w; dirty -= w; washed += w; }
    const have = stock === null ? Infinity : stock - used + clean, s = Math.min(demand[m], have); served[m] = s; used += s;
    if (s < demand[m]) { unmet += demand[m] - s; if (first < 0) first = m; }
    if (used - clean > need) { need = used - clean; needAt = m; }
    if (dirty > peakDirty) { peakDirty = dirty; peakAt = m; }
    if (keep) log.push({ out: used - back, dirty: washed - clean + dirty, clean: stock === null ? 0 : stock - used + clean });
  }
  return { need, needAt, unmet, first, peakDirty, peakAt, washed, served: used, log };
}
export const RISKS = ['more', 'later', 'fewer', 'outage'];
export function check(plan, p, stock) {
  const base = timeline(plan, p), free = run(base, p), own = stock === null ? null : run(base, p, stock, true), log = own ?? run(base, p, free.need, true);
  const total = base.demand.reduce((a, b) => a + b, 0), washes = base.cap.some(Boolean);
  // one disturbance at a time
  const need = q => run(timeline(plan, q), q).need, risks = [{ t: 'more', need: need({ ...p, more: 20 }) }, { t: 'later', need: need({ ...p, back: Math.ceil(p.back * 1.5) }) }, { t: 'fewer', need: need({ ...p, share: Math.max(0, p.share - 10) }) }];
  if (washes) { let worst = free.need, at = 0; for (let s = 0; s < base.n; s++) { const x = run(base, p, null, false, s).need; if (x > worst) { worst = x; at = s; } } risks.push({ t: 'outage', need: worst, at }); }
  const safe = Math.max(free.need, ...risks.map(r => r.need));
  // the same event with a slower or faster washing line
  const ladder = p.wash && !plan.blocks.some(b => b.wash !== undefined) ? [0, 50, 75, 100, 125, 150, 200].map(x => { const w = Math.round(p.wash * x / 100), q = { ...p, wash: w }; return { wash: w, need: need(q), now: x === 100 }; }) : null;
  return { total, need: free.need, needAt: free.needAt, free, own, log: log.log, risks, safe, ladder, washes, lost: total - Math.floor(total * p.share / 100) };
}
