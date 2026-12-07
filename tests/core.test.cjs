const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Core = require('../core.js');

const day = '2026-12-07';
const rates = Core.rateIndex([
  { id: 'EUR|2026-12-04', cur: 'EUR', date: '2026-12-04', mid: 117.6479, src: 'nbs' },
  { id: 'USD|2026-12-04', cur: 'USD', date: '2026-12-04', mid: 108.8123, src: 'nbs' },
  { id: 'CHF|2026-12-04', cur: 'CHF', date: '2026-12-04', mid: 127.7809, src: 'nbs' },
]);
const ledger = () => ({ tx: [], accounts: [{ id: 'a', cur: 'RSD' }, { id: 'b', cur: 'RSD' }], deposits: [] });

test('prihod i rashod pomeraju stanje i statistiku', () => {
  const S = ledger();
  S.tx.push(Core.incomeTx({ date: day, sub: 'salary', cat: 'Plata', loc: 'bank:a', cur: 'RSD', amt: 10000 }));
  S.tx.push(Core.expenseTx({ date: day, cat: 'Hrana', loc: 'bank:a', cur: 'RSD', amt: 2500 }));
  assert.equal(Core.balMap(S)['bank:a'].RSD, 7500);
  assert.equal(Core.flows(S, rates, day, day, 'RSD').income, 10000);
  assert.equal(Core.flows(S, rates, day, day, 'RSD').expense, 2500);
});

test('prenos između sopstvenih računa ne menja neto imovinu', () => {
  const S = ledger();
  S.tx.push(Core.incomeTx({ date: day, sub: 'salary', loc: 'bank:a', cur: 'RSD', amt: 10000 }));
  const before = Core.netWorthAt(S, rates, 'RSD', day);
  S.tx.push(Core.transferTx({ date: day, from: { loc: 'bank:a', cur: 'RSD', amt: 3000 }, to: { loc: 'bank:b', cur: 'RSD', amt: 3000 } }));
  assert.equal(Core.netWorthAt(S, rates, 'RSD', day), before);
  assert.equal(Core.balMap(S)['bank:a'].RSD, 7000);
  assert.equal(Core.balMap(S)['bank:b'].RSD, 3000);
  assert.equal(Core.flows(S, rates, day, day, 'RSD').income, 10000);
});

test('sef računa apoene, smanjuje ih pri rashodu i čuva validnost', () => {
  const S = ledger();
  S.tx.push(Core.adjustTx({ date: day, loc: 'safe', cur: 'EUR', amt: 50, notes: { 10: 5 } }));
  S.tx.push(Core.expenseTx({ date: day, cat: 'Ostalo', loc: 'safe', cur: 'EUR', amt: 20, notes: { 10: -2 } }));
  assert.equal(Core.balMap(S).safe.EUR, 30);
  assert.equal(Core.safeNotes(S).EUR[10], 3);
  assert.equal(Core.validateSafe(S), null);
});

test('oročenje prebacuje iznos bez promene ukupne imovine, a kamata se računa', () => {
  const S = ledger();
  S.tx.push(Core.incomeTx({ date: '2026-01-01', sub: 'salary', loc: 'bank:a', cur: 'RSD', amt: 50000 }));
  S.deposits.push({ id: 'd', principal: 20000, cur: 'RSD', rate: 5, start: '2026-01-01', maturity: '2027-01-01', status: 'active' });
  S.tx.push(Core.transferTx({ kind: 'dep_open', date: '2026-01-01', from: { loc: 'bank:a', cur: 'RSD', amt: 20000 }, to: { loc: 'dep:d', cur: 'RSD', amt: 20000 } }));
  const totals = Core.totals(S, rates, 'RSD', '2026-12-07');
  assert.equal(totals.bank, 30000);
  assert.equal(totals.dep, 20000);
  assert.equal(totals.total, 50000);
  assert.equal(Core.depositCalc(S.deposits[0], day).interest, 1000);
});

test('NBS paritet i srednji kurs daju dinarski ekvivalent', () => {
  assert.equal(Core.convert(rates, 100, 'EUR', 'RSD', day), 11764.79);
  assert.equal(Core.convert(rates, 100, 'RSD', 'EUR', day), 100 / 117.6479);
});

test('brisanje/edit logika se svodi na preračun knjige transakcija', () => {
  const S = ledger();
  const salary = Core.incomeTx({ id: 'salary', date: day, loc: 'bank:a', cur: 'RSD', amt: 10000 });
  const spend = Core.expenseTx({ id: 'spend', date: day, loc: 'bank:a', cur: 'RSD', amt: 2500 });
  S.tx.push(salary, spend);
  assert.equal(Core.balMap(S)['bank:a'].RSD, 7500);
  S.tx = S.tx.filter((tx) => tx.id !== spend.id);
  assert.equal(Core.balMap(S)['bank:a'].RSD, 10000);
  S.tx[0] = Core.incomeTx({ ...salary, loc: 'bank:a', cur: 'RSD', amt: 12000 });
  assert.equal(Core.balMap(S)['bank:a'].RSD, 12000);
});

test('javni rates.json parsira današnje EUR, USD i CHF kurseve', () => {
  const parsed = Core.parseRatesJson(JSON.parse(fs.readFileSync(require.resolve('../rates.json'), 'utf8')));
  assert.deepEqual(parsed.map((r) => r.cur).sort(), ['CHF', 'EUR', 'USD']);
  assert.ok(parsed.every((r) => r.date === day && r.src === 'nbs'));
});

