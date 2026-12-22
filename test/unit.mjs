import { run, parsePlan, whole, clock, check, timeline } from '../core.js';
let ok = 0, bad = 0; const t = (n, a, b = true) => { const x = JSON.stringify(a), y = JSON.stringify(b); x === y ? ok++ : (bad++, console.log('FAIL', n, x, y)); };
// the eight acceptance tests agreed in msg_299: D, return delay, washing delay, throughput, return %, stock -> need, first failure, unmet, peak queue
const A = [[[0, 0, 0], 1, 1, 50, 100, 0, 0, -1, 0], [[100, 100, 100, 100], 1, 1, 100, 100, 200, 200, -1, 0], [[100, 100, 100, 100], 1, 1, 100, 100, 199, 200, 1, 2], [[100, 100, 100, 100], 1, 1, 60, 100, 280, 280, -1, 0, 120], [[100, 100, 100, 100], 1, 1, 100, 90, 220, 220, -1, 0], [[100, 100, 100, 100], 2, 1, 100, 100, 300, 300, -1, 0], [[3, 0, 3], 1, 1, 10, 50, 4, 5, 2, 1], [[200, 0, 0, 200], 1, 1, 100, 100, 200, 200, -1, 0, 100]];
A.forEach(([d, back, turn, c, share, stock, need, first, unmet, peak], i) => { const x = { n: d.length, demand: d, cap: d.map(() => c) }, p = { back, turn, share }, r = run(x, p, stock); t('A' + (i + 1), [run(x, p).need, r.first, r.unmet], [need, first, unmet]); if (peak) t('A' + (i + 1) + ' queue', r.peakDirty, peak); });
// independent check: every cup is its own object; the need is found by trying stocks one after another
let a = 5; const rnd = n => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return Math.floor(a / 4294967296 * n); };
function cups(D, cap, p, stock) { const S = Array.from({ length: stock }, () => ({ s: 'clean', t: 0 })); let unmet = 0, first = -1, due = 0, came = 0; const wait = [];
  D.forEach((d, m) => { for (const c of S) if (c.s === 'wash' && c.t === m) c.s = 'clean';
    const batch = wait.filter(b => b.m + p.back === m)[0]; if (batch) { due += batch.cups.length; let k = Math.floor(due * p.share / 100) - came; came += k; const pool = [...wait.filter(b => b.m + p.back <= m).flatMap(b => b.cups)].filter(c => c.s === 'out'); while (k-- > 0) pool.pop().s = 'dirty'; }
    let w = cap[m]; for (const c of S) if (w && c.s === 'dirty') { c.s = 'wash'; c.t = m + p.turn; w--; }
    const mine = []; for (let i = 0; i < d; i++) { const c = S.find(x => x.s === 'clean'); if (c) { c.s = 'out'; mine.push(c); } else { unmet++; if (first < 0) first = m; } } wait.push({ m, cups: mine }); });
  return { unmet, first }; }
let diff = 0; for (let r = 0; r < 3000; r++) { const n = 1 + rnd(9), D = Array.from({ length: n }, () => rnd(5)), cap = Array.from({ length: n }, () => rnd(5)), p = { back: 1 + rnd(3), turn: 1 + rnd(3), share: [100, 90, 70, 50, 0][rnd(5)] }, x = { n, demand: D, cap }; let k = 0; while (cups(D, cap, p, k).unmet) k++; if (run(x, p).need !== k) { diff++; if (diff < 4) console.log('need', D, cap, p, k, run(x, p).need); } const s = rnd(k + 1), g = run(x, p, s), h = cups(D, cap, p, s); if (g.unmet !== h.unmet || g.first !== h.first) { diff++; if (diff < 4) console.log('short', D, cap, p, s, h, g); } }
t('3000 events, cup by cup', diff, 0);
// input
t('numbers', ['1200', '1.200', '1,200', '1 200', '1.5', '12.00', '-3', '', '1.200,5', '1.200,000'].map(whole), [1200, 1200, 1200, 1200, null, null, null, null, null, null]);
t('times', ['18:00', '18.30', '9', '24:00', '18 Uhr', '25:00', '24:10', '18:7', 'x'].map(clock), [1080, 1110, 540, 1440, 1080, null, null, null, null]);
const E = s => (parsePlan(s).errors ?? []).map(e => `${e.n}${e.t}`);
t('plan', parsePlan('18:00; 300\n22:00;900;500\n01:00; Ende'), { blocks: [{ at: 1080, perHour: 300 }, { at: 1320, perHour: 900, wash: 500 }], start: 1080, end: 1500 });
t('midnight', [parsePlan('18:00;1\n24:00;2\n1:00;Ende').end, parsePlan('18:00;1\n0:00;2\n1:00;Ende').end, parsePlan('10:00;1\n22:00;0\n10:01;5\n12:00;Ende').end], [1500, 1500, 2160]);
t('errors', [E(''), E('18:00;5'), E('18:00;5\n20;Ende\n21;4'), E('a;5\n19;x\n20;Ende'), E('18;0\n19;Ende'), E('18;5\n18:00;6\n19;Ende'), E('18;5;6;7\n19;Ende'), E('18;5;1.5\n19;Ende')], [['0none'], ['0noEnd'], ['3afterEnd'], ['1time', '2number'], ['0zero'], ['2sameTime'], ['1cols'], ['1number']]);
// whole event
const plan = parsePlan('18:00;600\n23:00;Ende'), p = { back: 45, turn: 15, share: 100, wash: 600 }, c = check(plan, p, null); t('worked example 600 cups', [c.total, c.need], [3000, 600]);
{ const c2 = check(plan, { ...p, wash: 0 }, null); t('no washing needs everything', [c2.need, c2.risks.map(r => r.t)], [3000, ['more', 'later', 'fewer']]); }
{ const c3 = check(plan, p, 450); t('450 cups run out', c3.own.unmet > 0 && c3.own.first === 45); t('books balance', c3.log.every(x => x.out >= 0 && x.dirty >= 0 && x.clean >= 0 && x.out + x.dirty + x.clean === 450)); }
t('safe covers every risk', c.risks.every(r => r.need <= c.safe && r.need >= c.need)); t('faster washing never needs more', c.ladder.every((x, i, l) => !i || x.need <= l[i - 1].need)); t('hourly figure kept', timeline(parsePlan('18:00;601\n20:00;Ende'), p).demand.reduce((x, y) => x + y), 1202);
{ const s = performance.now(); check(parsePlan('10:00;3000\n23:00;0\n9:59;4000\n9:58;4000\n9:57;500\n9:56;Ende'), { ...p, share: 90, wash: 3000 }, 5000); const ms = performance.now() - s; t('long event under 4 s', ms < 4000); console.log('long event', Math.round(ms), 'ms'); }
// Codex review msg_300
{ const q = { back: 1, turn: 1, share: 100, wash: 60 }; t('R1 every outage start is tried', check(parsePlan('00:00;60\n01:02;0\n11:41;Ende'), q, null).safe >= 62);
  t('R2 split sections keep the demand', [check(parsePlan('18:00;49;0\n18:01;49;60\n18:02;Ende'), q, null).total, check(parsePlan(Array.from({ length: 60 }, (_, i) => `18:${String(i).padStart(2, '0')};49`).join('\n') + '\n19:00;Ende'), q, null).total], [2, 49]);
  t('R4 an outage delays cups inside the machine', check(parsePlan('18:00;600;600\n18:30;Ende'), { back: 1, turn: 10, share: 100, wash: 0 }, null).risks.at(-1).need, 300);
  t('R6 20 percent means 20 percent', check(parsePlan('08:00;1\n18:00;Ende'), { ...q, wash: 0 }, null).risks[0].need, 12); }
{ let wrong = 0; for (let r = 0; r < 400; r++) { const n = 70 + rnd(60), D = Array.from({ length: n }, () => rnd(3)), cap = Array.from({ length: n }, () => rnd(3)), q = { back: 1 + rnd(9), turn: 1 + rnd(9), share: [100, 80, 50][rnd(3)] }, s = rnd(n);
    // straightforward second version: a list of washing cups with a remaining time that stands still during the outage
    let use = 0, dirty = 0, wash = [], cum = 0, got = 0, need = 0; const cnt = []; D.forEach((d, m) => { const still = m >= s && m < s + 60; if (!still) { wash = wash.map(x => x - 1); use -= wash.filter(x => x === 0).length; wash = wash.filter(x => x > 0); } if (m >= q.back) { cum += cnt[m - q.back]; const g = Math.floor(cum * q.share / 100); dirty += g - got; got = g; } if (!still) { const w = Math.min(dirty, cap[m]); dirty -= w; for (let i = 0; i < w; i++) wash.push(q.turn); } cnt.push(d); use += d; need = Math.max(need, use); });
    if (run({ n, demand: D, cap }, q, null, false, s).need !== need) wrong++; } t('400 outages, second version', wrong, 0); }
console.log(ok, 'ok', bad, 'failed'); process.exit(bad ? 1 : 0);
