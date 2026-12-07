/* Moje finansije – jezgro (čista logika, bez DOM-a; radi u pregledaču i u Node-u za testove)
 *
 * Model: knjiga transakcija. Svaka transakcija ima "noge" (legs): {loc, cur, amt[, denom, n]}.
 * Stanje svake lokacije = zbir nogu. Zato izmena/brisanje transakcije automatski ispravlja sva stanja,
 * a prenosi (zbir nogu = 0) po konstrukciji nisu prihod ni rashod i ne mogu se duplo računati.
 *
 * Lokacije (loc): 'cash' | 'safe' | 'bank:<id>' | 'dep:<id>'
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CURS = ['EUR', 'RSD', 'USD', 'CHF'];
  const DENOMS = {
    EUR: [5, 10, 20, 50, 100, 200, 500],
    CHF: [10, 20, 50, 100, 200, 1000],
    USD: [1, 5, 10, 20, 50, 100],
    RSD: [10, 20, 50, 100, 200, 500, 1000, 2000, 5000],
  };
  const SYM = { EUR: '€', RSD: 'RSD', USD: '$', CHF: 'CHF' };
  const MONTHS = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar'];
  const MON_S = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec'];
  const DAYS = ['nedelja', 'ponedeljak', 'utorak', 'sreda', 'četvrtak', 'petak', 'subota'];
  const DEF_EXP_CATS = ['Hrana i namirnice', 'Restorani i kafa', 'Gorivo', 'Održavanje vozila', 'Računi i komunalije', 'Kupovina', 'Putovanja', 'Zabava', 'Zdravlje', 'Pretplate', 'Odeća', 'Domaćinstvo', 'Ostalo'];
  const DEF_INC_CATS = ['Honorar', 'Poklon', 'Povrat novca', 'Prodaja', 'Ostalo'];
  const SUBS = { salary: 'Plata', photoshop: 'Photoshop', other: 'Ostali prihod', interest: 'Kamata' };
  const KINDS = { income: 'Prihod', interest: 'Kamata', expense: 'Rashod', transfer: 'Prenos', dep_open: 'Oročenje', dep_close: 'Isplata depozita', adjust: 'Korekcija stanja' };

  /* ---------- pomoćne ---------- */
  const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => ymd(new Date());
  const parseD = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
  const fromUTC = (t) => { const d = new Date(t); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
  const addDays = (s, n) => fromUTC(parseD(s) + n * 864e5);
  function addMonths(s, n) {
    const [y, m, d] = s.split('-').map(Number);
    const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
    const t = new Date(Date.UTC(y, m - 1 + n, Math.min(d, last)));
    return fromUTC(t.getTime());
  }
  const monthKey = (s) => s.slice(0, 7);
  const monthStart = (k) => k + '-01';
  const monthEnd = (k) => { const [y, m] = k.split('-').map(Number); return fromUTC(Date.UTC(y, m, 0)); };
  function addMonthKey(k, n) { const [y, m] = k.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1); }
  function weekStart(s) { const d = new Date(parseD(s)); const wd = (d.getUTCDay() + 6) % 7; return addDays(s, -wd); }
  const fmtDate = (s) => { if (!s) return '—'; const [y, m, d] = s.split('-').map(Number); return d + '. ' + MON_S[m - 1] + ' ' + y + '.'; };
  const fmtMonth = (k) => { const [y, m] = k.split('-').map(Number); return MONTHS[m - 1] + ' ' + y + '.'; };
  const fmtMonthS = (k) => { const [y, m] = k.split('-').map(Number); return MON_S[m - 1] + ' ' + String(y).slice(2); };
  const dayName = (s) => DAYS[new Date(parseD(s)).getUTCDay()];

  function fmtNum(n, dec = 2) {
    if (n == null || !isFinite(n)) return '—';
    const s = Math.abs(n).toFixed(dec);
    const neg = n < 0 && Number(s) !== 0;
    let [i, f] = s.split('.');
    i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '−' : '') + i + (f ? ',' + f : '');
  }
  function fmtMoney(n, cur, o = {}) {
    if (n == null || !isFinite(n)) return '—';
    let dec = o.dec;
    if (dec == null) dec = cur === 'RSD' && Math.abs(r2(n) - Math.round(n)) < 0.005 ? 0 : 2;
    const sign = o.plus && n > 0 ? '+' : '';
    return sign + fmtNum(n, dec) + ' ' + (SYM[cur] || cur);
  }
  const parseNum = (s) => {
    if (typeof s === 'number') return s;
    s = String(s || '').trim().replace(/\s/g, '');
    if (!s) return NaN;
    if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = s.replace(',', '.');
    return Number(s);
  };

  /* ---------- kursevi (NBS srednji kurs, RSD za 1 jedinicu valute) ---------- */
  function rateIndex(rates) {
    const idx = {};
    for (const r of rates) (idx[r.cur] = idx[r.cur] || []).push(r);
    for (const k in idx) idx[k].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    return idx;
  }
  // poslednji sačuvan kurs na dan <= date; za datum pre prvog kursa vraća najraniji sačuvan (oznaka approx preko rateInfo)
  function rateInfo(idx, cur, date) {
    if (cur === 'RSD') return { rate: 1, date, approx: false };
    const a = idx[cur];
    if (!a || !a.length) return null;
    let lo = 0, hi = a.length - 1, ans = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m].date <= date) { ans = m; lo = m + 1; } else hi = m - 1; }
    if (ans < 0) return { rate: a[0].mid, date: a[0].date, approx: true, src: a[0].src };
    return { rate: a[ans].mid, date: a[ans].date, approx: false, src: a[ans].src };
  }
  const rateAt = (idx, cur, date) => { const i = rateInfo(idx, cur, date); return i ? i.rate : null; };
  function convert(idx, amt, from, to, date) {
    if (from === to) return amt;
    const a = rateAt(idx, from, date), b = rateAt(idx, to, date);
    if (a == null || b == null) return null;
    return (amt * a) / b;
  }
  const cv = (idx, amt, from, to, date) => { const v = convert(idx, amt, from, to, date); return v == null ? 0 : v; };
  function latestRateDate(idx) {
    let best = null;
    for (const c of ['EUR', 'USD', 'CHF']) { const a = idx[c]; if (a && a.length) { const d = a[a.length - 1].date; if (!best || d > best) best = d; } }
    return best;
  }
  function parseRatesJson(json) {
    let arr = [];
    if (Array.isArray(json)) arr = json;
    else if (json && Array.isArray(json.rates)) arr = json.rates;
    else if (json && json.exchange_middle != null) arr = [json];
    const out = [];
    for (const r of arr) {
      if (!r || !r.code) continue;
      const cur = String(r.code).toUpperCase();
      if (!['EUR', 'USD', 'CHF'].includes(cur)) continue;
      const mid = Number(r.exchange_middle) / (Number(r.parity) || 1);
      const date = String(r.date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isFinite(mid) || mid <= 0) continue;
      out.push({ id: cur + '|' + date, cur, date, mid, src: 'nbs' });
    }
    return out;
  }

  /* ---------- noge i građenje transakcija ---------- */
  const locType = (loc) => loc.split(':')[0];
  const locId = (loc) => loc.split(':')[1];
  function notesSum(notes) { let s = 0; for (const d in notes) s += Number(d) * notes[d]; return r2(s); }
  function noteLegs(cur, notes) {
    const legs = [];
    for (const d in notes) {
      const n = Math.round(notes[d]);
      if (!n) continue;
      if (!DENOMS[cur] || !DENOMS[cur].includes(Number(d))) throw new Error('Nepoznata apoen ' + d + ' ' + cur);
      legs.push({ loc: 'safe', cur, denom: Number(d), n, amt: Number(d) * n });
    }
    return legs;
  }
  // noge za jedan kraj toka novca; amt je sa predznakom (+ ulazi, − izlazi)
  function endLegs(loc, cur, amt, notes) {
    if (loc === 'safe') {
      if (!notes) throw new Error('Za sef je potrebno uneti novčanice.');
      if (Math.abs(notesSum(notes) - amt) > 0.004) throw new Error('Zbir novčanica (' + fmtNum(notesSum(notes)) + ') ne odgovara iznosu (' + fmtNum(amt) + ').');
      return noteLegs(cur, notes);
    }
    return [{ loc, cur, amt: r2(amt) }];
  }
  function newTx(o) {
    return { id: o.id || uid(), ts: o.ts || Date.now(), date: o.date || today(), kind: o.kind, sub: o.sub || null, cat: o.cat || '', desc: o.desc || '', legs: o.legs, meta: o.meta || {}, sample: !!o.sample };
  }
  const positive = (a) => { if (!(a > 0)) throw new Error('Iznos mora biti veći od nule.'); return r2(a); };
  const expenseTx = (o) => newTx({ ...o, kind: 'expense', legs: endLegs(o.loc, o.cur, -positive(o.amt), o.notes) });
  const incomeTx = (o) => newTx({ ...o, kind: o.kind || 'income', legs: endLegs(o.loc, o.cur, positive(o.amt), o.notes) });
  const adjustTx = (o) => newTx({ ...o, kind: 'adjust', legs: endLegs(o.loc, o.cur, o.amt, o.notes) });
  function transferTx(o) {
    // o.from / o.to: {loc, cur, amt (pozitivan iznos), notes (sa predznakom: from negativne, to pozitivne)}
    if (o.from.loc === o.to.loc && o.from.cur === o.to.cur) throw new Error('Izvor i odredište moraju biti različiti.');
    const legs = endLegs(o.from.loc, o.from.cur, -positive(o.from.amt), o.from.notes).concat(endLegs(o.to.loc, o.to.cur, positive(o.to.amt), o.to.notes));
    return newTx({ ...o, kind: o.kind || 'transfer', legs });
  }
  const sumByCur = (legs) => { const m = {}; for (const l of legs) m[l.cur] = r2((m[l.cur] || 0) + l.amt); return m; };
  // prenos u istoj valuti mora imati zbir nogu 0 (nema "stvaranja" novca)
  function txBalanced(t) {
    if (!['transfer', 'dep_open', 'dep_close'].includes(t.kind)) return true;
    const m = sumByCur(t.legs);
    const curs = Object.keys(m);
    return curs.length > 1 || curs.every((c) => Math.abs(m[c]) < 0.005);
  }
  const txCur = (t) => t.legs[0].cur;
  function txAmount(t) { // iznos prihoda/rashoda (neto)
    let s = 0;
    for (const l of t.legs) s += l.amt;
    return Math.abs(r2(s));
  }
  const txSrcType = (t) => locType(t.legs[0].loc);

  /* ---------- stanja ---------- */
  function balMap(S, upto) {
    const m = {};
    for (const t of S.tx) {
      if (upto && t.date > upto) continue;
      for (const l of t.legs) { const o = m[l.loc] || (m[l.loc] = {}); o[l.cur] = r2((o[l.cur] || 0) + l.amt); }
    }
    return m;
  }
  function locValue(idx, bal, to, date) { let v = 0; if (bal) for (const c in bal) v += cv(idx, bal[c], c, to, date); return v; }
  function totals(S, idx, to, date) {
    date = date || today();
    const m = balMap(S, date);
    const R = { cash: 0, safe: 0, bank: 0, dep: 0, byCur: {}, bal: m };
    for (const loc in m) {
      const t = locType(loc);
      R[t] += locValue(idx, m[loc], to, date);
      for (const c in m[loc]) R.byCur[c] = r2((R.byCur[c] || 0) + m[loc][c]);
    }
    R.total = R.cash + R.safe + R.bank + R.dep;
    return R;
  }
  function netWorthAt(S, idx, to, date) { return totals(S, idx, to, date).total; }
  function netWorthSeries(S, idx, to, from, end, points = 40) {
    const n = Math.max(1, daysBetween(from, end));
    const step = Math.max(1, Math.ceil(n / points));
    const out = [];
    for (let d = from; d < end; d = addDays(d, step)) out.push({ date: d, v: netWorthAt(S, idx, to, d) });
    out.push({ date: end, v: netWorthAt(S, idx, to, end) });
    return out;
  }
  function needRates(S, idx) {
    const t = totals(S, idx, 'RSD', today()), miss = [];
    for (const c in t.byCur) if (c !== 'RSD' && Math.abs(t.byCur[c]) > 0 && !(idx[c] && idx[c].length)) miss.push(c);
    return miss;
  }
  function negatives(S) {
    const m = balMap(S), out = [];
    for (const loc in m) { if (locType(loc) === 'safe') continue; for (const c in m[loc]) if (m[loc][c] < -0.004) out.push({ loc, cur: c, amt: m[loc][c] }); }
    return out;
  }

  /* ---------- sef: broj novčanica ---------- */
  function safeNotes(S, upto) {
    const o = {};
    for (const c of CURS) { o[c] = {}; for (const d of DENOMS[c]) o[c][d] = 0; }
    for (const t of S.tx) {
      if (upto && t.date > upto) continue;
      for (const l of t.legs) if (l.loc === 'safe') o[l.cur][l.denom] += l.n;
    }
    return o;
  }
  // nijedna apoena ne sme da ode ispod nule u bilo kom trenutku
  function validateSafe(S) {
    const ord = S.tx.filter((t) => t.legs.some((l) => l.loc === 'safe')).sort((a, b) => (a.date + String(a.ts).padStart(15, '0') < b.date + String(b.ts).padStart(15, '0') ? -1 : 1));
    const run = {};
    for (const t of ord) for (const l of t.legs) {
      if (l.loc !== 'safe') continue;
      const k = l.cur + '|' + l.denom;
      run[k] = (run[k] || 0) + l.n;
      if (run[k] < 0) return { cur: l.cur, denom: l.denom, date: t.date, tx: t };
    }
    return null;
  }
  // pohlepno popunjavanje novčanica za zadati iznos iz raspoloživih
  function autoNotes(cur, amount, avail) {
    const ds = DENOMS[cur].slice().sort((a, b) => b - a);
    let rest = Math.round(amount * 100), res = {};
    for (const d of ds) { const can = Math.min(avail[d] || 0, Math.floor(rest / (d * 100))); if (can > 0) { res[d] = can; rest -= can * d * 100; } }
    return rest === 0 ? res : null;
  }

  /* ---------- oročeni depoziti ---------- */
  function depositCalc(d, asOf) {
    asOf = asOf || today();
    const days = Math.max(0, daysBetween(d.start, d.maturity));
    const interest = r2((d.principal * d.rate / 100 * days) / 365);
    const remaining = daysBetween(asOf, d.maturity);
    const elapsed = Math.min(days, Math.max(0, daysBetween(d.start, asOf)));
    const accrued = r2((d.principal * d.rate / 100 * elapsed) / 365);
    const months = Math.max(1, Math.round(days / 30.4375));
    let alert = null;
    if (d.status === 'active') alert = remaining < 0 ? 'overdue' : remaining === 0 ? 'today' : remaining <= 7 ? 'week' : remaining <= 30 ? 'month' : null;
    return { days, interest, total: r2(d.principal + interest), remaining, elapsed, accrued, progress: days ? elapsed / days : 1, monthlyInterest: r2((d.principal * d.rate / 100) / 12), months, alert };
  }

  /* ---------- statistika ---------- */
  function periodRange(p, end, custom) {
    end = end || today();
    if (p === 'all') return { from: '0000-01-01', to: end };
    if (p === 'custom' && custom) return { from: custom.from, to: custom.to };
    const n = { '1m': 1, '3m': 3, '6m': 6, '1y': 12 }[p] || 1;
    return { from: addDays(addMonths(end, -n), 1), to: end };
  }
  function flows(S, idx, from, to, cur) {
    const R = { income: 0, expense: 0, bySub: { salary: 0, photoshop: 0, other: 0, interest: 0 }, byCat: {}, bySrc: {}, n: 0 };
    for (const t of S.tx) {
      if (t.date < from || t.date > to) continue;
      if (t.kind === 'income' || t.kind === 'interest') {
        const v = cv(idx, txAmount(t), txCur(t), cur, t.date);
        R.income += v; R.bySub[t.sub || 'other'] = (R.bySub[t.sub || 'other'] || 0) + v; R.n++;
      } else if (t.kind === 'expense') {
        const v = cv(idx, txAmount(t), txCur(t), cur, t.date);
        R.expense += v; R.byCat[t.cat || 'Ostalo'] = (R.byCat[t.cat || 'Ostalo'] || 0) + v;
        const s = txSrcType(t); R.bySrc[s] = (R.bySrc[s] || 0) + v; R.n++;
      }
    }
    R.savings = R.income - R.expense;
    R.rate = R.income > 0 ? R.savings / R.income : null;
    return R;
  }
  function monthlySeries(S, idx, cur, n, endKey) {
    endKey = endKey || monthKey(today());
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const k = addMonthKey(endKey, -i);
      const f = flows(S, idx, monthStart(k), monthEnd(k), cur);
      out.push({ key: k, income: f.income, expense: f.expense, savings: f.savings, bySub: f.bySub });
    }
    return out;
  }

  /* ---------- gorivo ---------- */
  function fuelStats(entries) {
    const es = entries.filter((e) => e.odo != null && isFinite(e.odo)).sort((a, b) => a.odo - b.odo);
    let km = 0, l = 0, cost = 0;
    for (let i = 1; i < es.length; i++) {
      const d = es[i].odo - es[i - 1].odo;
      if (d > 0) { km += d; l += es[i].liters; cost += es[i].total; }
    }
    return { km, liters: l, consumption: km > 0 ? (l / km) * 100 : null, costPerKm: km > 0 ? cost / km : null };
  }

  /* ---------- CSV ---------- */
  function txCsv(S, nameOf) {
    const q = (s) => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
    const rows = [['Datum', 'Tip', 'Podtip', 'Iznos', 'Valuta', 'Kategorija', 'Iz', 'Na', 'Opis'].map(q).join(';')];
    for (const t of S.tx.slice().sort((a, b) => (a.date < b.date ? -1 : 1))) {
      const out = t.legs.filter((l) => l.amt < 0), inn = t.legs.filter((l) => l.amt > 0);
      const nm = (ls) => [...new Set(ls.map((l) => nameOf(l.loc)))].join(', ');
      const amt = t.kind === 'transfer' || t.kind === 'dep_open' || t.kind === 'dep_close' ? sumAbs(out) : txAmount(t);
      rows.push([t.date, KINDS[t.kind] || t.kind, SUBS[t.sub] || '', String(amt).replace('.', ','), txCur(t), t.cat, nm(out), nm(inn), t.desc].map(q).join(';'));
    }
    return '﻿' + rows.join('\r\n');
  }
  const sumAbs = (ls) => Math.abs(r2(ls.reduce((s, l) => s + l.amt, 0)));

  return {
    CURS, DENOMS, SYM, MONTHS, MON_S, DAYS, DEF_EXP_CATS, DEF_INC_CATS, SUBS, KINDS,
    r2, uid, ymd, today, daysBetween, addDays, addMonths, monthKey, monthStart, monthEnd, addMonthKey, weekStart, fmtDate, fmtMonth, fmtMonthS, dayName,
    fmtNum, fmtMoney, parseNum,
    rateIndex, rateInfo, rateAt, convert, cv, latestRateDate, parseRatesJson,
    locType, locId, notesSum, noteLegs, endLegs, newTx, expenseTx, incomeTx, adjustTx, transferTx, sumByCur, txBalanced, txCur, txAmount, txSrcType,
    balMap, locValue, totals, netWorthAt, netWorthSeries, needRates, negatives,
    safeNotes, validateSafe, autoNotes, depositCalc, periodRange, flows, monthlySeries, fuelStats, txCsv, sumAbs,
  };
});
