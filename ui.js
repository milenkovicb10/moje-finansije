/* UI pomoćne funkcije: ikone, formatiranje, liste lokacija, sheet, toast, obrasci */
const A = { route: 'home', params: [], cur: 'EUR', idx: {}, anim: true, safeDraft: {}, f: {} };
const { fmtMoney, fmtNum, fmtDate, parseNum, r2 } = Core;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const E = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  safe: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="12" r="3.2"/><path d="M12 8.8v1.2M12 14v1.2M8.8 12H10M14 12h1.2"/><path d="M7 20v1.5M17 20v1.5"/>',
  bank: '<path d="M3 9.5 12 4l9 5.5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 20h18"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="M15 5l-7 7 7 7"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-3.8-3.8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>', down: '<path d="M12 5v14M19 12l-7 7-7-7"/>', swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M14 9h2.5a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V8l-3-3"/><path d="M7 8h4"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>', brief: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a1.5 1.5 0 0 0 1.5 1.2h8.2a1.5 1.5 0 0 0 1.5-1.2L20.5 7H6"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.5-.9-1.5-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2 0 3 5.8 1.5 5.8 4.4 0 1.2-1.2 2-2.9 2-1.3 0-2.4-.6-2.9-1.5M12 6v1.8M12 16.2V18"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 11h18"/>', download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', upload: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4"/>', check: '<path d="m5 12.5 4.5 4.5L19 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z"/>',
  car: '<path d="M5 16V11l1.8-4.5A2 2 0 0 1 8.7 5h6.6a2 2 0 0 1 1.9 1.5L19 11v5M3 16h18v3H3zM7 16v-1M17 16v-1"/>', percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.2"/><circle cx="17" cy="17" r="2.2"/>', bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7ZM10 20a2 2 0 0 0 4 0"/>', refresh: '<path d="M20 11a8 8 0 0 0-14.5-4M4 13a8 8 0 0 0 14.5 4M4 4v4h4M20 20v-4h-4"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ---------- valute i prikaz ---------- */
const dcur = () => A.cur;
const toD = (amt, cur, date) => Core.cv(A.idx, amt, cur, A.cur, date || Core.today());
const otherCur = () => (A.cur === 'EUR' ? 'RSD' : 'EUR');
const money = (a, c, o) => fmtMoney(a, c, o);
const dm = (v, o) => fmtMoney(v, A.cur, o); // prikaz u izabranoj valuti
const dmAlt = (v) => fmtMoney(Core.cv(A.idx, v, A.cur, otherCur(), Core.today()), otherCur(), { dec: otherCur() === 'RSD' ? 0 : 2 });
const bigNum = (v) => { const s = fmtNum(v, A.cur === 'RSD' ? 0 : 2); const [a, b] = s.split(','); return b ? `${a}<span style="opacity:.55;font-size:.62em">,${b}</span>` : a; };

function locName(loc) {
  const t = Core.locType(loc), id = Core.locId(loc);
  if (t === 'cash') return 'Gotovina';
  if (t === 'safe') return 'Sef';
  if (t === 'bank') { const a = S.accounts.find((x) => x.id === id); return a ? a.name : '(obrisan račun)'; }
  if (t === 'dep') { const d = S.deposits.find((x) => x.id === id); return d ? 'Depozit: ' + d.name : '(obrisan depozit)'; }
  return loc;
}
function locCur(loc) { if (Core.locType(loc) === 'bank') { const a = S.accounts.find((x) => x.id === Core.locId(loc)); return a ? a.cur : null; } return null; }
function locOptions(o = {}) {
  const out = [];
  if (!o.noCash) out.push({ v: 'cash', l: 'Gotovina (novčanik)' });
  if (!o.noSafe) out.push({ v: 'safe', l: 'Sef / trezor' });
  for (const a of S.accounts) if (!a.archived || o.all) out.push({ v: 'bank:' + a.id, l: `${a.name} (${a.cur})` });
  return out;
}
const sel = (name, opts, val, attrs = '') => `<select name="${name}" ${attrs}>${opts.map((o) => `<option value="${E(o.v)}"${String(o.v) === String(val) ? ' selected' : ''}>${E(o.l)}</option>`).join('')}</select>`;
const curSel = (name, val, attrs = '') => sel(name, Core.CURS.map((c) => ({ v: c, l: c })), val, attrs);
const fld = (label, inner, cls = '') => `<div class="fld ${cls}"><label>${label}</label>${inner}</div>`;
const inp = (name, val = '', attrs = '') => `<input name="${name}" value="${E(val)}" ${attrs}>`;
const dateInp = (name, val) => inp(name, val, 'type="date" required');
const amtInp = (name, val, ph = '0,00') => `<input class="amtin" name="${name}" value="${E(val)}" inputmode="decimal" placeholder="${ph}" autocomplete="off">`;

function allCats(kind) {
  const base = kind === 'income' ? Core.DEF_INC_CATS : Core.DEF_EXP_CATS;
  const custom = (S.kv[kind === 'income' ? 'catsInc' : 'catsExp'] || []);
  return [...new Set([...base, ...custom])];
}

/* ---------- toast / sheet ---------- */
let toastT;
function toast(msg, err) {
  $$('.toast').forEach((t) => t.remove());
  const el = document.createElement('div'); el.className = 'toast' + (err ? ' err' : ''); el.textContent = msg; document.body.appendChild(el);
  clearTimeout(toastT); toastT = setTimeout(() => el.remove(), err ? 4200 : 2200);
}
let sheetCtx = null;
function openSheet(title, body, ctx = {}) {
  closeSheet(true);
  const ov = $('#overlay');
  ov.innerHTML = `<div class="scrim" data-act="sheet-close"></div><div class="sheet" role="dialog" aria-label="${E(title)}"><div class="grab"></div><h2><span>${title}</span><button class="iconbtn" data-act="sheet-close" aria-label="Zatvori" style="width:34px;height:34px">${ic('x')}</button></h2><div class="sbody">${body}</div></div>`;
  sheetCtx = ctx; document.body.style.overflow = 'hidden';
  if (ctx.onOpen) ctx.onOpen($('.sheet', ov));
}
function setSheetBody(html) { const b = $('#overlay .sbody'); if (b) b.innerHTML = html; }
function closeSheet(keep) { $('#overlay').innerHTML = ''; if (!keep) document.body.style.overflow = ''; sheetCtx = null; }
const sheetEl = () => $('#overlay .sheet');

function confirmSheet(title, text, okLabel, onOk, danger = true) {
  openSheet(title, `<div class="f"><p class="muted" style="margin:0">${text}</p><div class="btns"><button class="btn ghost" data-act="sheet-close">Odustani</button><button class="btn ${danger ? 'danger' : ''}" id="cf-ok">${okLabel}</button></div></div>`);
  $('#cf-ok').onclick = async () => { try { await onOk(); } catch (e) { toast(e.message || String(e), true); } };
}

/* ---------- čitanje obrazaca ---------- */
function readForm(root) {
  const o = {};
  $$('[name]', root).forEach((el) => { if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else if (el.type === 'checkbox') o[el.name] = el.checked; else o[el.name] = el.value; });
  return o;
}
function num(v) { const n = parseNum(v); return isFinite(n) ? n : NaN; }

/* ---------- novčanice (sef) – komponenta ---------- */
const BILL_COL = { EUR: '#9ae6b4', RSD: '#a5c8ff', USD: '#c6e6a8', CHF: '#f5b8b8' };
function billCell(cur, d) { return `<div class="bill" style="background:linear-gradient(135deg,${BILL_COL[cur]},${BILL_COL[cur]}cc)">${d}</div>`; }
// Uređivač novčanica: broj sa predznakom (− uklonjeno iz sefa, + dodato u sef)
function notesEditor(p, cur, F, o) {
  const avail = Core.safeNotes(S)[cur] || {};
  const rows = Core.DENOMS[cur].slice().reverse().map((d) => {
    const v = F[`${p}n_${d}`] ?? '';
    return `<div class="den"><div>${billCell(cur, d)}</div><div class="sub">u sefu: <b>${avail[d] || 0}</b></div>
      <div class="step"><button type="button" data-act="nstep" data-p="${p}" data-d="${d}" data-s="-1">−</button><input name="${p}n_${d}" value="${E(v)}" inputmode="numeric" placeholder="0" data-nd="${d}"><button type="button" data-act="nstep" data-p="${p}" data-d="${d}" data-s="1">+</button></div></div>`;
  }).join('');
  return `<div class="notes-ed" data-p="${p}" data-cur="${cur}" data-sign="${o.sign}" data-amt="${o.amtName}"><div class="lab" style="margin:4px 0 2px">${o.title} <span class="dim">(− skinuto iz sefa, + dodato u sef)</span></div>
    <div class="info" data-sum style="margin:6px 0">Zbir novčanica: 0 ${Core.SYM[cur]}</div>${rows}
    <div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn ghost sm" data-act="nauto" data-p="${p}">Automatski izaberi</button><button type="button" class="btn ghost sm" data-act="nclear" data-p="${p}">Poništi</button></div></div>`;
}
function readNotes(form, p, cur) {
  const o = {};
  for (const d of Core.DENOMS[cur]) { const el = form.elements[`${p}n_${d}`]; const n = el ? Math.round(Number(String(el.value).replace(/\s/g, '').replace(',', '.')) || 0) : 0; if (n) o[d] = n; }
  return o;
}
function updateNotesSums(form) {
  $$('.notes-ed', form).forEach((ed) => {
    const cur = ed.dataset.cur, notes = readNotes(form, ed.dataset.p, cur), sum = Core.notesSum(notes);
    const amtEl = form.elements[ed.dataset.amt], need = amtEl ? Number(ed.dataset.sign) * (num(amtEl.value) || 0) : 0;
    const box = $('[data-sum]', ed), ok = Math.abs(sum - need) < 0.005 && (need !== 0 || sum === 0);
    box.className = ok ? 'info' : 'note';
    box.textContent = `Zbir novčanica: ${fmtNum(sum)} ${Core.SYM[cur]} · potrebno: ${fmtNum(need)} ${Core.SYM[cur]}` + (ok ? ' ✓' : '');
    ed.dataset.ok = ok ? '1' : '0';
  });
}
function noteStep(form, p, d, s) {
  const el = form.elements[`${p}n_${d}`]; const v = Math.round(Number(el.value) || 0) + s; el.value = v === 0 ? '' : v; updateNotesSums(form);
}
function noteAuto(form, p) {
  const ed = $(`.notes-ed[data-p="${p}"]`, form), cur = ed.dataset.cur, sign = Number(ed.dataset.sign);
  const amt = num(form.elements[ed.dataset.amt].value);
  if (!(amt > 0)) return toast('Prvo unesi iznos.', true);
  const avail = Core.safeNotes(S)[cur];
  let res;
  if (sign < 0) res = Core.autoNotes(cur, amt, avail);
  else { const big = {}; Core.DENOMS[cur].forEach((d) => (big[d] = 999)); res = Core.autoNotes(cur, amt, big); }
  if (!res) return toast('Tačan iznos se ne može složiti od raspoloživih novčanica — unesi ručno (npr. uz kusur).', true);
  for (const d of Core.DENOMS[cur]) { const el = form.elements[`${p}n_${d}`]; el.value = res[d] ? sign * res[d] : ''; }
  updateNotesSums(form);
}
function noteClear(form, p) { $$(`input[name^="${p}n_"]`, form).forEach((e) => (e.value = '')); updateNotesSums(form); }

/* ---------- konačno stanje bez grešaka: probna primena izmene ---------- */
function checkTxChange(newTx, replaceId, removeId) {
  let arr = S.tx.slice();
  if (replaceId) arr = arr.map((t) => (t.id === replaceId ? newTx : t));
  else if (newTx) arr.push(newTx);
  if (removeId) arr = arr.filter((t) => t.id !== removeId);
  const v = Core.validateSafe({ tx: arr });
  if (v) return `Ova izmena bi dovela do negativnog broja novčanica ${v.denom} ${v.cur} u sefu (${fmtDate(v.date)}).`;
  return null;
}
const now = () => new Date().toISOString();
const mutate = (ops) => commit(ops.concat([{ store: 'kv', put: { k: 'lastChange', v: now() } }]));
