/* Trajno skladište: IndexedDB (u pregledaču/PWA) + stanje u memoriji.
 * Svaka izmena ide u jednu IndexedDB transakciju i tek kad je potvrđena menja se stanje u memoriji i prikaz. */
const DB = (() => {
  const NAME = 'moje-finansije', VERSION = 1;
  const KEYS = { tx: 'id', accounts: 'id', deposits: 'id', jobs: 'id', vehicles: 'id', fuel: 'id', rates: 'id', kv: 'k', snapshots: 'id' };
  const DATA_STORES = ['tx', 'accounts', 'deposits', 'jobs', 'vehicles', 'fuel', 'rates'];
  let db = null;

  function open() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB nije dostupan'));
      const rq = indexedDB.open(NAME, VERSION);
      rq.onupgradeneeded = () => { for (const s in KEYS) if (!rq.result.objectStoreNames.contains(s)) rq.result.createObjectStore(s, { keyPath: KEYS[s] }); };
      rq.onsuccess = () => { db = rq.result; db.onversionchange = () => db.close(); res(); };
      rq.onerror = () => rej(rq.error);
    });
  }
  const all = (store) => new Promise((res, rej) => { const rq = db.transaction(store).objectStore(store).getAll(); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
  async function loadAll() {
    const S = { kv: {} };
    for (const s of DATA_STORES) S[s] = await all(s);
    for (const r of await all('kv')) S.kv[r.k] = r.v;
    return S;
  }
  // ops: [{store, put: obj} | {store, del: key} | {store, clear: true}]
  function apply(ops) {
    return new Promise((res, rej) => {
      const names = [...new Set(ops.map((o) => o.store))];
      const tr = db.transaction(names, 'readwrite');
      for (const o of ops) {
        const st = tr.objectStore(o.store);
        if (o.put) st.put(o.put); else if (o.del != null) st.delete(o.del); else if (o.clear) st.clear();
      }
      tr.oncomplete = () => res();
      tr.onerror = () => rej(tr.error);
      tr.onabort = () => rej(tr.error || new Error('Upis prekinut'));
    });
  }
  const listSnapshots = async () => (await all('snapshots')).sort((a, b) => (a.ts < b.ts ? 1 : -1));
  async function persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch { return false; } }
  return { open, loadAll, apply, listSnapshots, persist, DATA_STORES };
})();

/* ---- stanje u memoriji + commit ---- */
const S = { tx: [], accounts: [], deposits: [], jobs: [], vehicles: [], fuel: [], rates: [], kv: {} };
const KEYF = { kv: 'k' };
const keyOf = (store, o) => o[KEYF[store] || 'id'];

async function commit(ops) {
  await DB.apply(ops);
  for (const o of ops) {
    if (o.store === 'snapshots') continue;
    if (o.store === 'kv') { if (o.put) S.kv[o.put.k] = o.put.v; else if (o.del != null) delete S.kv[o.del]; continue; }
    const arr = S[o.store];
    if (o.put) { const i = arr.findIndex((x) => x.id === o.put.id); if (i >= 0) arr[i] = o.put; else arr.push(o.put); }
    else if (o.del != null) { const i = arr.findIndex((x) => x.id === o.del); if (i >= 0) arr.splice(i, 1); }
    else if (o.clear) arr.length = 0;
  }
}
const kvSet = (k, v) => commit([{ store: 'kv', put: { k, v } }]);

async function initState() {
  await DB.open();
  const d = await DB.loadAll();
  Object.assign(S, d);
}

/* ---- rezervne kopije ---- */
function exportData() {
  const data = {};
  for (const s of DB.DATA_STORES) data[s] = S[s];
  data.kv = S.kv;
  return { app: 'moje-finansije', version: 1, exportedAt: new Date().toISOString(), data };
}
async function makeSnapshot(label) {
  const snap = { id: new Date().toISOString(), ts: new Date().toISOString(), label: label || 'auto', json: JSON.stringify(exportData()) };
  await DB.apply([{ store: 'snapshots', put: snap }]);
  const list = await DB.listSnapshots();
  const old = list.slice(10); // čuva se poslednjih 10
  if (old.length) await DB.apply(old.map((o) => ({ store: 'snapshots', del: o.id })));
  return snap;
}
async function restoreData(obj) {
  if (!obj || obj.app !== 'moje-finansije' || !obj.data) throw new Error('Ovo nije ispravna rezervna kopija aplikacije.');
  const d = obj.data;
  for (const s of DB.DATA_STORES) if (!Array.isArray(d[s])) throw new Error('Kopija je oštećena (nedostaje: ' + s + ').');
  await makeSnapshot('pre-vraćanja');
  const ops = [];
  for (const s of DB.DATA_STORES) { ops.push({ store: s, clear: true }); for (const r of d[s]) ops.push({ store: s, put: r }); }
  ops.push({ store: 'kv', clear: true });
  for (const k in d.kv || {}) ops.push({ store: 'kv', put: { k, v: d.kv[k] } });
  await DB.apply(ops);
  Object.assign(S, await DB.loadAll());
}
