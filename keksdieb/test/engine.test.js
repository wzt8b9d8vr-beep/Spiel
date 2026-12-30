const test = require('node:test'), assert = require('node:assert'), E = require('../engine.js');
const DAYS = +process.env.DAYS || 365, all = [];
let slow = 0;
for (let d = 1; d <= DAYS; d++) for (let l = 0; l < 3; l++) { const t = performance.now(); all.push(E.make('d' + d, l)); slow = Math.max(slow, performance.now() - t); }

// Bewusst zweite, unabhängige Umsetzung der Regeln
function brute(p) {
  const out = [], n = p.n, all = [...Array(n).keys()];
  for (let m = 0; m < 2 ** n; m++) {
    const lies = all.map(i => Math.floor(m / 2 ** i) % 2 === 1);
    if (lies.filter(Boolean).length !== p.lie) continue;
    for (const t of all) {
      if (!lies[t]) continue;
      const inG = g => all.filter(i => Math.floor(p.groups[g] / 2 ** i) % 2 === 1);
      const T = { me: (s, i) => i !== t, was: s => s.a === t, not: s => s.a !== t, duo: s => [s.a, s.b].includes(t), lie: s => lies[s.a], hon: s => !lies[s.a],
        xor: s => lies[s.a] !== lies[s.b], both: s => lies[s.a] && lies[s.b], any: s => lies[s.a] || lies[s.b], grp: s => inG(s.a).includes(t), cnt: s => inG(s.a).filter(i => lies[i]).length === s.b };
      if (p.says.every((s, i) => T[s.k](s, i) === !lies[i])) out.push({ lies, t });
    }
  }
  return out;
}
test('jedes Rätsel hat genau eine Lösung', () => {
  for (const p of all) { const s = brute(p); assert.equal(s.length, 1); assert.equal(s[0].t, p.t); s[0].lies.forEach((x, i) => assert.equal(x, E.answer(p)[i] > 1)); }
});
test('Lösungsweg ist korrekt, vollständig und verliert nie die wahre Lösung', () => {
  for (const p of all) {
    const steps = E.explain(p), end = steps.at(-1).to;
    for (const s of steps) { assert.equal(p.l & ~s.to.may, 0); assert.equal(s.to.must & ~p.l, 0); assert.ok(s.to.T >> p.t & 1); }
    assert.equal(end.must, p.l); assert.equal(end.may, p.l); assert.equal(end.T, 1 << p.t);
  }
});
test('Tipps helfen von jedem richtigen Zwischenstand aus weiter', () => {
  for (const p of all.slice(0, 300)) for (let k = 0; k < 6; k++) {
    const a = E.answer(p), m = a.map((x, i) => (i * 7 + k * 5) % 3 ? 0 : x);
    if (m.some(x => !x)) assert.ok(E.hint(p, m));
    const h = E.hint(p, m); // baut nur auf den Markierungen auf
    if (h) m.forEach((x, i) => { if (!x) { assert.ok(h.from.may >> i & 1); assert.ok(!(h.from.must >> i & 1)); assert.ok(h.from.T >> i & 1 || m.includes(3)); } });
    { const z = a.map(x => x === 3 ? 2 : x); assert.ok(E.hint(p, z)); }
  }
});
test('Schwierigkeit steigt, gleicher Tag bleibt gleich', () => {
  const w = [0, 1, 2].map(l => all.filter(p => p.level === l)).map(x => x.reduce((a, p) => a + p.grade.work, 0) / x.length);
  console.log({ gedankenschritte: w, langsamstes_ms: slow });
  assert.ok(w[0] < w[1] && w[1] < w[2]); assert.ok(slow < 2000);
  assert.deepEqual(E.make('d5', 2), all[14]);
  assert.equal(new Set(all.map(p => JSON.stringify([p.kids, p.says]))).size, all.length);
});
