/* Obrasci 2: Photoshop poslovi, gorivo i vozila, snimanje promena u sefu, ručni kurs */

/* ---------- Photoshop ---------- */
function jobSheet(job, preset = {}) {
  const ed = !!job, tx = ed && job.txId ? S.tx.find((t) => t.id === job.txId) : null;
  const F = job ? { client: job.client, service: job.service, date: job.date, amt: String(job.amount).replace('.', ','), status: job.status, paidDate: job.paidDate || job.date, notes: job.notes || '', aloc: job.loc || 'cash', acur: job.cur } : { client: '', service: '', date: Core.today(), amt: '', status: 'paid', paidDate: Core.today(), notes: '', aloc: 'cash', acur: lastCur(), ...preset };
  if (tx) putNotesInF(F, 'a', tx.legs);
  const html = (f) => {
    const cur = curOf(f, 'a');
    return `<form id="sf" class="f" novalidate><div class="err" id="ferr" hidden></div>
      ${fld('Klijent / projekat', inp('client', f.client, 'placeholder="npr. Studio Nova — baner"'))}${fld('Opis usluge', inp('service', f.service, 'placeholder="npr. Retuš 20 fotografija"'))}
      ${fld('Zarađeni iznos', amtInp('amt', f.amt || ''))}
      ${fld('Status plaćanja', sel('status', [{ v: 'paid', l: 'Plaćeno' }, { v: 'unpaid', l: 'Neplaćeno (faktura čeka)' }], f.status, 'data-rr'))}
      <div class="row2">${fld('Datum posla', dateInp('date', f.date))}${f.status === 'paid' ? fld('Datum uplate', dateInp('paidDate', f.paidDate || f.date)) : ''}</div>
      ${endpointFields(f, 'a', { label: f.status === 'paid' ? 'Uplaćeno na' : 'Stiže na (planirano)', sign: 1, amtName: 'amt', notesTitle: 'Novčanice u sef' })}
      ${fld('Napomena', inp('notes', f.notes))}<button class="btn" type="submit">${ed ? 'Sačuvaj' : 'Dodaj posao'}</button>${ed ? `<button class="btn danger" type="button" data-act="job-del" data-id="${job.id}">Obriši posao</button>` : ''}</form>`;
  };
  const ctx = {
    F, render: html, onOpen: (sh) => updateNotesSums($('form', sh)),
    async onSubmit(v, form) {
      const amt = num(v.amt), cur = curOf(v, 'a'), loc = v.aloc; if (!v.client.trim()) throw new Error('Unesi klijenta ili naziv projekta.'); if (!(amt > 0)) throw new Error('Unesi iznos.');
      const id = job ? job.id : Core.uid(); const paid = v.status === 'paid', paidDate = paid ? v.paidDate || v.date : null;
      const o = { id, client: v.client.trim(), service: v.service.trim(), date: v.date, amount: amt, cur, status: v.status, paidDate, loc, notes: v.notes.trim(), txId: null, sample: job ? job.sample : false };
      const ops = [];
      if (paid) {
        const notes = loc === 'safe' ? readNotes(form, 'a', cur) : undefined; if (loc === 'safe' && Math.abs(Core.notesSum(notes) - amt) > 0.005) throw new Error(`Zbir novčanica mora biti ${fmtNum(amt)} ${cur}.`);
        const nt = Core.incomeTx({ id: tx ? tx.id : undefined, ts: tx ? tx.ts : undefined, sample: o.sample, kind: 'income', sub: 'photoshop', cat: 'Photoshop', date: paidDate, desc: o.client + (o.service ? ' — ' + o.service : ''), loc, cur, amt, notes, meta: { jobId: id } });
        const bad = checkTxChange(nt, tx && tx.id); if (bad) throw new Error(bad); o.txId = nt.id; ops.push({ store: 'tx', put: nt });
      } else if (tx) { const bad = checkTxChange(null, null, tx.id); if (bad) throw new Error(bad); ops.push({ store: 'tx', del: tx.id }); }
      ops.unshift({ store: 'jobs', put: o }); await mutate(ops); closeSheet(); render(false); toast(paid ? 'Posao sačuvan — uplata evidentirana' : 'Posao sačuvan kao neplaćen');
    },
  };
  openSheet(ed ? 'Photoshop posao' : 'Novi Photoshop posao', html(F), ctx);
}
function jobDelete(id) {
  const j = S.jobs.find((x) => x.id === id);
  confirmSheet('Obrisati posao?', 'Briše se posao i evidentirana uplata (ako postoji); stanje se preračunava.', 'Obriši', async () => {
    const ops = [{ store: 'jobs', del: id }]; if (j && j.txId) { const bad = checkTxChange(null, null, j.txId); if (bad) throw new Error(bad); ops.push({ store: 'tx', del: j.txId }); }
    await mutate(ops); closeSheet(); render(false); toast('Obrisano');
  });
}

/* ---------- gorivo ---------- */
function vehicleSheet(v) {
  openSheet(v ? 'Vozilo' : 'Novo vozilo', `<form id="sf" class="f" novalidate><div class="err" id="ferr" hidden></div>${fld('Naziv vozila', inp('name', v ? v.name : '', 'placeholder="npr. Škoda Octavia"'))}${fld('Registarska oznaka (opciono)', inp('plate', v ? v.plate || '' : ''))}<button class="btn" type="submit">Sačuvaj</button>${v ? `<button class="btn danger" type="button" data-act="veh-del" data-id="${v.id}">Obriši vozilo</button>` : ''}</form>`, {
    async onSubmit(f) { if (!f.name.trim()) throw new Error('Unesi naziv.'); await mutate([{ store: 'vehicles', put: { id: v ? v.id : Core.uid(), name: f.name.trim(), plate: f.plate.trim(), sample: v ? v.sample : false } }]); closeSheet(); render(false); },
  });
}
function vehicleDelete(id) {
  if (S.fuel.some((f) => f.vehicleId === id)) return toast('Vozilo ima unose goriva. Prvo obriši te unose.', true);
  confirmSheet('Obrisati vozilo?', 'Vozilo nema unosa goriva.', 'Obriši', async () => { await mutate([{ store: 'vehicles', del: id }]); A.vehicle = null; closeSheet(); render(false); });
}
function fuelSheet(en, preset = {}) {
  if (!S.vehicles.length) return vehicleSheet();
  const ed = !!en, tx = ed && en.txId ? S.tx.find((t) => t.id === en.txId) : null;
  const F = en ? { date: en.date, station: en.station || '', liters: String(en.liters).replace('.', ','), ppl: String(en.ppl).replace('.', ','), total: String(en.total).replace('.', ','), vehicleId: en.vehicleId, odo: en.odo ?? '', notes: en.notes || '', aloc: en.loc || 'cash', acur: en.cur } : { date: Core.today(), station: '', liters: '', ppl: '', total: '', vehicleId: preset.vehicleId || A.vehicle || S.vehicles[0].id, odo: '', notes: '', aloc: 'cash', acur: lastCur() };
  if (tx) putNotesInF(F, 'a', tx.legs);
  const html = (f) => `<form id="sf" class="f" novalidate><div class="err" id="ferr" hidden></div>
    ${fld('Vozilo', sel('vehicleId', S.vehicles.map((x) => ({ v: x.id, l: x.name })), f.vehicleId))}
    <div class="row2">${fld('Datum', dateInp('date', f.date))}${fld('Pumpa', inp('station', f.station, 'placeholder="npr. NIS"'))}</div>
    <div class="row3">${fld('Litara', inp('liters', f.liters, 'inputmode="decimal" data-fuel="1" placeholder="0,00"'))}${fld('Cena po litru', inp('ppl', f.ppl, 'inputmode="decimal" data-fuel="1" placeholder="0,00"'))}</div>
    ${fld('Ukupna cena', amtInp('total', f.total))}
    ${fld('Kilometraža (odometar)', inp('odo', f.odo, 'inputmode="numeric" placeholder="km"'))}
    ${endpointFields({ ...f }, 'a', { label: 'Plaćeno iz', sign: -1, amtName: 'total', notesTitle: 'Novčanice iz sefa' })}
    ${fld('Napomena', inp('notes', f.notes))}<div class="muted small">Potrošnja se računa između uzastopnih sipanja do pune tanke (ista metoda koju koristi većina aplikacija).</div>
    <button class="btn" type="submit">${ed ? 'Sačuvaj' : 'Dodaj sipanje'}</button>${ed ? `<button class="btn danger" type="button" data-act="fuel-del" data-id="${en.id}">Obriši</button>` : ''}</form>`;
  const ctx = {
    F, render: html, onOpen: (sh) => updateNotesSums($('form', sh)),
    onInput(form, el) {
      if (!el.dataset.fuel) return;
      const L = num(form.elements.liters.value), P = num(form.elements.ppl.value);
      if (isFinite(L) && isFinite(P) && L > 0 && P > 0) { form.elements.total.value = String(r2(L * P)).replace('.', ','); updateNotesSums(form); }
    },
    async onSubmit(v, form) {
      const L = num(v.liters), tot = num(v.total); let P = num(v.ppl);
      if (!(L > 0)) throw new Error('Unesi broj litara.'); if (!(tot > 0)) throw new Error('Unesi ukupnu cenu.'); if (!(P > 0)) P = r2(tot / L);
      const cur = curOf(v, 'a'), loc = v.aloc, odo = v.odo === '' ? null : num(v.odo); if (odo != null && !isFinite(odo)) throw new Error('Kilometraža nije ispravna.');
      const notes = loc === 'safe' ? readNotes(form, 'a', cur) : undefined; if (loc === 'safe' && Math.abs(Core.notesSum(notes) + tot) > 0.005) throw new Error(`Zbir novčanica mora biti −${fmtNum(tot)} ${cur}.`);
      const id = en ? en.id : Core.uid(), veh = S.vehicles.find((x) => x.id === v.vehicleId);
      const nt = Core.expenseTx({ id: tx ? tx.id : undefined, ts: tx ? tx.ts : undefined, sample: en ? en.sample : false, date: v.date, cat: 'Gorivo', desc: 'Gorivo' + (veh ? ' — ' + veh.name : '') + (v.station.trim() ? ' (' + v.station.trim() + ')' : ''), loc, cur, amt: tot, notes, meta: { fuelId: id } });
      const bad = checkTxChange(nt, tx && tx.id); if (bad) throw new Error(bad);
      const o = { id, date: v.date, station: v.station.trim(), liters: L, ppl: P, total: tot, cur, vehicleId: v.vehicleId, odo, notes: v.notes.trim(), loc, txId: nt.id, sample: en ? en.sample : false };
      A.vehicle = v.vehicleId;
      await mutate([{ store: 'fuel', put: o }, { store: 'tx', put: nt }, { store: 'kv', put: { k: 'lastCur', v: cur } }]); closeSheet(); render(false); toast('Sipanje sačuvano');
    },
  };
  openSheet(ed ? 'Sipanje goriva' : 'Novo sipanje goriva', html(F), ctx);
}
function fuelDelete(id) {
  const f = S.fuel.find((x) => x.id === id);
  confirmSheet('Obrisati sipanje?', 'Briše se i povezani rashod; stanje se preračunava.', 'Obriši', async () => {
    const ops = [{ store: 'fuel', del: id }]; if (f.txId) { const bad = checkTxChange(null, null, f.txId); if (bad) throw new Error(bad); ops.push({ store: 'tx', del: f.txId }); }
    await mutate(ops); closeSheet(); render(false); toast('Obrisano');
  });
}

/* ---------- sef: čuvanje promena ---------- */
function safeSaveSheet(cur) {
  const draft = A.safeDraft[cur] || {}, lines = Object.keys(draft).filter((d) => draft[d]).map(Number).sort((a, b) => b - a);
  if (!lines.length) return toast('Nema izmena za čuvanje.', true);
  const net = lines.reduce((s, d) => s + d * draft[d], 0);
  const F = { date: Core.today(), mode: net > 0 ? 'adjust' : net < 0 ? 'expense' : 'adjust', cat: 'Ostalo', other: 'cash', reason: '' };
  const accs = S.accounts.filter((a) => a.cur === cur && !a.archived).map((a) => ({ v: 'bank:' + a.id, l: a.name + ' (' + a.cur + ')' }));
  const otherOpts = [{ v: 'cash', l: 'Gotovina (novčanik)' }, ...accs];
  const modes = net > 0 ? [{ v: 'adjust', l: 'Početno stanje / korekcija (bez izvora)' }, { v: 'transfer', l: 'Prebačeno iz gotovine/računa' }, { v: 'income', l: 'Primljeno kao prihod' }] : net < 0 ? [{ v: 'expense', l: 'Potrošeno (rashod)' }, { v: 'transfer', l: 'Prebačeno u gotovinu/na račun' }, { v: 'adjust', l: 'Korekcija (greška u evidenciji)' }] : [{ v: 'adjust', l: 'Razmena apoena (isti iznos)' }];
  const html = (f) => `<form id="sf" class="f" novalidate><div class="err" id="ferr" hidden></div>
    <div class="card" style="padding:4px 14px">${lines.map((d) => `<div class="kv"><span>${draft[d] > 0 ? 'Dodato' : 'Skinuto'}</span><b class="${draft[d] > 0 ? 'pos' : 'neg'}">${draft[d] > 0 ? '+' : '−'}${Math.abs(draft[d])} × ${d} ${cur}</b></div>`).join('')}<div class="kv"><span>Ukupna promena</span><b class="${net >= 0 ? 'pos' : 'neg'}">${fmtMoney(net, cur, { plus: true })}</b></div></div>
    ${net !== 0 ? fld('Šta je u pitanju?', sel('mode', modes, f.mode, 'data-rr')) : ''}
    ${f.mode === 'expense' ? fld('Kategorija', sel('cat', allCats('expense').map((c) => ({ v: c, l: c })), f.cat)) : ''}
    ${f.mode === 'transfer' ? fld(net > 0 ? 'Iz čega je prebačeno' : 'Gde je prebačeno', sel('other', otherOpts, f.other)) : ''}
    ${f.mode === 'income' ? fld('Kategorija prihoda', sel('cat', allCats('income').map((c) => ({ v: c, l: c })), 'Ostalo')) : ''}
    ${fld('Datum', dateInp('date', f.date))}${fld('Razlog / napomena', inp('reason', f.reason, 'placeholder="npr. Kupovina cipela"'))}
    <button class="btn" type="submit">Sačuvaj u istoriju sefa</button></form>`;
  openSheet('Čuvanje promena u sefu', html(F), {
    F, render: html,
    async onSubmit(v) {
      const notes = {}; lines.forEach((d) => (notes[d] = draft[d])); const amt = net, base = { date: v.date, desc: v.reason.trim() };
      let tx;
      if (v.mode === 'expense') tx = Core.expenseTx({ ...base, cat: v.cat, loc: 'safe', cur, amt: -net, notes });
      else if (v.mode === 'income') tx = Core.incomeTx({ ...base, sub: 'other', cat: v.cat, loc: 'safe', cur, amt: net, notes });
      else if (v.mode === 'transfer') tx = net > 0 ? Core.transferTx({ ...base, from: { loc: v.other, cur, amt: net }, to: { loc: 'safe', cur, amt: net, notes } }) : Core.transferTx({ ...base, from: { loc: 'safe', cur, amt: -net, notes }, to: { loc: v.other, cur, amt: -net } });
      else tx = Core.adjustTx({ ...base, desc: base.desc || (net === 0 ? 'Razmena apoena' : 'Korekcija stanja sefa'), loc: 'safe', cur, amt: net, notes });
      const bad = checkTxChange(tx); if (bad) throw new Error(bad);
      await mutate([{ store: 'tx', put: tx }]); delete A.safeDraft[cur]; closeSheet(); render(false); toast('Promena sefa sačuvana u istoriji');
    },
  });
}

/* ---------- ručni unos kursa ---------- */
function manualRateSheet() {
  const idx = A.idx, d = Core.today();
  openSheet('Ručni unos NBS kursa', `<form id="sf" class="f" novalidate><div class="err" id="ferr" hidden></div><div class="note">Koristi samo ako automatsko preuzimanje ne radi. Upiši srednji kurs sa nbs.rs (RSD za 1 jedinicu). Kurs se čuva kao „ručno“.</div>${fld('Datum kursa', dateInp('date', d))}
    <div class="row3">${['EUR', 'USD', 'CHF'].map((c) => fld(c, inp(c, '', 'inputmode="decimal" placeholder="' + (Core.rateAt(idx, c, d) ? fmtNum(Core.rateAt(idx, c, d), 4) : '0,0000') + '"'))).join('')}</div><button class="btn" type="submit">Sačuvaj kurs</button></form>`, {
    async onSubmit(v) { const ops = []; for (const c of ['EUR', 'USD', 'CHF']) { const m = num(v[c]); if (v[c] !== '' && (!(m > 0) || m > 100000)) throw new Error('Kurs ' + c + ' nije ispravan.'); if (m > 0) ops.push({ store: 'rates', put: { id: c + '|' + v.date, cur: c, date: v.date, mid: m, src: 'manual' } }); } if (!ops.length) throw new Error('Unesi bar jedan kurs.'); await mutate(ops); rebuildIdx(); closeSheet(); render(false); toast('Kurs sačuvan'); },
  });
}
