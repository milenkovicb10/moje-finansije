/* Obrasci (sheet-ovi): transakcije, računi, depoziti, Photoshop, gorivo, sef */

const lastCur = () => S.kv.lastCur || 'RSD';
function groupLegs(t, loc, cur) { return t.legs.filter((l) => l.loc === loc && l.cur === cur); }
function putNotesInF(F, p, legs) { for (const l of legs) if (l.denom) F[`${p}n_${l.denom}`] = String(l.n); }
const curOf = (F, p) => locCur(F[p + 'loc']) || F[p + 'cur'] || lastCur();

function endpointFields(F, p, o) {
  const loc = F[p + 'loc'], lc = locCur(loc), cur = curOf(F, p);
  let h = `<div class="row3">${fld(o.label, sel(p + 'loc', locOptions(o.locOpts || {}), loc, 'data-rr'))}${fld('Valuta', lc ? `<input value="${lc}" disabled><input type="hidden" name="${p}cur" value="${lc}">` : curSel(p + 'cur', cur, 'data-rr'))}</div>`;
  if (loc === 'safe') h += notesEditor(p, cur, F, { sign: o.sign, amtName: o.amtName, title: o.notesTitle });
  return h;
}
function txFormHTML(F, editing) {
  const T = F.type;
  const types = [['expense', 'Rashod'], ['salary', 'Plata'], ['photoshop', 'Photoshop'], ['other', 'Prihod'], ['transfer', 'Prenos']];
  let h = editing ? '' : `<div class="typesw">${types.map(([k, l]) => `<button type="button" data-act="tx-type" data-t="${k}" class="${T === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  h += '<div class="err" id="ferr" hidden></div>';
  if (T === 'adjust') h += `<div class="info">Korekcija stanja (npr. početno stanje). Ne računa se kao prihod ni rashod. Unesi pozitivan iznos za povećanje ili negativan za smanjenje.</div>`;
  h += fld(T === 'adjust' ? 'Iznos korekcije' : T === 'transfer' ? 'Iznos koji se šalje' : 'Iznos', amtInp('amt', F.amt || ''));
  const cur = curOf(F, 'a');
  if (T === 'expense') {
    h += endpointFields(F, 'a', { label: 'Plaćeno iz', sign: -1, amtName: 'amt', notesTitle: 'Novčanice iz sefa' });
    h += `<div class="row2">${fld('Kategorija', sel('cat', allCats('expense').map((c) => ({ v: c, l: c })), F.cat || 'Hrana i namirnice'))}${fld('Datum', dateInp('date', F.date))}</div>`;
    h += fld('Nova kategorija (opciono)', inp('newcat', F.newcat || '', 'placeholder="npr. Kućni ljubimci"'));
    h += fld('Opis', inp('desc', F.desc || '', 'placeholder="Opis (opciono)"'));
  } else if (T === 'salary' || T === 'other') {
    h += endpointFields(F, 'a', { label: 'Uplaćeno na', sign: 1, amtName: 'amt', notesTitle: 'Novčanice u sef' });
    if (T === 'salary') h += fld('Poslodavac', inp('employer', F.employer || '', 'placeholder="Naziv poslodavca"'));
    else h += `<div class="row2">${fld('Kategorija', sel('cat', allCats('income').map((c) => ({ v: c, l: c })), F.cat || 'Ostalo'))}${fld('Nova kategorija', inp('newcat', F.newcat || '', 'placeholder="opciono"'))}</div>`;
    h += fld('Datum', dateInp('date', F.date));
    h += fld(T === 'salary' ? 'Napomena' : 'Opis prihoda', inp('desc', F.desc || '', T === 'other' ? 'placeholder="npr. Povrat poreza"' : ''));
  } else if (T === 'transfer') {
    h += endpointFields(F, 'a', { label: 'Sa (izvor)', sign: -1, amtName: 'amt', notesTitle: 'Novčanice iz sefa' });
    h += endpointFields(F, 'b', { label: 'Na (odredište)', sign: 1, amtName: curOf(F, 'a') === curOf(F, 'b') ? 'amt' : 'amt2', notesTitle: 'Novčanice u sef' });
    if (curOf(F, 'a') !== curOf(F, 'b')) {
      const sug = Core.convert(A.idx, num(F.amt) || 0, curOf(F, 'a'), curOf(F, 'b'), F.date || Core.today());
      h += fld(`Primljeni iznos (${curOf(F, 'b')})`, inp('amt2', F.amt2 || '', 'inputmode="decimal" placeholder="' + (sug ? fmtNum(sug) : '0,00') + '"')) + `<div class="muted small">Menjačnica/konverzija: upiši tačan primljeni iznos. Prenos ne ulazi u prihode ni rashode.${sug ? ` Po NBS srednjem kursu: ≈ ${fmtNum(sug)} ${curOf(F, 'b')}.` : ''}</div>`;
    }
    h += fld('Datum', dateInp('date', F.date)) + fld('Opis', inp('desc', F.desc || '', 'placeholder="opciono"'));
  } else if (T === 'adjust') {
    h += endpointFields(F, 'a', { label: 'Lokacija', sign: Number(F.adjSign || 1), amtName: 'amt', notesTitle: 'Promena novčanica', locOpts: { all: true } });
    h += fld('Datum', dateInp('date', F.date)) + fld('Opis / razlog', inp('desc', F.desc || '', 'placeholder="npr. Početno stanje"'));
  }
  h += `<button class="btn" type="submit">${editing ? 'Sačuvaj izmene' : 'Sačuvaj'}</button>`;
  return h;
}
function txFormInit(type, preset = {}) {
  const F = { type, date: Core.today(), amt: '', desc: '', cat: '', aloc: 'cash', acur: lastCur(), bloc: 'cash', bcur: lastCur(), ...preset };
  if (type === 'transfer' && !preset.bloc) { F.bloc = S.accounts[0] ? 'bank:' + S.accounts[0].id : 'safe'; F.bcur = F.acur; }
  return F;
}
function txSheet(type, tx, preset) {
  let F, editing = !!tx;
  if (tx) {
    F = { date: tx.date, desc: tx.desc, cat: tx.cat, ...tx.meta };
    if (tx.kind === 'expense') {
      F.type = 'expense'; const l0 = tx.legs[0]; F.aloc = l0.loc; F.acur = l0.cur; F.amt = String(Core.txAmount(tx)).replace('.', ',');
      putNotesInF(F, 'a', tx.legs);
    } else if (tx.kind === 'income') {
      F.type = tx.sub === 'salary' ? 'salary' : 'other'; const l0 = tx.legs[0]; F.aloc = l0.loc; F.acur = l0.cur; F.amt = String(Core.txAmount(tx)).replace('.', ',');
      putNotesInF(F, 'a', tx.legs);
    } else if (tx.kind === 'transfer') {
      F.type = 'transfer'; const f = tx.meta.from, t = tx.meta.to;
      F.aloc = f.loc; F.acur = f.cur; F.bloc = t.loc; F.bcur = t.cur; F.amt = String(f.amt).replace('.', ','); if (f.cur !== t.cur) F.amt2 = String(t.amt).replace('.', ',');
      putNotesInF(F, 'a', groupLegs(tx, f.loc, f.cur)); putNotesInF(F, 'b', groupLegs(tx, t.loc, t.cur));
    } else if (tx.kind === 'adjust') {
      F.type = 'adjust'; const l0 = tx.legs[0]; F.aloc = l0.loc; F.acur = l0.cur; const net = tx.legs.reduce((s, l) => s + l.amt, 0); F.amt = String(r2(net)).replace('.', ','); F.adjSign = net < 0 ? -1 : 1;
      putNotesInF(F, 'a', tx.legs);
    }
  } else F = txFormInit(type, preset);
  const titleOf = (f) => (editing ? 'Izmena transakcije' : f.type === 'adjust' ? 'Korekcija stanja' : 'Nova transakcija');
  const ctx = {
    F, onOpen: (sh) => { updateNotesSums($('form', sh)); },
    render: (f) => `<form id="sf" class="f" novalidate>${txFormHTML(f, editing)}</form>`,
    async onSubmit(v, form) {
      const f = { ...ctx.F, ...v }, T = f.type;
      const date = f.date || Core.today(); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Unesi datum.');
      const base = { date, desc: (f.desc || '').trim() }; if (tx) Object.assign(base, { id: tx.id, ts: tx.ts, sample: tx.sample, meta: tx.meta });
      const aloc = f.aloc, acur = curOf(f, 'a'), amt = num(f.amt);
      if (!(T === 'adjust' ? isFinite(amt) && amt !== 0 : amt > 0)) throw new Error('Unesi ispravan iznos.');
      const needNotes = (p, loc, cur, sign, a) => { if (loc !== 'safe') return undefined; const n = readNotes(form, p, cur); if (Math.abs(Core.notesSum(n) - sign * a) > 0.005) throw new Error(`Zbir novčanica (${fmtNum(Core.notesSum(n))}) mora biti ${fmtNum(sign * a)} ${cur}.`); return n; };
      let cat = (f.newcat || '').trim() || f.cat, nt;
      if ((f.newcat || '').trim()) { const key = T === 'other' ? 'catsInc' : 'catsExp'; const cur0 = S.kv[key] || []; if (!allCats(T === 'other' ? 'income' : 'expense').includes(cat)) await kvSet(key, [...cur0, cat]); }
      if (T === 'expense') nt = Core.expenseTx({ ...base, cat, loc: aloc, cur: acur, amt, notes: needNotes('a', aloc, acur, -1, amt) });
      else if (T === 'salary') nt = Core.incomeTx({ ...base, sub: 'salary', cat: 'Plata', loc: aloc, cur: acur, amt, notes: needNotes('a', aloc, acur, 1, amt), meta: { ...(base.meta || {}), employer: (f.employer || '').trim() } });
      else if (T === 'other') nt = Core.incomeTx({ ...base, sub: 'other', cat, loc: aloc, cur: acur, amt, notes: needNotes('a', aloc, acur, 1, amt) });
      else if (T === 'adjust') nt = Core.adjustTx({ ...base, loc: aloc, cur: acur, amt, notes: needNotes('a', aloc, acur, Math.sign(amt), Math.abs(amt)) && readNotes(form, 'a', acur) });
      else if (T === 'transfer') {
        const bloc = f.bloc, bcur = curOf(f, 'b'); const amt2 = acur === bcur ? amt : num(f.amt2);
        if (!(amt2 > 0)) throw new Error('Unesi primljeni iznos.');
        if (aloc === bloc && acur === bcur) throw new Error('Izvor i odredište moraju biti različiti.');
        nt = Core.transferTx({ ...base, from: { loc: aloc, cur: acur, amt, notes: needNotes('a', aloc, acur, -1, amt) }, to: { loc: bloc, cur: bcur, amt: amt2, notes: needNotes('b', bloc, bcur, 1, amt2) } });
      }
      if (!Core.txBalanced(nt)) throw new Error('Transakcija nije uravnotežena.');
      const bad = checkTxChange(nt, tx && tx.id); if (bad) throw new Error(bad);
      await mutate([{ store: 'tx', put: nt }, { store: 'kv', put: { k: 'lastCur', v: acur } }]);
      closeSheet(); render(false);
      const neg = Core.negatives(S).find((n) => n.loc === aloc && n.cur === acur);
      toast(neg ? `Sačuvano. Pažnja: stanje „${locName(neg.loc)}“ je ${fmtMoney(neg.amt, neg.cur)}.` : editing ? 'Izmena sačuvana' : 'Transakcija sačuvana', !!neg);
    },
  };
  openSheet(titleOf(F), ctx.render(F), ctx);
}

function txDetail(id) {
  const t = S.tx.find((x) => x.id === id); if (!t) return;
  const cur = Core.txCur(t), amt = Core.txAmount(t);
  const isMove = ['transfer', 'dep_open', 'dep_close'].includes(t.kind);
  const f = t.meta.from, to = t.meta.to;
  const shown = isMove && f ? fmtMoney(f.amt, f.cur) + (to && to.cur !== f.cur ? ' → ' + fmtMoney(to.amt, to.cur) : '') : fmtMoney(t.kind === 'adjust' ? t.legs.reduce((s, l) => s + l.amt, 0) : amt, cur, { plus: t.kind === 'adjust' });
  const rows = [['Tip', Core.KINDS[t.kind] + (t.sub && t.kind === 'income' ? ' · ' + Core.SUBS[t.sub] : '')], ['Datum', fmtDate(t.date)], ['Iznos', shown]];
  if (isMove && f) rows.push(['Sa', locName(f.loc)], ['Na', locName(to.loc)]);
  else rows.push([t.kind === 'expense' ? 'Plaćeno iz' : 'Lokacija', locName(t.legs[0].loc)]);
  if (t.cat) rows.push(['Kategorija', t.cat]);
  if (t.meta.employer) rows.push(['Poslodavac', t.meta.employer]);
  if (t.desc) rows.push(['Opis', t.desc]);
  const sl = t.legs.filter((l) => l.loc === 'safe');
  if (sl.length) rows.push(['Novčanice', sl.map((l) => `${l.n > 0 ? '+' : '−'}${Math.abs(l.n)} × ${l.denom} ${l.cur}`).join(', ')]);
  rows.push(['Uneto', new Date(t.ts).toLocaleString('sr-Latn-RS')]);
  if (t.sample) rows.push(['Napomena', 'Uzorak podataka']);
  const linked = t.meta.jobId ? ['job', t.meta.jobId, 'Otvori Photoshop posao'] : t.meta.fuelId ? ['fuel', t.meta.fuelId, 'Otvori sipanje goriva'] : t.meta.depId ? ['dep', t.meta.depId, 'Otvori depozit'] : null;
  const body = `<div class="f"><div class="card" style="padding:6px 14px">${rows.map(([k, v]) => `<div class="kv"><span>${k}</span><b style="text-align:right;max-width:62%">${E(v)}</b></div>`).join('')}</div>
    ${linked ? `<div class="info">Ova stavka je povezana — izmene i brisanje rade se kroz njen ekran.</div><button class="btn ghost" data-act="open-linked" data-k="${linked[0]}" data-id="${linked[1]}">${linked[2]}</button>` : `<div class="btns"><button class="btn ghost" data-act="tx-edit" data-id="${t.id}">${ic('edit')} Izmeni</button><button class="btn danger" data-act="tx-del" data-id="${t.id}">${ic('trash')} Obriši</button></div>`}</div>`;
  openSheet('Transakcija', body);
}
function txDelete(id) {
  const t = S.tx.find((x) => x.id === id);
  const bad = checkTxChange(null, null, id); if (bad) return toast(bad, true);
  confirmSheet('Obrisati transakciju?', 'Stanja će se automatski preračunati. Ovo se ne može poništiti (osim vraćanjem rezervne kopije).', 'Obriši', async () => { await mutate([{ store: 'tx', del: id }]); closeSheet(); render(false); toast('Obrisano'); });
}

/* ---------- računi ---------- */
function accountSheet(acc) {
  const ed = !!acc;
  const body = `<form id="sf" class="f" novalidate><div class="err" id="ferr" hidden></div>
    ${fld('Banka', inp('bank', acc ? acc.bank : '', 'placeholder="npr. Raiffeisen Bank"'))}${fld('Naziv računa', inp('name', acc ? acc.name : '', 'placeholder="npr. Devizni račun"'))}
    <div class="row2">${fld('Valuta', ed ? `<input value="${acc.cur}" disabled>` : curSel('cur', lastCur()))}${ed ? '' : fld('Početno stanje', inp('open', '', 'inputmode="decimal" placeholder="0,00"'))}</div>
    ${fld('Napomena', inp('notes', acc ? acc.notes : ''))}
    ${ed ? `<label class="setrow"><span class="mid"><span class="t">Arhiviran račun</span><br><span class="d">Sakriva račun iz izbora (stanje ostaje u ukupnom iznosu)</span></span><input type="checkbox" name="archived" ${acc.archived ? 'checked' : ''}></label>` : ''}
    <button class="btn" type="submit">${ed ? 'Sačuvaj' : 'Dodaj račun'}</button>${ed ? `<button class="btn danger" type="button" data-act="acc-del" data-id="${acc.id}">Obriši račun</button>` : ''}</form>`;
  openSheet(ed ? 'Račun' : 'Novi račun', body, {
    async onSubmit(v) {
      const bank = v.bank.trim(), name = (v.name || '').trim() || bank; if (!bank) throw new Error('Unesi naziv banke.');
      const o = { id: acc ? acc.id : Core.uid(), bank, name: name === bank && !(v.name || '').trim() ? bank : name, cur: acc ? acc.cur : v.cur, notes: v.notes.trim(), archived: !!v.archived, sample: acc ? acc.sample : false };
      const ops = [{ store: 'accounts', put: o }];
      if (!ed) { const open = num(v.open); if (isFinite(open) && open !== 0) ops.push({ store: 'tx', put: Core.adjustTx({ date: Core.today(), loc: 'bank:' + o.id, cur: o.cur, amt: open, desc: 'Početno stanje' }) }); }
      await mutate(ops); closeSheet(); render(false); toast(ed ? 'Račun sačuvan' : 'Račun dodat');
    },
  });
}
function accountDelete(id) {
  const used = S.tx.some((t) => t.legs.some((l) => l.loc === 'bank:' + id));
  if (used) return toast('Račun ima transakcije. Arhiviraj ga ili prvo obriši/prebaci transakcije.', true);
  confirmSheet('Obrisati račun?', 'Račun nema transakcija.', 'Obriši', async () => { await mutate([{ store: 'accounts', del: id }]); closeSheet(); location.hash = '#/assets'; toast('Račun obrisan'); });
}

/* ---------- depoziti ---------- */
const paidInterest = (d) => r2(S.tx.filter((t) => t.kind === 'interest' && t.meta.depId === d.id).reduce((s, t) => s + Core.txAmount(t), 0));
function depositSheet(dep, preset = {}) {
  const ed = !!dep;
  const d = dep || { bank: '', name: '', principal: '', cur: lastCur(), rate: '', start: Core.today(), maturity: Core.addMonths(Core.today(), 12), payout: 'maturity', notes: '', ...preset };
  const F = { src: preset.src || 'cash', scur: d.cur };
  const html = (f) => {
    const cur = locCur(f.src) || f.cur || d.cur, c = f.cur !== undefined ? curOf({ aloc: f.src, acur: f.cur }, 'a') : cur;
    const calc = isFinite(num(f.principal)) && isFinite(num(f.rate)) && f.start && f.maturity ? Core.depositCalc({ principal: num(f.principal), rate: num(f.rate), start: f.start, maturity: f.maturity, status: 'active' }) : null;
    return `<form id="sf" class="f" novalidate><div class="err" id="ferr" hidden></div>
      <div class="row2">${fld('Banka', inp('bank', f.bank ?? d.bank, 'placeholder="npr. Yettel Bank"'))}${fld('Naziv depozita', inp('name', f.name ?? d.name, 'placeholder="npr. 12M štednja"'))}</div>
      ${ed ? `<div class="kv"><span>Glavnica</span><b>${fmtMoney(d.principal, d.cur)}</b></div>` : fld('Glavnica', inp('principal', f.principal ?? '', 'inputmode="decimal" placeholder="0,00"'))}
      <div class="row2">${fld('Godišnja kamatna stopa (%)', inp('rate', f.rate ?? d.rate, 'inputmode="decimal" placeholder="npr. 4,5"'))}${fld('Kamata se isplaćuje', sel('payout', [{ v: 'maturity', l: 'Na dospeću' }, { v: 'monthly', l: 'Mesečno' }], f.payout || d.payout, ''))}</div>
      <div class="row2">${fld('Datum početka', dateInp('start', f.start || d.start))}${fld('Datum dospeća', dateInp('maturity', f.maturity || d.maturity))}</div>
      ${ed ? '' : endpointFields({ aloc: f.src || 'cash', acur: f.cur || d.cur, ...f, src: undefined }, 'a', { label: 'Novac se skida sa', sign: -1, amtName: 'principal', notesTitle: 'Novčanice iz sefa' }).replace(/name="aloc"/g, 'name="src"').replace(/name="acur"/g, 'name="cur"')}
      ${calc ? `<div class="card" style="padding:4px 14px"><div class="kv"><span>Trajanje</span><b>${calc.days} dana</b></div><div class="kv"><span>Očekivana kamata (prosta, dani/365)</span><b class="pos">${fmtMoney(calc.interest, c)}</b></div><div class="kv"><span>Iznos na dospeću</span><b>${fmtMoney(calc.total, c)}</b></div></div>` : ''}
      ${fld('Napomena', inp('notes', f.notes ?? d.notes))}
      <button class="btn" type="submit">${ed ? 'Sačuvaj' : 'Dodaj depozit'}</button></form>`;
  };
  const ctx = {
    F, render: html, onOpen: (sh) => updateNotesSums($('form', sh)),
    async onSubmit(v, form) {
      const rate = num(v.rate), start = v.start, maturity = v.maturity;
      if (!v.bank.trim()) throw new Error('Unesi banku.'); if (!isFinite(rate) || rate < 0) throw new Error('Unesi kamatnu stopu.');
      if (!start || !maturity || maturity <= start) throw new Error('Datum dospeća mora biti posle datuma početka.');
      const o = { id: ed ? dep.id : Core.uid(), bank: v.bank.trim(), name: v.name.trim() || v.bank.trim() + ' depozit', principal: ed ? dep.principal : num(v.principal), cur: ed ? dep.cur : (locCur(v.src) || v.cur), rate, start, maturity, payout: v.payout, method: 'prosta', notes: v.notes.trim(), status: ed ? dep.status : 'active', sample: ed ? dep.sample : false };
      const ops = [{ store: 'deposits', put: o }];
      if (!ed) {
        if (!(o.principal > 0)) throw new Error('Unesi glavnicu.');
        const src = v.src, notes = src === 'safe' ? readNotes(form, 'a', o.cur) : undefined;
        if (src === 'safe' && Math.abs(Core.notesSum(notes) + o.principal) > 0.005) throw new Error(`Zbir novčanica mora biti −${fmtNum(o.principal)} ${o.cur}.`);
        const tx = Core.transferTx({ kind: 'dep_open', date: start, desc: 'Oročenje: ' + o.name, from: { loc: src, cur: o.cur, amt: o.principal, notes }, to: { loc: 'dep:' + o.id, cur: o.cur, amt: o.principal }, meta: { depId: o.id } });
        const bad = checkTxChange(tx); if (bad) throw new Error(bad); ops.push({ store: 'tx', put: tx });
      }
      await mutate(ops); closeSheet(); render(false); toast(ed ? 'Depozit sačuvan' : 'Depozit dodat — novac je skinut sa izvora');
    },
  };
  openSheet(ed ? 'Izmena depozita' : 'Novi oročeni depozit', html({ src: F.src, cur: d.cur }), ctx);
}
function depositDetail(id) {
  const d = S.deposits.find((x) => x.id === id); if (!d) return;
  const c = Core.depositCalc(d), paid = paidInterest(d);
  const st = { active: ['Aktivan', 'em'], withdrawn: ['Isplaćen', ''], renewed: ['Obnovljen', 'blue'], completed: ['Završen', ''] }[d.status];
  const al = { overdue: ['Dospeo — čeka isplatu', 'red'], today: ['Dospeva danas', 'red'], week: ['Dospeva za ' + c.remaining + ' d', 'amber'], month: ['Dospeva za ' + c.remaining + ' d', 'amber'] }[c.alert];
  const body = `<div class="f"><div style="display:flex;gap:8px;flex-wrap:wrap"><span class="badge ${st[1]}">${st[0]}</span>${al ? `<span class="badge ${al[1]}">${al[0]}</span>` : ''}<span class="badge">${E(d.bank)}</span></div>
    <div class="card" style="padding:4px 14px">${[['Glavnica', fmtMoney(d.principal, d.cur)], ['Kamatna stopa', fmtNum(d.rate) + ' % godišnje (prosta)'], ['Period', fmtDate(d.start) + ' – ' + fmtDate(d.maturity) + ' (' + c.days + ' d)'], ['Preostalo dana', d.status === 'active' ? (c.remaining >= 0 ? c.remaining : 'dospeo pre ' + -c.remaining + ' d') : '—'], ['Očekivana kamata', fmtMoney(c.interest, d.cur)], ['Iznos na dospeću', fmtMoney(c.total, d.cur)], ['Kamata se isplaćuje', d.payout === 'monthly' ? 'Mesečno (≈ ' + fmtMoney(c.monthlyInterest, d.cur) + ')' : 'Na dospeću'], ['Evidentirana kamata', fmtMoney(paid, d.cur)]].map(([k, v]) => `<div class="kv"><span>${k}</span><b style="text-align:right">${v}</b></div>`).join('')}${d.notes ? `<div class="kv"><span>Napomena</span><b>${E(d.notes)}</b></div>` : ''}</div>
    ${d.status === 'active' ? `<button class="btn" data-act="dep-pay" data-id="${d.id}">Isplati (glavnica + kamata)</button><div class="btns"><button class="btn ghost" data-act="dep-renew" data-id="${d.id}">${ic('refresh')} Obnovi</button>${d.payout === 'monthly' ? `<button class="btn ghost" data-act="dep-int" data-id="${d.id}">Mesečna kamata</button>` : ''}</div>` : ''}
    <div class="btns"><button class="btn ghost" data-act="dep-edit" data-id="${d.id}">${ic('edit')} Izmeni</button><button class="btn danger" data-act="dep-del" data-id="${d.id}">${ic('trash')} Obriši</button></div></div>`;
  openSheet(E(d.name), body);
}
// Isplata: glavnica se samo vraća (nije prihod); samo kamata je prihod
function depositPaySheet(id, renew) {
  const d = S.deposits.find((x) => x.id === id), c = Core.depositCalc(d), paid = paidInterest(d);
  const remInt = Math.max(0, r2(c.interest - paid)), early = c.remaining > 0;
  const F = { dloc: d.cur === 'RSD' ? 'cash' : (S.accounts.find((a) => a.cur === d.cur && !a.archived) ? 'bank:' + S.accounts.find((a) => a.cur === d.cur && !a.archived).id : 'cash'), interest: String(remInt).replace('.', ','), date: early ? Core.today() : d.maturity };
  const html = (f) => {
    const opts = locOptions().filter((o) => !locCur(o.v) || locCur(o.v) === d.cur);
    return `<form id="sf" class="f" novalidate><div class="err" id="ferr" hidden></div>
      <div class="card" style="padding:4px 14px"><div class="kv"><span>Glavnica koja se vraća</span><b>${fmtMoney(d.principal, d.cur)}</b></div><div class="kv"><span>Preostala očekivana kamata</span><b>${fmtMoney(remInt, d.cur)}</b></div></div>
      ${early ? '<div class="note">Depozit još nije dospeo — ako se raskida pre roka, banka obično obračunava manju kamatu; upiši stvarnu kamatu.</div>' : ''}
      ${fld('Kamata koja je stvarno isplaćena', inp('interest', f.interest, 'inputmode="decimal"'))}${fld('Datum isplate', dateInp('date', f.date))}
      ${fld('Isplati na', sel('dloc', opts, f.dloc, 'data-rr'))}
      ${f.dloc === 'safe' ? notesEditor('a', d.cur, f, { sign: 1, amtName: 'tot', title: 'Novčanice u sef' }) + `<input type="hidden" name="tot" value="${r2(d.principal + (num(f.interest) || 0))}">` : ''}
      <button class="btn" type="submit">Isplati i zatvori depozit</button></form>`;
  };
  const ctx = {
    F, render: html, onOpen: (sh) => updateNotesSums($('form', sh)),
    async onSubmit(v, form) {
      const interest = num(v.interest) || 0; if (interest < 0) throw new Error('Kamata ne može biti negativna.');
      const dest = v.dloc, tot = r2(d.principal + interest), notes = dest === 'safe' ? readNotes(form, 'a', d.cur) : undefined;
      if (dest === 'safe' && Math.abs(Core.notesSum(notes) - tot) > 0.005) throw new Error(`Zbir novčanica mora biti ${fmtNum(tot)} ${d.cur}.`);
      // glavnica ide na dest, a kamata je zaseban prihod na dest; novčanice u sefu se dodeljuju celom iznosu glavnica+kamata
      const pr = Core.transferTx({ kind: 'dep_close', date: v.date, desc: 'Isplata depozita: ' + d.name, from: { loc: 'dep:' + d.id, cur: d.cur, amt: d.principal }, to: { loc: dest, cur: d.cur, amt: d.principal, notes: dest === 'safe' ? splitNotes(notes, d.principal, d.cur, true) : undefined }, meta: { depId: d.id } });
      const ops = [{ store: 'tx', put: pr }, { store: 'deposits', put: { ...d, status: early ? 'withdrawn' : 'completed', closedDate: v.date } }];
      if (interest > 0) ops.push({ store: 'tx', put: Core.incomeTx({ kind: 'interest', sub: 'interest', cat: 'Kamata', date: v.date, desc: 'Kamata: ' + d.name, loc: dest, cur: d.cur, amt: interest, notes: dest === 'safe' ? splitNotes(notes, d.principal, d.cur, false) : undefined, meta: { depId: d.id } }) });
      const bad = ops.filter((o) => o.store === 'tx').map((o) => checkTxChange(o.put)).find(Boolean); if (bad) throw new Error(bad);
      await mutate(ops); closeSheet(); render(false); toast('Depozit isplaćen. Samo kamata je evidentirana kao prihod.');
    },
  };
  openSheet('Isplata depozita', html(F), ctx);
}
// podela novčanica na deo za glavnicu i deo za kamatu (pohlepno, apoeni ostaju celi)
function splitNotes(notes, principal, cur, first) {
  const ds = Object.keys(notes).map(Number).sort((a, b) => b - a), a = {}, b = {}; let rest = Math.round(principal * 100);
  for (const d of ds) { let n = notes[d]; const take = Math.min(n, Math.floor(rest / (d * 100))); if (take > 0) { a[d] = take; rest -= take * d * 100; n -= take; } if (n > 0) b[d] = n; }
  if (rest !== 0) { const all = { ...notes }; return first ? all : {}; } // ako se ne može podeliti, sve ide na glavnicu (kamata bez novčanica nije moguća)
  return first ? a : b;
}
function depositRenewSheet(id) {
  const d = S.deposits.find((x) => x.id === id), c = Core.depositCalc(d), paid = paidInterest(d), remInt = Math.max(0, r2(c.interest - paid));
  const F = { rate: String(d.rate).replace('.', ','), start: d.maturity, maturity: Core.addMonths(d.maturity, c.months), mode: 'cap', date: Core.today() > d.maturity ? Core.today() : d.maturity, interest: String(remInt).replace('.', ',') };
  const html = (f) => `<form id="sf" class="f" novalidate><div class="err" id="ferr" hidden></div><div class="info">Glavnica ${fmtMoney(d.principal, d.cur)} ostaje oročena u novom depozitu. Staro oročenje se zatvara kao „obnovljeno“.</div>
    ${fld('Kamata iz prošlog perioda', inp('interest', f.interest, 'inputmode="decimal"'))}
    ${fld('Šta se radi sa kamatom', sel('mode', [{ v: 'cap', l: 'Dodaj na glavnicu novog depozita' }, { v: 'pay', l: 'Isplati na račun/gotovinu' }], f.mode, 'data-rr'))}
    ${f.mode === 'pay' ? fld('Isplati kamatu na', sel('dloc', locOptions({ noSafe: true }).filter((o) => !locCur(o.v) || locCur(o.v) === d.cur), f.dloc || 'cash')) : ''}
    <div class="row2">${fld('Nova kamatna stopa (%)', inp('rate', f.rate, 'inputmode="decimal"'))}${fld('Datum obnove', dateInp('start', f.start))}</div>
    ${fld('Novo dospeće', dateInp('maturity', f.maturity))}
    <button class="btn" type="submit">Obnovi depozit</button></form>`;
  openSheet('Obnova depozita', html(F), {
    F, render: html,
    async onSubmit(v) {
      const interest = num(v.interest) || 0, rate = num(v.rate); if (!isFinite(rate) || v.maturity <= v.start) throw new Error('Proveri stopu i datume.');
      const cap = v.mode === 'cap', newPr = cap ? r2(d.principal + interest) : d.principal;
      const nd = { ...d, id: Core.uid(), principal: newPr, rate, start: v.start, maturity: v.maturity, status: 'active', closedDate: undefined, notes: d.notes, sample: d.sample };
      const ops = [{ store: 'deposits', put: { ...d, status: 'renewed', closedDate: v.start } }, { store: 'deposits', put: nd }];
      ops.push({ store: 'tx', put: Core.transferTx({ kind: 'dep_close', date: v.start, desc: 'Obnova depozita: ' + d.name, from: { loc: 'dep:' + d.id, cur: d.cur, amt: d.principal }, to: { loc: 'dep:' + nd.id, cur: d.cur, amt: d.principal }, meta: { depId: d.id, renewedTo: nd.id } }) });
      if (interest > 0) ops.push({ store: 'tx', put: Core.incomeTx({ kind: 'interest', sub: 'interest', cat: 'Kamata', date: v.start, desc: 'Kamata: ' + d.name, loc: cap ? 'dep:' + nd.id : v.dloc || 'cash', cur: d.cur, amt: interest, meta: { depId: cap ? nd.id : d.id } }) });
      await mutate(ops); closeSheet(); render(false); toast('Depozit obnovljen');
    },
  });
}
function depositInterestSheet(id) {
  const d = S.deposits.find((x) => x.id === id), c = Core.depositCalc(d);
  const opts = locOptions({ noSafe: true }).filter((o) => !locCur(o.v) || locCur(o.v) === d.cur);
  openSheet('Mesečna kamata', `<form id="sf" class="f" novalidate><div class="err" id="ferr" hidden></div>${fld('Iznos kamate (' + d.cur + ')', amtInp('amt', String(c.monthlyInterest).replace('.', ',')))}${fld('Datum', dateInp('date', Core.today()))}${fld('Uplaćeno na', sel('loc', opts, opts[0].v))}<button class="btn" type="submit">Evidentiraj kamatu</button></form>`, {
    async onSubmit(v) { const a = num(v.amt); if (!(a > 0)) throw new Error('Unesi iznos.'); await mutate([{ store: 'tx', put: Core.incomeTx({ kind: 'interest', sub: 'interest', cat: 'Kamata', date: v.date, desc: 'Mesečna kamata: ' + d.name, loc: v.loc, cur: d.cur, amt: a, meta: { depId: d.id } }) }]); closeSheet(); render(false); toast('Kamata evidentirana kao prihod'); },
  });
}
function depositDelete(id) {
  const n = S.tx.filter((t) => t.meta.depId === id).length;
  confirmSheet('Obrisati depozit?', `Biće obrisano i ${n} povezanih transakcija (oročenje, kamata, isplata). Novac koji je bio skinut sa izvora vraća se na izvor. Za zatvaranje depozita koristi „Isplati“.`, 'Obriši sve', async () => {
    const del = S.tx.filter((t) => t.meta.depId === id || t.meta.renewedTo === id);
    const ops = [{ store: 'deposits', del: id }, ...del.map((t) => ({ store: 'tx', del: t.id }))];
    const arr = S.tx.filter((t) => !del.includes(t)); const v = Core.validateSafe({ tx: arr }); if (v) throw new Error('Brisanje bi poremetilo novčanice u sefu.');
    await mutate(ops); closeSheet(); render(false); toast('Depozit obrisan');
  });
}
