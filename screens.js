/* Ekrani */
const T0 = () => Core.today();
const sortedTx = (arr) => (arr || S.tx).slice().sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.ts - a.ts));
const head = (title, sub, right = '') => `<div class="top"><div><div class="ttl">${title}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div style="display:flex;gap:8px">${right}</div></div>`;
const backBtn = (to, label) => `<a class="back" href="#/${to}">${ic('back')} ${label}</a>`;
const setBtn = `<button class="iconbtn" data-go="settings" aria-label="Podešavanja">${ic('gear')}</button>`;
const empty = (t, btn) => `<div class="empty">${t}${btn || ''}</div>`;

function rateStatus() {
  const real = S.rates.filter((r) => r.src !== 'sample'), idxR = Core.rateIndex(real.length ? real : S.rates);
  const date = Core.latestRateDate(idxR), meta = S.kv.rateMeta || {};
  const sampleOnly = !real.length && S.rates.length;
  const age = date ? Core.daysBetween(date, T0()) : null;
  const stale = date && (age > 3 || (age > 0 && meta.failed));
  return { date, none: !S.rates.length, sampleOnly, stale, meta, age };
}
function rateBadge() {
  const r = rateStatus();
  if (r.none) return '<span class="badge amber">nema kursa</span>';
  if (r.sampleOnly) return '<span class="badge amber">uzorak kursa</span>';
  return `<span class="badge ${r.stale ? 'red' : ''}">NBS kurs: ${fmtDate(r.date)}${r.stale ? ' · zastareo' : ''}</span>`;
}

/* ---------- red transakcije ---------- */
function txMeta(t) {
  const k = t.kind, cur = Core.txCur(t);
  let icon = 'cart', cls = 'out', sign = '−', title = t.desc || t.cat || Core.KINDS[k], sub = '', amt = Core.txAmount(t), shownCur = cur, pc = 'neg';
  if (k === 'expense') { icon = t.cat === 'Gorivo' ? 'fuel' : 'cart'; sub = `${t.cat || 'Rashod'} · ${locName(t.legs[0].loc)}`; }
  else if (k === 'income' || k === 'interest') { icon = k === 'interest' ? 'percent' : t.sub === 'photoshop' ? 'layers' : t.sub === 'salary' ? 'brief' : 'down'; cls = 'in'; sign = '+'; pc = 'pos'; sub = `${Core.SUBS[t.sub] || t.cat || 'Prihod'} · ${locName(t.legs[0].loc)}`; }
  else if (['transfer', 'dep_open', 'dep_close'].includes(k)) { icon = k === 'transfer' ? 'swap' : 'coin'; cls = 'tr'; sign = ''; pc = ''; const f = t.meta.from, to = t.meta.to; if (f) { amt = f.amt; shownCur = f.cur; sub = `${locName(f.loc)} → ${locName(to.loc)}`; } title = t.desc || Core.KINDS[k]; }
  else { icon = 'edit'; cls = ''; const net = t.legs.reduce((s, l) => s + l.amt, 0); amt = Math.abs(net); sign = net >= 0 ? '+' : '−'; pc = net >= 0 ? 'pos' : 'neg'; sub = locName(t.legs[0].loc); }
  return { icon, cls, sign, title, sub, amt, cur: shownCur, pc };
}
function txRow(t, o = {}) {
  const m = txMeta(t), conv = m.cur !== A.cur && m.pc ? `<span>≈ ${dm(toD(m.amt, m.cur, t.date))}</span>` : '';
  const sl = o.notes ? t.legs.filter((l) => l.loc === 'safe') : [];
  return `<button class="item" data-act="tx-open" data-id="${t.id}"><div class="ic ${m.cls}">${ic(m.icon)}</div><div class="mid"><div class="t">${E(m.title)}</div><div class="d">${E(m.sub)}${sl.length ? ' · ' + sl.map((l) => `${l.n > 0 ? '+' : '−'}${Math.abs(l.n)}×${l.denom}`).join(' ') : ''}</div></div>
    <div class="amt"><b class="num ${m.pc}">${m.sign}${fmtMoney(m.amt, m.cur)}</b>${conv}</div></button>`;
}
function groupByDay(list, o) {
  let h = '', last = '';
  for (const t of list) { if (t.date !== last) { last = t.date; h += `<div class="dayh">${Core.dayName(t.date)}, ${fmtDate(t.date)}</div>`; } h += txRow(t, o); }
  return h;
}
const fin = (t) => t.kind === 'income' || t.kind === 'interest';

/* ---------- HOME ---------- */
function homeScreen() {
  const td = T0(), tt = Core.totals(S, A.idx, A.cur, td), miss = Core.needRates(S, A.idx);
  const ser = Core.netWorthSeries(S, A.idx, A.cur, Core.addDays(td, -30), td, 30), delta = tt.total - ser[0].v;
  const mk = Core.monthKey(td), fm = Core.flows(S, A.idx, Core.monthStart(mk), td, A.cur);
  const alerts = S.deposits.filter((d) => d.status === 'active').map((d) => ({ d, c: Core.depositCalc(d) })).filter((x) => x.c.alert).sort((a, b) => a.c.remaining - b.c.remaining);
  const ms = Core.monthlySeries(S, A.idx, A.cur, 6);
  const curItems = Object.keys(tt.byCur).filter((c) => Math.abs(tt.byCur[c]) > 0.004).map((c) => ({ label: c, v: Math.max(0, toD(tt.byCur[c], c, td)), raw: tt.byCur[c], cur: c }));
  const nwSer = Core.netWorthSeries(S, A.idx, A.cur, Core.addDays(td, -180), td, 40).map((p) => ({ label: fmtDate(p.date), v: p.v }));
  const lc = S.kv.lastChange, rs = rateStatus();
  const hasData = S.tx.length > 0;
  let h = head('Moje finansije', `${Core.dayName(td)[0].toUpperCase() + Core.dayName(td).slice(1)}, ${fmtDate(td)}`, setBtn);
  h += '<div class="fade">';
  if (miss.length || rs.none) h += `<button class="banner" data-act="rates-refresh">${ic('info')}<span>${rs.none ? 'NBS kursevi još nisu preuzeti.' : 'Nedostaju kursevi za: ' + miss.join(', ') + '.'} Dodirni da preuzmeš kurseve ili ih unesi ručno u Podešavanjima.</span></button>`;
  else if (rs.stale) h += `<button class="banner" data-act="rates-refresh">${ic('info')}<span>Kursevi su zastareli (poslednji NBS kurs: ${fmtDate(rs.date)}). Koristi se poslednji sačuvani kurs. Dodirni da pokušaš ponovo.</span></button>`;
  for (const x of alerts.slice(0, 3)) h += `<button class="banner ${x.c.alert === 'month' ? '' : 'red'}" data-act="dep-open" data-id="${x.d.id}">${ic('bell')}<span><b>${E(x.d.name)}</b> — ${x.c.remaining < 0 ? 'dospeo pre ' + -x.c.remaining + ' d' : x.c.remaining === 0 ? 'dospeva danas' : 'dospeva za ' + x.c.remaining + ' d (' + fmtDate(x.d.maturity) + ')'}.</span></button>`;
  if (hasData && (!S.kv.lastExport || Core.daysBetween(S.kv.lastExport.slice(0, 10), td) > 14)) h += `<button class="banner em" data-go="settings">${ic('download')}<span>Napravi rezervnu kopiju podataka (poslednja: ${S.kv.lastExport ? fmtDate(S.kv.lastExport.slice(0, 10)) : 'nikad'}).</span></button>`;
  h += `<div class="hero"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">Ukupna neto vrednost</span><div class="seg" role="group">${['EUR', 'RSD'].map((c) => `<button data-act="set-cur" data-c="${c}" class="${A.cur === c ? 'on' : ''}">${c}</button>`).join('')}</div></div>
    <div class="big num" id="hero-n" data-v="${tt.total}">${bigNum(tt.total)}<small>${Core.SYM[A.cur]}</small></div><div class="alt num">≈ ${dmAlt(tt.total)}</div>
    <div class="row"><span class="pill ${delta < -0.5 ? 'neg' : ''}">${delta >= 0 ? '▲' : '▼'} ${dm(Math.abs(delta), { dec: 0 })} <span style="opacity:.7;font-weight:500">/ 30 dana</span></span>${Charts.sparkline(ser.map((p) => p.v), { w: 120, h: 38 })}</div></div>`;
  h += `<div class="grid2" style="margin-top:12px">
    <button class="card mini" data-go="assets/cash"><div class="ic">${ic('coin')}</div><div class="l">Gotovina</div><div class="v num">${dm(tt.cash, { dec: A.cur === 'RSD' ? 0 : 2 })}</div></button>
    <button class="card mini" data-go="assets/accounts"><div class="ic blue">${ic('bank')}</div><div class="l">Bankovni računi</div><div class="v num">${dm(tt.bank, { dec: A.cur === 'RSD' ? 0 : 2 })}</div></button>
    <button class="card mini" data-go="safe"><div class="ic amber">${ic('safe')}</div><div class="l">Sef / trezor</div><div class="v num">${dm(tt.safe, { dec: A.cur === 'RSD' ? 0 : 2 })}</div></button>
    <button class="card mini" data-go="assets/deposits"><div class="ic vio">${ic('percent')}</div><div class="l">Oročeni depoziti</div><div class="v num">${dm(tt.dep, { dec: A.cur === 'RSD' ? 0 : 2 })}</div></button></div>`;
  h += `<div class="qa"><button data-act="tx-new" data-t="expense"><span class="ic red">${ic('up')}</span>Rashod</button><button data-act="tx-new" data-t="salary"><span class="ic">${ic('down')}</span>Prihod</button><button data-act="tx-new" data-t="transfer"><span class="ic">${ic('swap')}</span>Prenos</button><button data-act="job-new"><span class="ic">${ic('layers')}</span>Posao</button></div>`;
  h += `<div class="sec"><h2>Ovaj mesec</h2><span class="muted small">${Core.fmtMonth(mk)}</span></div><div class="stats">
    <div class="stat"><div class="l">Prihodi</div><div class="v pos num">${dm(fm.income, { dec: 0 })}</div></div><div class="stat"><div class="l">Rashodi</div><div class="v neg num">${dm(fm.expense, { dec: 0 })}</div></div>
    <div class="stat"><div class="l">Ušteda</div><div class="v num ${fm.savings < 0 ? 'neg' : ''}">${dm(fm.savings, { dec: 0 })}</div></div><button class="stat" data-go="photoshop" style="text-align:left"><div class="l">Photoshop prihod</div><div class="v num">${dm(fm.bySub.photoshop, { dec: 0 })}</div></button></div>`;
  h += `<div class="card"><h3>Prihodi i rashodi · 6 meseci</h3>${Charts.bars('home-bars', ms.map((m) => ({ label: Core.fmtMonthS(m.key).split(' ')[0], a: m.income, b: m.expense })), { fmt: (v) => dm(v, { dec: 0 }) })}</div>
    <div class="card"><h3>Neto vrednost · 6 meseci</h3>${Charts.area('home-nw', nwSer, { fmt: (v) => dm(v, { dec: 0 }) })}</div>
    <div class="card"><h3>Raspodela po valutama</h3>${Charts.donut(curItems.map((i) => ({ label: i.label, v: i.v, raw: i })), { centerTop: 'ukupno', centerBottom: A.cur, fmtV: (it) => fmtMoney(it.raw.raw, it.raw.cur, { dec: 0 }) })}</div>`;
  h += `<div class="sec"><h2>Poslednje transakcije</h2><a data-go="tx">Sve</a></div><div class="card" style="padding:4px 14px">${S.tx.length ? sortedTx().slice(0, 6).map((t) => txRow(t)).join('') : empty('Još nema transakcija.<br><span class="small">Dodaj prvu dugmetom +</span>')}</div>`;
  h += `<div class="sec"><h2>Alati</h2></div><div class="grid2"><button class="card mini" data-go="income"><div class="ic">${ic('brief')}</div><div class="l">Prihodi</div><div class="s">Plata · Photoshop · ostalo</div></button><button class="card mini" data-go="expenses"><div class="ic red">${ic('cart')}</div><div class="l">Rashodi</div><div class="s">Filteri i statistika</div></button><button class="card mini" data-go="photoshop"><div class="ic vio">${ic('layers')}</div><div class="l">Photoshop biznis</div></button><button class="card mini" data-go="fuel"><div class="ic amber">${ic('fuel')}</div><div class="l">Gorivo i vozila</div></button></div>`;
  h += `<div class="muted xs" style="text-align:center;margin-top:22px;line-height:1.7">${rateBadge()}<br>Poslednja izmena podataka: ${lc ? new Date(lc).toLocaleString('sr-Latn-RS', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}${S.tx.some((t) => t.sample) ? '<br><span class="amber">U aplikaciji su uzorci podataka (Podešavanja → ukloni)</span>' : ''}</div></div>`;
  return h;
}

/* ---------- TRANSAKCIJE ---------- */
function txFilter() {
  const f = A.f.tx || (A.f.tx = { q: '', type: 'all', per: 'all', cat: '', loc: '', sort: 'date-desc', limit: 60 }), td = T0();
  let list = S.tx.filter((t) => {
    if (f.type === 'expense' && t.kind !== 'expense') return false; if (f.type === 'income' && !fin(t)) return false;
    if (f.type === 'transfer' && !['transfer', 'dep_open', 'dep_close'].includes(t.kind)) return false; if (f.type === 'safe' && !t.legs.some((l) => l.loc === 'safe')) return false; if (f.type === 'adjust' && t.kind !== 'adjust') return false;
    if (f.per === 'today' && t.date !== td) return false; if (f.per === 'week' && t.date < Core.weekStart(td)) return false; if (f.per === 'month' && Core.monthKey(t.date) !== Core.monthKey(td)) return false; if (f.per === 'year' && t.date.slice(0, 4) !== td.slice(0, 4)) return false;
    if (f.from && t.date < f.from) return false; if (f.to && t.date > f.to) return false;
    if (f.cat && t.cat !== f.cat) return false; if (f.loc && !t.legs.some((l) => l.loc === f.loc)) return false;
    if (f.q) { const s = f.q.toLowerCase(); const hay = [t.desc, t.cat, Core.KINDS[t.kind], Core.SUBS[t.sub], t.meta.employer, t.legs.map((l) => locName(l.loc)).join(' '), String(Core.txAmount(t)), Core.txCur(t)].join(' ').toLowerCase(); if (!hay.includes(s)) return false; }
    return true;
  });
  if (f.sort === 'date-desc') list = sortedTx(list); else if (f.sort === 'date-asc') list = sortedTx(list).reverse(); else { const v = (t) => toD(txMeta(t).amt, txMeta(t).cur, t.date); list.sort((a, b) => (f.sort === 'amt-desc' ? v(b) - v(a) : v(a) - v(b))); }
  return { f, list };
}
function txScreen() {
  const { f, list } = txFilter();
  const inc = list.filter(fin).reduce((s, t) => s + toD(Core.txAmount(t), Core.txCur(t), t.date), 0), exp = list.filter((t) => t.kind === 'expense').reduce((s, t) => s + toD(Core.txAmount(t), Core.txCur(t), t.date), 0);
  const chips = (key, arr) => `<div class="chips">${arr.map(([v, l]) => `<button class="chip ${f[key] === v ? 'on' : ''}" data-act="tx-f" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
  let h = head('Transakcije', `${list.length} stavki`, `<button class="iconbtn" data-act="tx-filters" aria-label="Filteri">${ic('list')}</button>`);
  h += `<div class="search">${ic('search')}<input id="tx-q" placeholder="Pretraga: opis, kategorija, račun…" value="${E(f.q)}" autocomplete="off"></div>`;
  h += chips('type', [['all', 'Sve'], ['expense', 'Rashodi'], ['income', 'Prihodi'], ['transfer', 'Prenosi'], ['safe', 'Sef'], ['adjust', 'Korekcije']]) + chips('per', [['all', 'Sve vreme'], ['today', 'Danas'], ['week', 'Nedelja'], ['month', 'Mesec'], ['year', 'Godina']]);
  if (f.cat || f.loc || f.from || f.to) h += `<div class="chips"><button class="chip on" data-act="tx-clear">Filteri: ${[f.cat, f.loc && locName(f.loc), f.from && 'od ' + fmtDate(f.from), f.to && 'do ' + fmtDate(f.to)].filter(Boolean).map(E).join(', ')} ✕</button></div>`;
  h += `<div class="stats" style="margin:8px 0 6px"><div class="stat"><div class="l">Prihodi (izabrano)</div><div class="v pos num">${dm(inc, { dec: 0 })}</div></div><div class="stat"><div class="l">Rashodi (izabrano)</div><div class="v neg num">${dm(exp, { dec: 0 })}</div></div></div>`;
  h += `<div class="card" style="padding:2px 14px 8px">${list.length ? groupByDay(list.slice(0, f.limit)) + (list.length > f.limit ? `<button class="btn ghost" style="margin-top:12px" data-act="tx-more">Prikaži još (${list.length - f.limit})</button>` : '') : empty('Nema transakcija za izabrane filtere.')}</div>`;
  return h;
}
function txFiltersSheet() {
  const f = A.f.tx; const cats = [...new Set(S.tx.map((t) => t.cat).filter(Boolean))].sort();
  openSheet('Filteri i sortiranje', `<form id="sf" class="f" novalidate>${fld('Kategorija', sel('cat', [{ v: '', l: 'Sve kategorije' }, ...cats.map((c) => ({ v: c, l: c }))], f.cat))}${fld('Lokacija / račun', sel('loc', [{ v: '', l: 'Sve lokacije' }, ...locOptions({ all: true })], f.loc))}
    <div class="row2">${fld('Od datuma', inp('from', f.from || '', 'type="date"'))}${fld('Do datuma', inp('to', f.to || '', 'type="date"'))}</div>
    ${fld('Sortiranje', sel('sort', [{ v: 'date-desc', l: 'Datum — najnovije prvo' }, { v: 'date-asc', l: 'Datum — najstarije prvo' }, { v: 'amt-desc', l: 'Iznos — najveći prvo' }, { v: 'amt-asc', l: 'Iznos — najmanji prvo' }], f.sort))}<button class="btn" type="submit">Primeni</button></form>`, {
    async onSubmit(v) { Object.assign(f, { cat: v.cat, loc: v.loc, from: v.from, to: v.to, sort: v.sort, limit: 60 }); closeSheet(); render(false); },
  });
}

/* ---------- SEF ---------- */
function safeSeries() {
  const td = T0(), first = S.tx.filter((t) => t.legs.some((l) => l.loc === 'safe')).map((t) => t.date).sort()[0]; if (!first) return [];
  const from = Core.daysBetween(first, td) > 180 ? Core.addDays(td, -180) : first, n = Math.max(1, Core.daysBetween(from, td)), step = Math.max(1, Math.ceil(n / 30)), out = [];
  const val = (d) => { const m = Core.balMap({ tx: S.tx.filter((t) => t.legs.some((l) => l.loc === 'safe')) }, d); return Core.locValue(A.idx, m.safe, A.cur, d); };
  for (let d = from; d < td; d = Core.addDays(d, step)) out.push({ label: fmtDate(d), v: val(d) }); out.push({ label: fmtDate(td), v: val(td) }); return out;
}
function safeScreen() {
  const td = T0(), notes = Core.safeNotes(S), tt = Core.totals(S, A.idx, A.cur, td), sbal = tt.bal.safe || {};
  let h = head('Sef', 'Fizička gotovina u trezoru', setBtn);
  h += `<div class="hero" style="padding-bottom:18px"><div class="lbl">Ukupna vrednost sefa</div><div class="big num">${bigNum(tt.safe)}<small>${Core.SYM[A.cur]}</small></div><div class="alt num">≈ ${dmAlt(tt.safe)} · po NBS srednjem kursu</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${Core.CURS.map((c) => `<span class="pill" style="background:rgba(255,255,255,.1);color:#eef5f2">${fmtMoney(sbal[c] || 0, c, { dec: 0 })}</span>`).join('')}</div></div>`;
  h += '<div class="fade">';
  for (const c of Core.CURS) {
    const dr = A.safeDraft[c] || {}, dn = Object.keys(dr).filter((d) => dr[d]), cur = sbal[c] || 0, dsum = dn.reduce((s, d) => s + d * dr[d], 0);
    h += `<div class="card"><div class="cur-h"><h3 style="margin:0">${c}</h3><div class="tot num">${fmtMoney(cur + dsum, c)}</div></div>`;
    h += Core.DENOMS[c].slice().reverse().map((d) => { const n = notes[c][d], dl = dr[d] || 0; return `<div class="den"><div>${billCell(c, d)}</div><div class="sub"><b class="num">${fmtMoney((n + dl) * d, c, { dec: 0 })}</b><br>${n + dl} kom</div>
      <div class="step"><button data-act="sden" data-c="${c}" data-d="${d}" data-s="-1" aria-label="Ukloni novčanicu">−</button><input name="sd_${c}_${d}" data-c="${c}" data-d="${d}" value="${n + dl}" inputmode="numeric"><button data-act="sden" data-c="${c}" data-d="${d}" data-s="1" aria-label="Dodaj novčanicu">+</button><span class="chg">${dl ? (dl > 0 ? '+' : '−') + Math.abs(dl) : ''}</span></div></div>`; }).join('');
    if (dn.length) h += `<div class="savebar"><span>Nesačuvano: ${fmtMoney(dsum, c, { plus: true })}</span><button class="btn" data-act="safe-save" data-c="${c}">Sačuvaj</button><button class="btn ghost sm" data-act="safe-reset" data-c="${c}" style="width:auto">Poništi</button></div>`;
    h += '</div>';
  }
  const ser = safeSeries(); if (ser.length > 2) h += `<div class="card"><h3>Rast sefa</h3>${Charts.area('safe-g', ser, { fmt: (v) => dm(v, { dec: 0 }) })}</div>`;
  const hist = sortedTx(S.tx.filter((t) => t.legs.some((l) => l.loc === 'safe')));
  h += `<div class="sec"><h2>Istorija sefa</h2><span class="muted small">${hist.length} unosa</span></div><div class="card" style="padding:2px 14px 8px">${hist.length ? groupByDay(hist.slice(0, 25), { notes: true }) : empty('Sef je prazan. Dodaj novčanice dugmetom + iznad.')}</div></div>`;
  return h;
}

/* ---------- IMOVINA ---------- */
function assetsScreen() {
  const tab = A.params[0] || 'accounts', td = T0(), tt = Core.totals(S, A.idx, A.cur, td);
  const tabs = `<div class="chips">${[['accounts', 'Računi'], ['deposits', 'Depoziti'], ['cash', 'Gotovina']].map(([k, l]) => `<a class="chip ${tab === k ? 'on' : ''}" href="#/assets/${k}">${l}</a>`).join('')}</div>`;
  let h = head('Imovina', 'Računi, depoziti i gotovina', setBtn) + tabs;
  if (tab === 'accounts') {
    h += `<div class="card"><h3>Ukupno na računima</h3><div class="num" style="font-size:30px;font-weight:700;letter-spacing:-.03em">${dm(tt.bank)}</div><div class="muted">≈ ${dmAlt(tt.bank)}</div></div><div class="sp"></div>`;
    h += S.accounts.length ? S.accounts.map((a) => { const b = (tt.bal['bank:' + a.id] || {})[a.cur] || 0; return `<button class="card item" style="margin-bottom:10px;padding:14px" data-go="account/${a.id}"><div class="ic blue">${ic('bank')}</div><div class="mid"><div class="t">${E(a.name)}${a.archived ? ' <span class="badge">arhiviran</span>' : ''}</div><div class="d">${E(a.bank)} · ${a.cur}</div></div><div class="amt"><b class="num">${fmtMoney(b, a.cur)}</b>${a.cur !== A.cur ? `<span>≈ ${dm(toD(b, a.cur))}</span>` : ''}</div></button>`; }).join('') : empty('Nema bankovnih računa.');
    h += `<button class="btn" data-act="acc-new">${ic('plus')} Dodaj račun</button>`;
  } else if (tab === 'deposits') h += depositsTab(tt);
  else {
    const cb = tt.bal.cash || {};
    h += `<div class="card"><h3>Gotovina u novčaniku</h3><div class="num" style="font-size:30px;font-weight:700;letter-spacing:-.03em">${dm(tt.cash)}</div><div class="muted">≈ ${dmAlt(tt.cash)}</div></div><div class="sp"></div><div class="info" style="margin-bottom:12px">Obična gotovina (bez apoena). Fizički novac iz trezora vodi se zasebno u delu „Sef“.</div>`;
    h += `<div class="card" style="padding:4px 14px">${Core.CURS.map((c) => `<div class="item" style="cursor:default"><div class="ic">${ic('coin')}</div><div class="mid"><div class="t">${c}</div></div><div class="amt"><b class="num ${(cb[c] || 0) < 0 ? 'neg' : ''}">${fmtMoney(cb[c] || 0, c)}</b></div><button class="btn ghost sm" data-act="cash-adj" data-c="${c}">Korekcija</button></div>`).join('')}</div>`;
    const ct = sortedTx(S.tx.filter((t) => t.legs.some((l) => l.loc === 'cash'))).slice(0, 15);
    h += `<div class="sec"><h2>Poslednje u gotovini</h2></div><div class="card" style="padding:2px 14px 8px">${ct.length ? groupByDay(ct) : empty('Nema transakcija.')}</div>`;
  }
  return h;
}
function depositsTab(tt) {
  const act = S.deposits.filter((d) => d.status === 'active'), all = S.deposits.slice().sort((a, b) => (a.status === 'active' ? 0 : 1) - (b.status === 'active' ? 0 : 1) || (a.maturity < b.maturity ? -1 : 1));
  const tot = act.reduce((s, d) => s + toD(d.principal, d.cur), 0), intr = act.reduce((s, d) => s + toD(Core.depositCalc(d).interest, d.cur, d.maturity), 0);
  const byBank = {}, byCur = {}; act.forEach((d) => { byBank[d.bank] = (byBank[d.bank] || 0) + toD(d.principal, d.cur); byCur[d.cur] = (byCur[d.cur] || 0) + d.principal; });
  let h = `<div class="card"><h3>Ukupno oročeno</h3><div class="num" style="font-size:30px;font-weight:700;letter-spacing:-.03em">${dm(tt.dep)}</div><div class="muted">≈ ${dmAlt(tt.dep)} · očekivana kamata: <b class="pos">${dm(intr, { dec: 0 })}</b></div></div><div class="sp"></div>`;
  if (act.length) {
    h += `<div class="grid2"><div class="card"><h3>Po banci</h3>${Charts.hbars(Object.entries(byBank).map(([l, v]) => ({ label: l, v })), { fmt: (v) => dm(v, { dec: 0 }) })}</div><div class="card"><h3>Po valuti</h3>${Charts.hbars(Object.entries(byCur).map(([l, v]) => ({ label: l, v: toD(v, l) })), { fmt: (v) => dm(v, { dec: 0 }) })}</div></div><div class="sp"></div>`;
  }
  h += all.length ? all.map((d) => { const c = Core.depositCalc(d), al = { overdue: ['red', 'Dospeo'], today: ['red', 'Danas'], week: ['amber', c.remaining + ' d'], month: ['amber', c.remaining + ' d'] }[c.alert];
    return `<button class="card" style="width:100%;text-align:left;margin-bottom:10px" data-act="dep-open" data-id="${d.id}"><div style="display:flex;justify-content:space-between;gap:10px"><div><div style="font-weight:650">${E(d.name)}</div><div class="muted small">${E(d.bank)} · ${fmtNum(d.rate)} % · do ${fmtDate(d.maturity)}</div></div><div style="text-align:right"><div class="num" style="font-weight:700">${fmtMoney(d.principal, d.cur)}</div>${d.status === 'active' ? `<div class="small ${al ? al[0] : 'muted'}">${al ? al[1] : c.remaining + ' d'}</div>` : `<span class="badge">${{ withdrawn: 'isplaćen', renewed: 'obnovljen', completed: 'završen' }[d.status]}</span>`}</div></div>
      ${d.status === 'active' ? `<div class="prog"><i style="width:${Math.round(c.progress * 100)}%"></i></div><div style="display:flex;justify-content:space-between" class="small muted"><span>Kamata: <b class="pos">${fmtMoney(c.interest, d.cur)}</b></span><span>Na dospeću: ${fmtMoney(c.total, d.cur)}</span></div>` : ''}</button>`; }).join('') : empty('Nema oročenih depozita.');
  h += `<button class="btn" data-act="dep-new">${ic('plus')} Novi depozit</button>`;
  // kalendar dospeća
  const mk = A.f.calMonth || Core.monthKey(T0()), [yy, mm] = mk.split('-').map(Number), first = new Date(Date.UTC(yy, mm - 1, 1)).getUTCDay(), dim = new Date(Date.UTC(yy, mm, 0)).getUTCDate(), off = (first + 6) % 7;
  const mats = {}; act.forEach((d) => { if (Core.monthKey(d.maturity) === mk) mats[+d.maturity.slice(8)] = Core.depositCalc(d); });
  let cells = ['P', 'U', 'S', 'Č', 'P', 'S', 'N'].map((x) => `<div class="dh">${x}</div>`).join('') + '<div></div>'.repeat(off);
  for (let d = 1; d <= dim; d++) { const date = `${mk}-${String(d).padStart(2, '0')}`, c = mats[d]; cells += `<div class="cd ${date === T0() ? 'today' : ''} ${c ? 'mat ' + (c.remaining < 0 || c.remaining === 0 ? 'd' : c.remaining <= 30 ? 'w' : '') : ''}">${d}</div>`; }
  const upc = act.filter((d) => Core.monthKey(d.maturity) === mk).sort((a, b) => (a.maturity < b.maturity ? -1 : 1));
  h += `<div class="sec"><h2>Kalendar dospeća</h2><span><button class="iconbtn" style="display:inline-grid;width:34px;height:34px" data-act="cal-prev">${ic('back')}</button> <button class="iconbtn" style="display:inline-grid;width:34px;height:34px;transform:rotate(180deg)" data-act="cal-next">${ic('back')}</button></span></div><div class="card"><h3>${Core.fmtMonth(mk)}</h3><div class="cal">${cells}</div>
    ${upc.length ? upc.map((d) => `<div class="kv"><span>${fmtDate(d.maturity)} · ${E(d.name)}</span><b>${fmtMoney(Core.depositCalc(d).total, d.cur)}</b></div>`).join('') : '<div class="muted small" style="margin-top:10px">Nema dospeća u ovom mesecu.</div>'}</div>`;
  return h;
}
function accountScreen() {
  const id = A.params[0], a = S.accounts.find((x) => x.id === id); if (!a) return backBtn('assets', 'Imovina') + empty('Račun ne postoji.');
  const loc = 'bank:' + id, bal = (Core.balMap(S)[loc] || {})[a.cur] || 0, list = sortedTx(S.tx.filter((t) => t.legs.some((l) => l.loc === loc)));
  const btn = (act, ico, l, extra = '') => `<button data-act="${act}" ${extra}><span class="ic">${ic(ico)}</span>${l}</button>`;
  return backBtn('assets/accounts', 'Računi') + head(E(a.name), E(a.bank) + ' · ' + a.cur, `<button class="iconbtn" data-act="acc-edit" data-id="${id}">${ic('edit')}</button>`) +
    `<div class="hero"><div class="lbl">Stanje računa</div><div class="big num">${fmtNum(bal, 2)}<small>${a.cur}</small></div><div class="alt num">≈ ${a.cur === 'RSD' ? fmtMoney(Core.cv(A.idx, bal, 'RSD', 'EUR', T0()), 'EUR') : fmtMoney(Core.cv(A.idx, bal, a.cur, 'RSD', T0()), 'RSD', { dec: 0 })}${a.cur !== 'EUR' && a.cur !== 'RSD' ? ' · ' + fmtMoney(Core.cv(A.idx, bal, a.cur, 'EUR', T0()), 'EUR') : a.cur === 'EUR' ? ' · ' + dm(toD(bal, 'EUR')) : ''}</div></div>
    <div class="qa" style="grid-template-columns:repeat(4,1fr)">${btn('acc-act', 'down', 'Priliv', `data-k="in" data-id="${id}"`)}${btn('acc-act', 'up', 'Uplata', `data-k="dep" data-id="${id}"`)}${btn('acc-act', 'download', 'Isplata', `data-k="wd" data-id="${id}"`)}${btn('acc-act', 'swap', 'Prenos', `data-k="tr" data-id="${id}"`)}</div>
    <div style="margin-top:10px"><button class="btn ghost" data-act="acc-act" data-k="adj" data-id="${id}">Korekcija stanja</button></div>${a.notes ? `<div class="muted small" style="margin-top:10px">${E(a.notes)}</div>` : ''}
    <div class="sec"><h2>Transakcije</h2></div><div class="card" style="padding:2px 14px 8px">${list.length ? groupByDay(list) : empty('Nema transakcija na ovom računu.')}</div>`;
}

/* ---------- ANALITIKA ---------- */
function anScreen() {
  const f = A.f.an || (A.f.an = { p: '6m' }), td = T0(), r = Core.periodRange(f.p, td, f.p === 'custom' ? { from: f.from || Core.addMonths(td, -1), to: f.to || td } : null);
  const first = S.tx.map((t) => t.date).sort()[0] || td; if (f.p === 'all') r.from = first;
  const fl = Core.flows(S, A.idx, r.from, r.to, A.cur), days = Math.max(1, Core.daysBetween(r.from, r.to) + 1);
  const nwS = Core.netWorthSeries(S, A.idx, A.cur, r.from < first ? first : r.from, r.to, 40), nw0 = nwS[0].v, nw1 = nwS[nwS.length - 1].v;
  const tt = Core.totals(S, A.idx, A.cur, r.to), nMonths = Math.min(12, Math.max(2, Math.round(days / 30)));
  const ms = Core.monthlySeries(S, A.idx, A.cur, nMonths), salary = ms.map((m) => ({ label: Core.fmtMonthS(m.key).split(' ')[0], v: m.bySub.salary }));
  const catItems = Object.entries(fl.byCat).sort((a, b) => b[1] - a[1]).map(([label, v]) => ({ label, v })), srcL = { cash: 'Gotovina', bank: 'Bankovni račun', safe: 'Sef' };
  const incItems = [['Plata', fl.bySub.salary], ['Photoshop', fl.bySub.photoshop], ['Ostali prihodi', fl.bySub.other], ['Kamate', fl.bySub.interest]].filter((x) => x[1] > 0).map(([label, v]) => ({ label, v }));
  const fmtD = (v) => dm(v, { dec: 0 });
  const nwm = []; for (let i = 5; i >= 0; i--) { const k = Core.addMonthKey(Core.monthKey(td), -i), a = Core.netWorthAt(S, A.idx, A.cur, Core.addDays(Core.monthStart(k), -1)), b = Core.netWorthAt(S, A.idx, A.cur, k === Core.monthKey(td) ? td : Core.monthEnd(k)); nwm.push({ k, d: b - a, b }); }
  const yrs = [...new Set(S.tx.map((t) => t.date.slice(0, 4)))].sort().slice(-3).map((y) => ({ y, d: Core.netWorthAt(S, A.idx, A.cur, y === td.slice(0, 4) ? td : y + '-12-31') - Core.netWorthAt(S, A.idx, A.cur, (y - 1) + '-12-31') }));
  const interestEarned = fl.bySub.interest + 0, safeS = safeSeries();
  let h = head('Analitika', `${fmtDate(r.from)} – ${fmtDate(r.to)}`, setBtn);
  h += `<div class="chips">${[['1m', '1 mesec'], ['3m', '3 meseca'], ['6m', '6 meseci'], ['1y', '1 godina'], ['all', 'Sve'], ['custom', 'Period…']].map(([v, l]) => `<button class="chip ${f.p === v ? 'on' : ''}" data-act="an-p" data-v="${v}">${l}</button>`).join('')}</div>`;
  if (f.p === 'custom') h += `<div class="row2" style="margin:6px 0"><div class="fld"><label>Od</label><input type="date" id="an-from" value="${r.from}"></div><div class="fld"><label>Do</label><input type="date" id="an-to" value="${r.to}"></div></div>`;
  if (!S.tx.length) return h + empty('Dodaj transakcije da bi se prikazala analitika.');
  h += '<div class="fade">';
  h += `<div class="sec" style="margin-top:12px"><h2>Neto vrednost</h2></div><div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-end;gap:8px"><div><div class="muted small">Ukupna imovina</div><div class="num" style="font-size:28px;font-weight:700;letter-spacing:-.03em">${dm(tt.total, { dec: 0 })}</div></div><span class="pill ${nw1 - nw0 < 0 ? 'neg' : ''}">${nw1 - nw0 >= 0 ? '▲' : '▼'} ${dm(Math.abs(nw1 - nw0), { dec: 0 })}</span></div>${Charts.area('an-nw', nwS.map((p) => ({ label: fmtDate(p.date), v: p.v })), { fmt: fmtD })}
    <div class="muted xs" style="margin-top:6px">Istorijska vrednost koristi NBS kurs na izabrani datum (ne današnji kurs).</div></div>
    <div class="card"><h3>Mesečne promene</h3>${nwm.map((m) => `<div class="kv"><span>${Core.fmtMonth(m.k)}</span><b class="${m.d >= 0 ? 'pos' : 'neg'}">${m.d >= 0 ? '+' : ''}${fmtD(m.d)}</b></div>`).join('')}</div>
    ${yrs.length ? `<div class="card"><h3>Godišnje promene</h3>${yrs.map((y) => `<div class="kv"><span>${y.y}.</span><b class="${y.d >= 0 ? 'pos' : 'neg'}">${y.d >= 0 ? '+' : ''}${fmtD(y.d)}</b></div>`).join('')}</div>` : ''}
    <div class="card"><h3>Raspodela po valutama</h3>${Charts.donut(Object.keys(tt.byCur).filter((c) => Math.abs(tt.byCur[c]) > 0.004).map((c) => ({ label: c, v: Math.max(0, toD(tt.byCur[c], c, r.to)), raw: { raw: tt.byCur[c], cur: c } })), { centerTop: 'ukupno', centerBottom: A.cur, fmtV: (it) => fmtMoney(it.raw.raw, it.raw.cur, { dec: 0 }) })}</div>`;
  h += `<div class="sec"><h2>Prihodi</h2></div><div class="stats"><div class="stat"><div class="l">Ukupno prihoda</div><div class="v pos num">${fmtD(fl.income)}</div></div><div class="stat"><div class="l">Ukupno rashoda</div><div class="v neg num">${fmtD(fl.expense)}</div></div></div>
    <div class="card" style="margin-top:12px"><h3>Plata po mesecima</h3>${Charts.singleBars('an-sal', salary, { fmt: fmtD, name: 'Plata' })}</div><div class="card"><h3>Izvori prihoda</h3>${Charts.hbars(incItems, { fmt: fmtD })}</div>
    <div class="card"><h3>Prihodi i rashodi po mesecima</h3>${Charts.bars('an-ie', ms.map((m) => ({ label: Core.fmtMonthS(m.key).split(' ')[0], a: m.income, b: m.expense })), { fmt: fmtD })}</div>`;
  h += `<div class="sec"><h2>Rashodi</h2></div><div class="card"><h3>Po kategorijama</h3>${Charts.hbars(catItems, { fmt: fmtD })}</div>
    <div class="card"><h3>Po izvoru plaćanja</h3>${Charts.donut(Object.entries(fl.bySrc).map(([k, v]) => ({ label: srcL[k] || k, v })), { centerTop: 'rashodi', centerBottom: fmtD(fl.expense).replace(/ .*/, '') })}</div>
    <div class="stats"><div class="stat"><div class="l">Prosečno dnevno</div><div class="v num">${fmtD(fl.expense / days)}</div></div><div class="stat"><div class="l">Najveća kategorija</div><div class="v" style="font-size:15px">${catItems[0] ? E(catItems[0].label) : '—'}</div></div></div>`;
  h += `<div class="sec"><h2>Štednja</h2></div><div class="stats"><div class="stat"><div class="l">Ušteđeno u periodu</div><div class="v num ${fl.savings < 0 ? 'neg' : 'pos'}">${fmtD(fl.savings)}</div></div><div class="stat"><div class="l">Stopa štednje</div><div class="v num">${fl.rate == null ? '—' : Math.round(fl.rate * 100) + ' %'}</div></div>
    <div class="stat"><div class="l">Bankovni računi</div><div class="v num">${fmtD(tt.bank)}</div></div><div class="stat"><div class="l">Oročeni depoziti</div><div class="v num">${fmtD(tt.dep)}</div></div><div class="stat"><div class="l">Sef</div><div class="v num">${fmtD(tt.safe)}</div></div><div class="stat"><div class="l">Zarađena kamata</div><div class="v pos num">${fmtD(interestEarned)}</div></div></div>
    <div class="card" style="margin-top:12px"><h3>Ušteda po mesecima</h3>${Charts.singleBars('an-sav', ms.map((m) => ({ label: Core.fmtMonthS(m.key).split(' ')[0], v: Math.max(0, m.savings) })), { fmt: fmtD, name: 'Ušteda' })}</div>${safeS.length > 2 ? `<div class="card"><h3>Rast sefa</h3>${Charts.area('an-safe', safeS, { fmt: fmtD })}</div>` : ''}</div>`;
  return h;
}

/* ---------- PHOTOSHOP ---------- */
function photoshopScreen() {
  const td = T0(), jobs = S.jobs.slice().sort((a, b) => (a.date < b.date ? 1 : -1)), paid = jobs.filter((j) => j.status === 'paid'), unpaid = jobs.filter((j) => j.status !== 'paid');
  const inD = (j) => toD(j.amount, j.cur, j.paidDate || j.date), mk = Core.monthKey(td), yr = td.slice(0, 4);
  const mRev = paid.filter((j) => Core.monthKey(j.paidDate || j.date) === mk).reduce((s, j) => s + inD(j), 0), yRev = paid.filter((j) => (j.paidDate || j.date).startsWith(yr)).reduce((s, j) => s + inD(j), 0);
  const totRev = paid.reduce((s, j) => s + inD(j), 0), unp = unpaid.reduce((s, j) => s + toD(j.amount, j.cur, td), 0);
  const months = []; for (let i = 11; i >= 0; i--) { const k = Core.addMonthKey(mk, -i); months.push({ label: Core.fmtMonthS(k).split(' ')[0], v: paid.filter((j) => Core.monthKey(j.paidDate || j.date) === k).reduce((s, j) => s + inD(j), 0) }); }
  const row = (j) => `<button class="item" data-act="job-open" data-id="${j.id}"><div class="ic ${j.status === 'paid' ? 'in' : ''}">${ic('layers')}</div><div class="mid"><div class="t">${E(j.client)}</div><div class="d">${E(j.service || '')} · ${fmtDate(j.date)}</div></div><div class="amt"><b class="num">${fmtMoney(j.amount, j.cur)}</b><span class="badge ${j.status === 'paid' ? 'em' : 'amber'}">${j.status === 'paid' ? 'plaćeno' : 'neplaćeno'}</span></div></button>`;
  return backBtn('home', 'Početna') + head('Photoshop biznis', 'Prihodi od usluga', `<button class="iconbtn" data-act="job-new">${ic('plus')}</button>`) +
    `<div class="hero"><div class="lbl">Prihod ovog meseca</div><div class="big num">${bigNum(mRev)}<small>${Core.SYM[A.cur]}</small></div><div class="alt num">Ovogodišnji prihod: ${dm(yRev, { dec: 0 })}</div></div>
    <div class="stats" style="margin-top:12px"><div class="stat"><div class="l">Završeni projekti</div><div class="v num">${paid.length}</div></div><div class="stat"><div class="l">Prosek po projektu</div><div class="v num">${paid.length ? dm(totRev / paid.length, { dec: 0 }) : '—'}</div></div><div class="stat"><div class="l">Neplaćene fakture</div><div class="v num ${unp > 0 ? 'amber' : ''}">${dm(unp, { dec: 0 })}</div></div><div class="stat"><div class="l">Ukupno zarađeno</div><div class="v num pos">${dm(totRev, { dec: 0 })}</div></div></div>
    <div class="card" style="margin-top:12px"><h3>Prihod po mesecima</h3>${Charts.singleBars('ps-m', months, { fmt: (v) => dm(v, { dec: 0 }), name: 'Prihod' })}</div>
    ${unpaid.length ? `<div class="sec"><h2>Neplaćeno (${unpaid.length})</h2></div><div class="card" style="padding:2px 14px">${unpaid.map(row).join('')}</div>` : ''}
    <div class="sec"><h2>Svi poslovi</h2></div><div class="card" style="padding:2px 14px">${paid.length ? paid.map(row).join('') : empty('Još nema plaćenih poslova.', '<br><button class="btn sm" style="margin-top:12px" data-act="job-new">Dodaj prvi posao</button>')}</div>`;
}

/* ---------- GORIVO ---------- */
function fuelScreen() {
  const td = T0(); if (!S.vehicles.length) return backBtn('home', 'Početna') + head('Gorivo', 'Vozila i potrošnja') + empty('Dodaj vozilo da bi pratio gorivo.', '<br><button class="btn sm" style="margin-top:12px" data-act="veh-new">Dodaj vozilo</button>');
  const vid = A.vehicle && S.vehicles.find((v) => v.id === A.vehicle) ? A.vehicle : 'all'; A.vehicle = vid === 'all' ? null : vid;
  const en = S.fuel.filter((f) => vid === 'all' || f.vehicleId === vid).sort((a, b) => (a.date < b.date ? 1 : -1)), cost = (f) => toD(f.total, f.cur, f.date);
  const mk = Core.monthKey(td), yr = td.slice(0, 4), mCost = en.filter((f) => Core.monthKey(f.date) === mk).reduce((s, f) => s + cost(f), 0), yCost = en.filter((f) => f.date.startsWith(yr)).reduce((s, f) => s + cost(f), 0);
  const lit = en.reduce((s, f) => s + f.liters, 0), spent = en.reduce((s, f) => s + cost(f), 0), avgP = lit ? spent / lit : null;
  const st = vid === 'all' ? null : Core.fuelStats(en.map((f) => ({ ...f, total: cost(f) }))), months = []; for (let i = 11; i >= 0; i--) { const k = Core.addMonthKey(mk, -i); months.push({ label: Core.fmtMonthS(k).split(' ')[0], v: en.filter((f) => Core.monthKey(f.date) === k).reduce((s, f) => s + cost(f), 0) }); }
  const pp = en.slice().reverse().map((f) => ({ label: fmtDate(f.date), v: toD(f.ppl, f.cur, f.date) }));
  return backBtn('home', 'Početna') + head('Gorivo', 'Troškovi i potrošnja', `<button class="iconbtn" data-act="fuel-new">${ic('plus')}</button>`) +
    `<div class="chips">${S.vehicles.map((v) => `<button class="chip ${vid === v.id ? 'on' : ''}" data-act="veh-sel" data-id="${v.id}">${E(v.name)}</button>`).join('')}<button class="chip ${vid === 'all' ? 'on' : ''}" data-act="veh-sel" data-id="">Sva vozila</button><button class="chip" data-act="veh-new">+ Vozilo</button>${vid !== 'all' ? `<button class="chip" data-act="veh-edit" data-id="${vid}">Uredi vozilo</button>` : ''}</div>
    <div class="stats"><div class="stat"><div class="l">Ovaj mesec</div><div class="v num">${dm(mCost, { dec: 0 })}</div></div><div class="stat"><div class="l">Ova godina</div><div class="v num">${dm(yCost, { dec: 0 })}</div></div><div class="stat"><div class="l">Ukupno litara</div><div class="v num">${fmtNum(lit, 1)} L</div></div><div class="stat"><div class="l">Prosečna cena / L</div><div class="v num">${avgP == null ? '—' : dm(avgP)}</div></div>
    <div class="stat"><div class="l">Potrošnja (L/100 km)</div><div class="v num">${st && st.consumption ? fmtNum(st.consumption, 2) : '—'}</div></div><div class="stat"><div class="l">Trošak po km</div><div class="v num">${st && st.costPerKm ? dm(st.costPerKm, { dec: 2 }) : '—'}</div></div></div>
    ${vid === 'all' ? '<div class="muted small" style="margin:8px 2px">Izaberi jedno vozilo za potrošnju i trošak po kilometru.</div>' : st && st.consumption == null ? '<div class="muted small" style="margin:8px 2px">Za potrošnju su potrebna bar dva sipanja sa unetom kilometražom.</div>' : ''}
    <div class="card" style="margin-top:12px"><h3>Trošak goriva po mesecima</h3>${Charts.singleBars('fu-m', months, { fmt: (v) => dm(v, { dec: 0 }), name: 'Gorivo' })}</div>${pp.length > 2 ? `<div class="card"><h3>Cena po litru</h3>${Charts.area('fu-p', pp, { fmt: (v) => dm(v, { dec: 2 }) })}</div>` : ''}
    <div class="sec"><h2>Sipanja</h2></div><div class="card" style="padding:2px 14px">${en.length ? en.map((f) => `<button class="item" data-act="fuel-open" data-id="${f.id}"><div class="ic">${ic('fuel')}</div><div class="mid"><div class="t">${fmtNum(f.liters, 2)} L · ${E(f.station || 'Pumpa')}</div><div class="d">${fmtDate(f.date)} · ${fmtMoney(f.ppl, f.cur)}/L${f.odo ? ' · ' + fmtNum(f.odo, 0) + ' km' : ''}</div></div><div class="amt"><b class="num neg">−${fmtMoney(f.total, f.cur)}</b></div></button>`).join('') : empty('Nema unosa.', '<br><button class="btn sm" style="margin-top:12px" data-act="fuel-new">Dodaj sipanje</button>')}</div>`;
}

/* ---------- PRIHODI ---------- */
function incomeScreen() {
  const td = T0(), yr = A.f.incYear || td.slice(0, 4), f = Core.flows(S, A.idx, yr + '-01-01', yr + '-12-31', A.cur);
  const salM = []; for (let m = 1; m <= 12; m++) { const k = yr + '-' + String(m).padStart(2, '0'); salM.push({ k, label: Core.MON_S[m - 1], v: Core.flows(S, A.idx, Core.monthStart(k), Core.monthEnd(k), A.cur).bySub.salary }); }
  const list = (sub) => sortedTx(S.tx.filter((t) => t.date.startsWith(yr) && fin(t) && (sub === 'other' ? t.sub !== 'salary' && t.sub !== 'photoshop' && t.kind !== 'interest' : t.sub === sub)));
  const sec = (title, arr) => `<div class="sec"><h2>${title}</h2></div><div class="card" style="padding:2px 14px 8px">${arr.length ? groupByDay(arr) : empty('Nema unosa.')}</div>`;
  const cmp = salM.filter((m) => m.v > 0).slice(-6);
  return backBtn('home', 'Početna') + head('Prihodi', 'Plata, Photoshop i ostalo', `<button class="iconbtn" data-act="inc-year" data-s="-1">${ic('back')}</button><button class="iconbtn" data-act="inc-year" data-s="1" style="transform:rotate(180deg)">${ic('back')}</button>`) +
    `<div class="hero"><div class="lbl">Prihodi u ${yr}.</div><div class="big num">${bigNum(f.income)}<small>${Core.SYM[A.cur]}</small></div><div class="alt num">Plata ${dm(f.bySub.salary, { dec: 0 })} · Photoshop ${dm(f.bySub.photoshop, { dec: 0 })} · ostalo ${dm(f.bySub.other + f.bySub.interest, { dec: 0 })}</div></div>
    <div class="qa" style="grid-template-columns:repeat(3,1fr)"><button data-act="tx-new" data-t="salary"><span class="ic">${ic('brief')}</span>Plata</button><button data-act="job-new"><span class="ic">${ic('layers')}</span>Photoshop</button><button data-act="tx-new" data-t="other"><span class="ic">${ic('plus')}</span>Ostalo</button></div>
    <div class="card" style="margin-top:12px"><h3>Plata po mesecima</h3>${Charts.singleBars('inc-s', salM, { fmt: (v) => dm(v, { dec: 0 }), name: 'Plata' })}</div>
    ${cmp.length > 1 ? `<div class="card"><h3>Poređenje meseci</h3>${cmp.map((m, i) => { const p = cmp[i - 1], d = p ? m.v - p.v : null; return `<div class="kv"><span>${Core.MONTHS[+m.k.slice(5) - 1]}</span><b>${dm(m.v, { dec: 0 })}${d != null ? ` <span class="small ${d >= 0 ? 'pos' : 'neg'}">${d >= 0 ? '+' : ''}${dm(d, { dec: 0 })}</span>` : ''}</b></div>`; }).join('')}</div>` : ''}
    ${sec('Plate', list('salary'))}${sec('Photoshop uplate', list('photoshop'))}${sec('Ostali prihodi', list('other'))}`;
}

/* ---------- RASHODI ---------- */
function exBounds(t, ref) {
  if (t === 'day') return { from: ref, to: ref, label: Core.dayName(ref) + ', ' + fmtDate(ref) };
  if (t === 'week') { const s = Core.weekStart(ref); return { from: s, to: Core.addDays(s, 6), label: fmtDate(s) + ' – ' + fmtDate(Core.addDays(s, 6)) }; }
  if (t === 'month') { const k = Core.monthKey(ref); return { from: Core.monthStart(k), to: Core.monthEnd(k), label: Core.fmtMonth(k) }; }
  if (t === 'year') return { from: ref.slice(0, 4) + '-01-01', to: ref.slice(0, 4) + '-12-31', label: ref.slice(0, 4) + '. godina' };
  return { from: '0000-01-01', to: '9999-12-31', label: 'Sve vreme' };
}
function expensesScreen() {
  const f = A.f.ex || (A.f.ex = { t: 'month', ref: T0(), cat: '', src: '' }), b = exBounds(f.t, f.ref);
  const mine = (t) => t.kind === 'expense' && (!f.cat || t.cat === f.cat) && (!f.src || Core.txSrcType(t) === f.src);
  const list = sortedTx(S.tx.filter((t) => mine(t) && t.date >= b.from && t.date <= b.to)), tot = list.reduce((s, t) => s + toD(Core.txAmount(t), Core.txCur(t), t.date), 0);
  let prev = null; if (f.t !== 'all') { const sh = { day: () => Core.addDays(f.ref, -1), week: () => Core.addDays(f.ref, -7), month: () => Core.addMonths(f.ref, -1), year: () => Core.addMonths(f.ref, -12) }[f.t](), pb = exBounds(f.t, sh); prev = S.tx.filter((t) => mine(t) && t.date >= pb.from && t.date <= pb.to).reduce((s, t) => s + toD(Core.txAmount(t), Core.txCur(t), t.date), 0); }
  const byCat = {}; list.forEach((t) => (byCat[t.cat || 'Ostalo'] = (byCat[t.cat || 'Ostalo'] || 0) + toD(Core.txAmount(t), Core.txCur(t), t.date)));
  const cats = [...new Set(S.tx.filter((t) => t.kind === 'expense').map((t) => t.cat).filter(Boolean))].sort();
  return backBtn('home', 'Početna') + head('Rashodi', b.label, `<button class="iconbtn" data-act="ex-sh" data-s="-1">${ic('back')}</button><button class="iconbtn" data-act="ex-sh" data-s="1" style="transform:rotate(180deg)">${ic('back')}</button>`) +
    `<div class="chips">${[['day', 'Dan'], ['week', 'Nedelja'], ['month', 'Mesec'], ['year', 'Godina'], ['all', 'Sve']].map(([v, l]) => `<button class="chip ${f.t === v ? 'on' : ''}" data-act="ex-t" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="row2" style="margin:4px 0 12px"><div class="fld">${sel('cat', [{ v: '', l: 'Sve kategorije' }, ...cats.map((c) => ({ v: c, l: c }))], f.cat, 'id="ex-cat"')}</div><div class="fld">${sel('src', [{ v: '', l: 'Svi izvori' }, { v: 'cash', l: 'Gotovina' }, { v: 'bank', l: 'Bankovni račun' }, { v: 'safe', l: 'Sef' }], f.src, 'id="ex-src"')}</div></div>
    <div class="hero"><div class="lbl">Potrošeno</div><div class="big num">${bigNum(tot)}<small>${Core.SYM[A.cur]}</small></div><div class="alt">${list.length} transakcija${prev != null && prev > 0 ? ` · ${tot >= prev ? '▲' : '▼'} ${Math.round(Math.abs(tot / prev - 1) * 100)} % u odnosu na prethodni period` : ''}</div></div>
    <div class="card" style="margin-top:12px"><h3>Po kategorijama</h3>${Charts.hbars(Object.entries(byCat).sort((a, b2) => b2[1] - a[1]).map(([label, v]) => ({ label, v })), { fmt: (v) => dm(v, { dec: 0 }) })}</div>
    <div class="sec"><h2>Rashodi</h2><a data-act="tx-new" data-t="expense">+ Dodaj</a></div><div class="card" style="padding:2px 14px 8px">${list.length ? groupByDay(list.slice(0, 80)) : empty('Nema rashoda u ovom periodu.')}</div>`;
}

/* ---------- PODEŠAVANJA ---------- */
function settingsScreen() {
  const rs = rateStatus(), real = S.rates.filter((r) => r.src !== 'sample').sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 6), hasSample = S.tx.some((t) => t.sample) || S.accounts.some((x) => x.sample) || S.rates.some((r) => r.src === 'sample');
  const row = (act, ico, t, d, extra = '') => `<button class="setrow" data-act="${act}" ${extra}><span class="ic" style="width:38px;height:38px;border-radius:13px;display:grid;place-items:center;background:var(--card2)">${ic(ico)}</span><span class="mid"><span class="t">${t}</span><br><span class="d">${d}</span></span></button>`;
  const meta = S.kv.rateMeta || {};
  return backBtn('home', 'Početna') + head('Podešavanja', 'Kursevi, rezervne kopije, tema') +
    `<div class="card"><h3>Izgled i prikaz</h3><div class="setrow" style="cursor:default"><span class="mid"><span class="t">Prikaz bogatstva</span></span><div class="seg">${['EUR', 'RSD'].map((c) => `<button data-act="set-cur" data-c="${c}" class="${A.cur === c ? 'on' : ''}">${c}</button>`).join('')}</div></div>
      <button class="setrow" data-act="theme"><span class="mid"><span class="t">Svetla tema</span><br><span class="d">Tamna tema je podrazumevana</span></span><span class="tgl ${document.documentElement.dataset.theme === 'light' ? 'on' : ''}"></span></button></div>
    <div class="card"><h3>NBS srednji kursevi ${rateBadge()}</h3><div class="muted small" style="margin-bottom:8px">Poslednje uspešno preuzimanje: ${meta.lastOk ? new Date(meta.lastOk).toLocaleString('sr-Latn-RS', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}${meta.failed ? ' · poslednji pokušaj nije uspeo' : ''}. Kurs se nikad ne procenjuje; ako preuzimanje ne uspe, koristi se poslednji sačuvan kurs.</div>
      ${real.length ? `<div class="card" style="padding:2px 12px;background:var(--card)">${['EUR', 'USD', 'CHF'].map((c) => { const r = real.find((x) => x.cur === c); return r ? `<div class="kv"><span>${c} · ${fmtDate(r.date)} ${r.src === 'manual' ? '<span class="badge">ručno</span>' : ''}</span><b class="num">${fmtNum(r.mid, 4)} RSD</b></div>` : ''; }).join('')}</div>` : ''}
      <div class="btns" style="margin-top:10px"><button class="btn sm" data-act="rates-refresh">${ic('refresh')} Preuzmi kurseve</button><button class="btn ghost sm" data-act="rates-manual">Ručni unos</button></div>
      <div class="fld" style="margin-top:12px"><label>Adresa sopstvenog posrednika (opciono)</label><input id="proxy-base" value="${E(S.kv.proxyBase || '')}" placeholder="https://moj-kurs.workers.dev/api/nbs-rates"></div>
      <div class="muted xs" style="margin-top:8px">GitHub Pages koristi javnu dnevnu datoteku NBS kursa. Tvoji finansijski podaci ne šalju se API-ju.</div></div>
    <div class="card"><h3>Kategorije</h3><div class="muted small">Rashodi: ${E(allCats('expense').join(', '))}</div><div class="sp"></div><div class="muted small">Prihodi: ${E(allCats('income').join(', '))}</div><div class="sp"></div><div class="muted xs">Nove kategorije dodaješ pri unosu transakcije (polje „Nova kategorija“).</div></div>
    <div class="card"><h3>Podaci i rezervne kopije</h3>${row('export-json', 'download', 'Izvezi sve podatke (JSON)', 'Potpuna rezervna kopija — čuvaj je na bezbednom mestu')}${row('export-csv', 'download', 'Izvezi transakcije (CSV)', 'Za Excel / Google Sheets')}<button class="setrow" data-act="import-pick"><span class="ic" style="width:38px;height:38px;border-radius:13px;display:grid;place-items:center;background:var(--card2)">${ic('upload')}</span><span class="mid"><span class="t">Vrati iz rezervne kopije</span><br><span class="d">Zamenjuje trenutne podatke (pre toga se pravi automatski snimak)</span></span></button><input type="file" id="import-file" accept=".json,application/json" hidden>
      ${row('snap-list', 'cal', 'Automatski snimci', 'Aplikacija dnevno čuva poslednjih 10 snimaka unutar telefona')}
      <div class="muted xs" style="margin-top:8px">Poslednji izvoz: ${S.kv.lastExport ? fmtDate(S.kv.lastExport.slice(0, 10)) : 'nikad'} · Trajno skladište: <span id="persist-st">proveravam…</span></div></div>
    <div class="card"><h3>Uzorak podataka</h3>${hasSample ? `<div class="muted small" style="margin-bottom:10px">U aplikaciji se nalaze uzorci (označeni kao uzorak). Tvoji pravi podaci nisu dirnuti.</div><button class="btn danger" data-act="sample-remove">Ukloni sve uzorke podataka</button>` : `<div class="muted small" style="margin-bottom:10px">Učitaj primer podataka da vidiš kako aplikacija izgleda. Uzorci su odvojeni od tvojih podataka i mogu se ukloniti jednim dugmetom.</div><button class="btn ghost" data-act="sample-load">Učitaj uzorak podataka</button>`}</div>
    <div class="card"><h3>Opasna zona</h3><button class="btn danger" data-act="wipe">Obriši sve podatke</button></div>
    <div class="muted xs" style="text-align:center;margin:18px 0">Moje finansije · v1 · podaci ostaju samo na ovom uređaju</div>`;
}
