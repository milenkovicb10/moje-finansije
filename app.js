/* Kontroler aplikacije: navigacija, radnje, NBS kursevi i PWA povezivanje. */
const RATE_API = new URL('./rates.json', location.href).toString();
const RATE_SOURCE_API = 'https://kurs.resenje.org/api/v1/rates/today';
const MAIN_TABS = [
  ['home', 'Početna', 'home'],
  ['tx', 'Istorija', 'list'],
  ['safe', 'Sef', 'safe'],
  ['assets', 'Imovina', 'bank'],
  ['an', 'Analitika', 'chart'],
];

function rebuildIdx() { A.idx = Core.rateIndex(S.rates); }

function routeFromHash() {
  const parts = decodeURIComponent((location.hash || '#/home').replace(/^#\/?/, '')).split('/').filter(Boolean);
  A.route = parts[0] || 'home';
  A.params = parts.slice(1);
}

function currentScreen() {
  switch (A.route) {
    case 'home': return homeScreen();
    case 'tx': return txScreen();
    case 'safe': return safeScreen();
    case 'assets': return assetsScreen();
    case 'account': return accountScreen();
    case 'an': return anScreen();
    case 'settings': return settingsScreen();
    case 'photoshop': return photoshopScreen();
    case 'fuel': return fuelScreen();
    case 'income': return incomeScreen();
    case 'expenses': return expensesScreen();
    default: return homeScreen();
  }
}

function render(animate = true) {
  routeFromHash();
  const app = $('#app');
  if (!app) return;
  app.innerHTML = currentScreen();
  $('#nav').innerHTML = MAIN_TABS.map(([route, label, icon]) =>
    `<button type="button" data-go="${route}" class="${A.route === route || (route === 'assets' && A.route === 'account') ? 'on' : ''}">${ic(icon)}<span>${label}</span></button>`
  ).join('');
  const fab = $('#fab');
  if (fab) fab.hidden = ['settings'].includes(A.route);
  app.classList.toggle('no-anim', !animate);
  requestAnimationFrame(() => app.classList.remove('no-anim'));
  if (A.route === 'settings') updatePersistLabel();
}

function go(path) { location.hash = '#/' + path; }

function openQuickAdd() {
  openSheet('Nova transakcija', `<div class="qa" style="grid-template-columns:repeat(2,1fr);margin-top:0">
    <button data-act="quick-type" data-t="expense"><span class="ic red">${ic('up')}</span>Rashod</button>
    <button data-act="quick-type" data-t="salary"><span class="ic">${ic('down')}</span>Plata</button>
    <button data-act="quick-type" data-t="other"><span class="ic">${ic('plus')}</span>Ostali prihod</button>
    <button data-act="quick-type" data-t="transfer"><span class="ic">${ic('swap')}</span>Prenos</button>
    <button data-act="quick-type" data-t="photoshop"><span class="ic">${ic('layers')}</span>Photoshop posao</button>
    <button data-act="quick-type" data-t="fuel"><span class="ic amber">${ic('fuel')}</span>Gorivo</button>
  </div>`);
}

function sheetFormChange(form) {
  if (!sheetCtx || !sheetCtx.render) return;
  Object.assign(sheetCtx.F || (sheetCtx.F = {}), readForm(form));
  const html = sheetCtx.render(sheetCtx.F);
  setSheetBody(html);
  const next = $('#overlay form');
  if (next) updateNotesSums(next);
}

function setSafeDraft(cur, denom, value) {
  const current = (Core.safeNotes(S)[cur] || {})[denom] || 0;
  const draft = A.safeDraft[cur] || (A.safeDraft[cur] = {});
  const delta = Math.round(Number(value) || 0) - current;
  if (delta) draft[denom] = delta; else delete draft[denom];
  if (!Object.keys(draft).length) delete A.safeDraft[cur];
}

function downloadFile(name, type, body) {
  const blob = new Blob([body], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportJSON() {
  const data = exportData();
  downloadFile(`moje-finansije-${Core.today()}.json`, 'application/json;charset=utf-8', JSON.stringify(data, null, 2));
  await kvSet('lastExport', new Date().toISOString());
  render(false); toast('Rezervna kopija je preuzeta.');
}

async function exportCSV() {
  downloadFile(`transakcije-${Core.today()}.csv`, 'text/csv;charset=utf-8', Core.txCsv(S, locName));
  await kvSet('lastExport', new Date().toISOString());
  render(false); toast('CSV je preuzet.');
}

async function importBackup(file) {
  if (!file) return;
  try {
    const backup = JSON.parse(await file.text());
    await restoreData(backup);
    rebuildIdx(); A.cur = S.kv.displayCur || 'EUR';
    closeSheet(); render(false); toast('Podaci su vraćeni iz rezervne kopije.');
  } catch (err) { toast(err.message || 'Rezervna kopija nije ispravna.', true); }
}

async function showSnapshots() {
  const rows = await DB.listSnapshots();
  const body = rows.length ? rows.map((s) => `<div class="item" style="cursor:default"><div class="ic">${ic('cal')}</div><div class="mid"><div class="t">${E(s.label || 'Automatski snimak')}</div><div class="d">${new Date(s.ts).toLocaleString('sr-Latn-RS')}</div></div><button class="btn ghost sm" data-act="snap-restore" data-id="${E(s.id)}">Vrati</button></div>`).join('') : empty('Još nema sačuvanih snimaka.');
  openSheet('Rezervni snimci', `<div class="card" style="padding:2px 14px">${body}</div>`);
}

async function restoreSnapshot(id) {
  const snap = (await DB.listSnapshots()).find((s) => s.id === id);
  if (!snap) return toast('Snimak nije pronađen.', true);
  try {
    await restoreData(JSON.parse(snap.json)); rebuildIdx(); A.cur = S.kv.displayCur || 'EUR';
    closeSheet(); render(false); toast('Snimak je vraćen.');
  } catch (err) { toast(err.message || 'Snimak nije moguće vratiti.', true); }
}

function sampleRecords() {
  const date = Core.today(), id = Core.uid();
  const income = Core.incomeTx({ date, desc: 'Primer plate', sub: 'salary', cat: 'Plata', loc: 'cash', cur: 'RSD', amt: 120000, sample: true, meta: { employer: 'Primer' } });
  const expense = Core.expenseTx({ date, desc: 'Primer namirnica', cat: 'Hrana i namirnice', loc: 'cash', cur: 'RSD', amt: 4500, sample: true });
  const job = { id, client: 'Primer klijent', service: 'Retuš fotografija', date, amount: 8000, cur: 'RSD', status: 'unpaid', paidDate: null, loc: 'cash', notes: 'Primer, može se ukloniti u podešavanjima.', txId: null, sample: true };
  return [income, expense, job];
}

async function loadSamples() {
  if (S.tx.some((x) => x.sample) || S.jobs.some((x) => x.sample)) return toast('Uzorci su već učitani.');
  const [income, expense, job] = sampleRecords();
  await mutate([{ store: 'tx', put: income }, { store: 'tx', put: expense }, { store: 'jobs', put: job }]);
  render(false); toast('Primer podataka je dodat.');
}

async function removeSamples() {
  const stores = ['tx', 'accounts', 'deposits', 'jobs', 'vehicles', 'fuel', 'rates'];
  const ops = [];
  for (const store of stores) for (const row of S[store]) if (row.sample || (store === 'rates' && row.src === 'sample')) ops.push({ store, del: row.id });
  if (!ops.length) return toast('Nema uzoraka za uklanjanje.');
  await mutate(ops); rebuildIdx(); render(false); toast('Uzorci su uklonjeni.');
}

async function wipeData() {
  confirmSheet('Obrisati sve podatke?', 'Svi računi, transakcije, kursevi i snimci biće uklonjeni sa ovog uređaja.', 'Obriši sve', async () => {
    const ops = [...DB.DATA_STORES, 'kv', 'snapshots'].map((store) => ({ store, clear: true }));
    await DB.apply(ops);
    for (const key of DB.DATA_STORES) S[key].length = 0;
    S.kv = {}; A.safeDraft = {}; A.idx = {}; A.cur = 'EUR';
    closeSheet(); render(false); toast('Lokalni podaci su obrisani.');
  });
}

function parseProxyResponse(payload) {
  if (typeof payload === 'string') {
    try { return JSON.parse(payload); } catch { throw new Error('API je vratio neispravan JSON.'); }
  }
  if (payload && typeof payload.contents === 'string') {
    try { return JSON.parse(payload.contents); } catch { throw new Error('Posrednik je vratio neispravan JSON.'); }
  }
  return payload;
}

async function requestRates(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { method: 'GET', cache: 'no-store', mode: 'cors', signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`NBS API nije dostupan (${response.status}).`);
    return parseProxyResponse(await response.json());
  } finally { clearTimeout(timer); }
}

async function refreshRates(options = {}) {
  if (A.refreshingRates) return;
  A.refreshingRates = true;
  if (!options.silent) toast('Preuzimam dnevne NBS kurseve…');
  const now = new Date().toISOString();
  const meta = { ...(S.kv.rateMeta || {}), lastAttempt: now, failed: false };
  try {
    const candidates = [];
    candidates.push(RATE_API);
    if (S.kv.proxyBase && String(S.kv.proxyBase).trim()) candidates.push(String(S.kv.proxyBase).trim());
    candidates.push(RATE_SOURCE_API);
    let payload, failure;
    for (const url of [...new Set(candidates)]) {
      try { payload = await requestRates(url); break; }
      catch (err) { failure = err; }
    }
    if (!payload) throw failure || new Error('NBS API trenutno nije dostupan.');
    const rates = Core.parseRatesJson(payload);
    const required = ['EUR', 'USD', 'CHF'];
    const date = rates[0] && rates[0].date;
    const complete = required.every((cur) => rates.some((r) => r.cur === cur && r.date === date));
    if (!complete) throw new Error('API nije vratio potpunu NBS listu za EUR, USD i CHF.');
    const ops = rates.map((rate) => ({ store: 'rates', put: { ...rate, src: 'nbs' } }));
    meta.lastOk = now; meta.lastRateDate = date; meta.failed = false; meta.provider = 'NBS · Kurs API';
    ops.push({ store: 'kv', put: { k: 'rateMeta', v: meta } });
    await commit(ops); rebuildIdx();
    if (!options.silent) toast(`NBS kurs ažuriran: ${fmtDate(date)}.`);
    if (A.route === 'settings' || A.route === 'home') render(false);
  } catch (err) {
    meta.failed = true; meta.lastError = String(err && err.message || err);
    try { await commit([{ store: 'kv', put: { k: 'rateMeta', v: meta } }]); } catch {}
    if (!options.silent) toast('Kursevi nisu preuzeti. Koristi se poslednji sačuvani kurs.', true);
    if (A.route === 'settings' || A.route === 'home') render(false);
  } finally { A.refreshingRates = false; }
}

function shouldRefreshRates() {
  const meta = S.kv.rateMeta || {};
  if (!meta.lastAttempt) return true;
  const age = Date.now() - new Date(meta.lastAttempt).getTime();
  return Core.today() !== String(meta.lastAttempt).slice(0, 10) || (meta.failed && age > 6 * 60 * 60 * 1000);
}

async function registerBackgroundUpdates() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('./service-worker.js');
    if ('periodicSync' in reg) {
      try { await reg.periodicSync.register('nbs-rates-daily', { minInterval: 24 * 60 * 60 * 1000 }); } catch {}
    }
  } catch (err) { console.info('PWA pozadinska ažuriranja nisu dostupna:', err.message); }
}

function updatePersistLabel() {
  const node = $('#persist-st');
  if (!node) return;
  DB.persist().then((persisted) => {
    const target = $('#persist-st');
    if (target) target.textContent = persisted ? 'odobreno od pregledača' : 'IndexedDB (podaci ostaju na uređaju)';
  }).catch(() => { if ($('#persist-st')) $('#persist-st').textContent = 'IndexedDB'; });
}

async function onAction(el) {
  const d = el.dataset, id = d.id;
  switch (d.act) {
    case 'quick': return openQuickAdd();
    case 'quick-type': closeSheet(); if (d.t === 'photoshop') return jobSheet(); if (d.t === 'fuel') return fuelSheet(); return txSheet(d.t);
    case 'tx-new': if (d.t === 'photoshop') return jobSheet(); return txSheet(d.t);
    case 'tx-open': return txDetail(id);
    case 'tx-edit': { const t = S.tx.find((x) => x.id === id); if (t) return txSheet(null, t); break; }
    case 'tx-del': return txDelete(id);
    case 'tx-type': if (sheetCtx && sheetCtx.F) { sheetCtx.F.type = d.t; sheetFormChange($('#overlay form')); } return;
    case 'tx-f': { const f = A.f.tx || (A.f.tx = { q: '', type: 'all', per: 'all', cat: '', loc: '', sort: 'date-desc', limit: 60 }); f[d.k] = d.v; return render(false); }
    case 'tx-filters': return txFiltersSheet();
    case 'tx-clear': Object.assign(A.f.tx, { cat: '', loc: '', from: '', to: '' }); return render(false);
    case 'tx-more': A.f.tx.limit += 60; return render(false);
    case 'dep-open': return depositDetail(id);
    case 'dep-new': return depositSheet();
    case 'dep-edit': return depositSheet(S.deposits.find((x) => x.id === id));
    case 'dep-pay': return depositPaySheet(id, false);
    case 'dep-renew': return depositRenewSheet(id);
    case 'dep-int': return depositInterestSheet(id);
    case 'dep-del': return depositDelete(id);
    case 'acc-new': return accountSheet();
    case 'acc-edit': return accountSheet(S.accounts.find((x) => x.id === id));
    case 'acc-del': return accountDelete(id);
    case 'acc-act': {
      const loc = 'bank:' + id, a = S.accounts.find((x) => x.id === id); if (!a) return;
      if (d.k === 'adj') return txSheet('adjust', null, { aloc: loc, acur: a.cur });
      if (d.k === 'in') return txSheet('other', null, { aloc: loc, acur: a.cur, cat: 'Honorar' });
      if (d.k === 'dep') return txSheet('transfer', null, { aloc: 'cash', acur: a.cur, bloc: loc, bcur: a.cur });
      if (d.k === 'wd') return txSheet('transfer', null, { aloc: loc, acur: a.cur, bloc: 'cash', bcur: a.cur });
      if (d.k === 'tr') { const other = S.accounts.find((x) => x.id !== id && !x.archived); return txSheet('transfer', null, { aloc: loc, acur: a.cur, bloc: other ? 'bank:' + other.id : 'cash', bcur: other ? other.cur : a.cur }); }
      break;
    }
    case 'cash-adj': return txSheet('adjust', null, { aloc: 'cash', acur: d.c });
    case 'set-cur': A.cur = d.c; await kvSet('displayCur', d.c); return render(false);
    case 'theme': {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next; await kvSet('theme', next); return render(false);
    }
    case 'rates-refresh': return refreshRates();
    case 'rates-manual': return manualRateSheet();
    case 'sden': {
      const input = $(`#app input[data-c="${d.c}"][data-d="${d.d}"]`); if (!input) return;
      const value = Math.max(0, Math.round(Number(input.value) || 0) + Number(d.s)); input.value = value;
      setSafeDraft(d.c, Number(d.d), value); return render(false);
    }
    case 'safe-save': return safeSaveSheet(d.c);
    case 'safe-reset': delete A.safeDraft[d.c]; return render(false);
    case 'cal-prev': A.f.calMonth = Core.addMonthKey(A.f.calMonth || Core.monthKey(Core.today()), -1); return render(false);
    case 'cal-next': A.f.calMonth = Core.addMonthKey(A.f.calMonth || Core.monthKey(Core.today()), 1); return render(false);
    case 'an-p': A.f.an = A.f.an || {}; A.f.an.p = d.v; return render(false);
    case 'job-new': return jobSheet();
    case 'job-open': return jobSheet(S.jobs.find((x) => x.id === id));
    case 'job-del': return jobDelete(id);
    case 'veh-new': return vehicleSheet();
    case 'veh-edit': return vehicleSheet(S.vehicles.find((x) => x.id === id));
    case 'veh-del': return vehicleDelete(id);
    case 'veh-sel': A.f.vehicle = id || 'all'; return render(false);
    case 'fuel-new': return fuelSheet();
    case 'fuel-open': return fuelSheet(S.fuel.find((x) => x.id === id));
    case 'fuel-del': return fuelDelete(id);
    case 'inc-year': A.f.incYear = (A.f.incYear || +Core.today().slice(0, 4)) + Number(d.s); return render(false);
    case 'ex-sh': { const f = A.f.ex || (A.f.ex = { t: 'month', ref: Core.today(), cat: '', src: '' }); f.ref = Core.addDays(f.ref, Number(d.s) * ({ day: 1, week: 7, month: 30, year: 365 }[f.t] || 0)); if (f.t === 'month') f.ref = Core.addMonths(f.ref, Number(d.s)); if (f.t === 'year') f.ref = Core.addMonths(f.ref, Number(d.s) * 12); return render(false); }
    case 'ex-t': A.f.ex = A.f.ex || { t: 'month', ref: Core.today(), cat: '', src: '' }; A.f.ex.t = d.v; return render(false);
    case 'export-json': return exportJSON();
    case 'export-csv': return exportCSV();
    case 'import-pick': return $('#import-file')?.click();
    case 'snap-list': return showSnapshots();
    case 'snap-restore': return restoreSnapshot(id);
    case 'sample-load': return loadSamples();
    case 'sample-remove': return removeSamples();
    case 'wipe': return wipeData();
    case 'sheet-close': return closeSheet();
    case 'nstep': { const form = $('#overlay form'); if (form) noteStep(form, d.p, Number(d.d), Number(d.s)); return; }
    case 'nauto': { const form = $('#overlay form'); if (form) noteAuto(form, d.p); return; }
    case 'nclear': { const form = $('#overlay form'); if (form) noteClear(form, d.p); return; }
    case 'open-linked': {
      closeSheet();
      if (d.k === 'job') return jobSheet(S.jobs.find((x) => x.id === id));
      if (d.k === 'fuel') return fuelSheet(S.fuel.find((x) => x.id === id));
      if (d.k === 'deposit') return depositDetail(id);
      if (d.k === 'account') return go('account/' + id);
      break;
    }
  }
}

document.addEventListener('click', async (event) => {
  const action = event.target.closest('[data-act]');
  if (action) {
    event.preventDefault();
    try { await onAction(action); } catch (err) { toast(err.message || String(err), true); }
    return;
  }
  const link = event.target.closest('[data-go]');
  if (link) { event.preventDefault(); go(link.dataset.go); }
});

document.addEventListener('submit', async (event) => {
  const form = event.target.closest('#overlay form');
  if (!form || !sheetCtx || !sheetCtx.onSubmit) return;
  event.preventDefault();
  const error = $('#ferr', form); if (error) { error.hidden = true; error.textContent = ''; }
  const submit = $('button[type="submit"]', form); if (submit) submit.disabled = true;
  try { await sheetCtx.onSubmit(readForm(form), form); }
  catch (err) { const target = $('#overlay #ferr'); if (target) { target.textContent = err.message || String(err); target.hidden = false; } else toast(err.message || String(err), true); }
  finally { if (submit && submit.isConnected) submit.disabled = false; }
});

document.addEventListener('change', async (event) => {
  const el = event.target;
  if (el.matches('#overlay [data-rr]')) { const form = el.closest('form'); if (form) sheetFormChange(form); return; }
  if (el.matches('#app input[data-c][data-d]')) { setSafeDraft(el.dataset.c, Number(el.dataset.d), el.value); render(false); return; }
  if (el.matches('#tx-q')) { A.f.tx = A.f.tx || {}; A.f.tx.q = el.value; const pos = el.selectionStart; render(false); const input = $('#tx-q'); if (input) { input.focus(); input.setSelectionRange(pos, pos); } return; }
  if (el.matches('#ex-cat')) { A.f.ex.cat = el.value; render(false); return; }
  if (el.matches('#ex-src')) { A.f.ex.src = el.value; render(false); return; }
  if (el.matches('#an-from')) { A.f.an = A.f.an || {}; A.f.an.from = el.value; return; }
  if (el.matches('#an-to')) { A.f.an = A.f.an || {}; A.f.an.to = el.value; return; }
  if (el.matches('#proxy-base')) { await kvSet('proxyBase', el.value.trim()); toast('Adresa posrednika sačuvana.'); }
  if (el.matches('#import-file')) { await importBackup(el.files && el.files[0]); el.value = ''; }
});

document.addEventListener('input', (event) => {
  const el = event.target;
  if (el.closest('#overlay form') && el.matches('[name]')) {
    const form = el.closest('form');
    if (form.querySelector('.notes-ed')) updateNotesSums(form);
  }
  if (el.matches('#app input[data-c][data-d]')) setSafeDraft(el.dataset.c, Number(el.dataset.d), el.value);
  if (el.matches('#tx-q')) { A.f.tx = A.f.tx || {}; A.f.tx.q = el.value; const y = window.scrollY, x = window.scrollX; render(false); const next = $('#tx-q'); if (next) { next.focus(); next.setSelectionRange(el.value.length, el.value.length); } window.scrollTo(x, y); }
});

window.addEventListener('hashchange', () => { closeSheet(); render(); });
window.addEventListener('keydown', (event) => { if (event.key === 'Escape' && sheetEl()) closeSheet(); });
window.addEventListener('visibilitychange', () => { if (!document.hidden && shouldRefreshRates()) refreshRates({ silent: true }); });
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', async (event) => {
  if (event.data && event.data.type === 'rates-updated') {
    Object.assign(S, await DB.loadAll()); rebuildIdx(); render(false);
  }
});

async function startApp() {
  try {
    await initState();
    A.cur = S.kv.displayCur || 'EUR';
    const theme = S.kv.theme || 'dark';
    document.documentElement.dataset.theme = theme;
    rebuildIdx();
    if (!location.hash) location.hash = '#/home';
    render();
    registerBackgroundUpdates();
    if (!S.kv.lastSnapshotDate || S.kv.lastSnapshotDate !== Core.today()) {
      try { await makeSnapshot('Dnevni snimak'); await kvSet('lastSnapshotDate', Core.today()); } catch (err) { console.warn('Automatski snimak nije sačuvan:', err); }
    }
    if (shouldRefreshRates()) refreshRates({ silent: true });
    if (A.route === 'settings') updatePersistLabel();
    setInterval(() => { if (!document.hidden && shouldRefreshRates()) refreshRates({ silent: true }); }, 60 * 60 * 1000);
  } catch (err) {
    $('#app').innerHTML = `<div class="loading"><div><h2>Podaci na uređaju nisu dostupni</h2><p class="muted">Otvori aplikaciju preko bezbedne web adrese ili lokalnog servera. IndexedDB čuva tvoje podatke samo na ovom uređaju.</p><p class="small">${E(err.message || String(err))}</p></div></div>`;
  }
}

startApp();
