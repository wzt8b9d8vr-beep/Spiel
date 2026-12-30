const test = require('node:test'), assert = require('node:assert'), E = require('../engine.js');
const DAYS = +process.env.DAYS || 200;
const puzzles = [], ms = [];
for (let d = 1; d <= DAYS; d++) { const t = performance.now(); puzzles.push(E.daily(d)); ms.push(performance.now() - t); }

test('jeder Tag ist lösbar und das Maximum wird mit genau erlaubten Zügen erreicht', () => {
  for (const p of puzzles) {
    let gone = 0, sum = 0;
    assert.ok(p.path.length <= E.MOVES);
    for (const id of p.path) {
      assert.equal(E.blockers(p.sticks, id, gone).length, 0);
      gone |= 1 << id; sum += p.sticks[id].v;
    }
    assert.equal(sum, p.best);
  }
});

test('Löser findet dasselbe Maximum wie vollständiges Durchprobieren', () => {
  for (const p of puzzles.slice(0, 40)) {
    let level = new Map([[0, 0]]);
    for (let m = 0; m < E.MOVES; m++) {
      const next = new Map();
      for (const [g, s] of level) for (const st of p.sticks)
        if (!(g >> st.id & 1) && !(st.above & ~g)) next.set(g | 1 << st.id, s + st.v);
      level = next;
    }
    assert.equal(Math.max(...level.values()), p.best);
  }
});

test('oben/unten stimmt mit der gezeichneten Lage überein und ist gut sichtbar', () => {
  for (const p of puzzles) for (const a of p.sticks) for (const b of p.sticks) {
    if (b.id <= a.id) continue;
    const c = E.cross(a, b);
    assert.equal(!!c, !!(a.above >> b.id & 1));
    if (c) assert.ok(c.sin >= 0.34);
  }
});

test('gleicher Tag = gleicher Stapel, verschiedene Tage = verschiedene Stapel', () => {
  assert.deepEqual(E.daily(7), puzzles[6]);
  assert.equal(new Set(puzzles.map(p => JSON.stringify(p.sticks))).size, DAYS);
  assert.equal(E.dayNo(new Date(2026, 11, 30, 23, 59)), 1);
  assert.equal(E.dayNo(new Date(2026, 11, 31, 0, 0)), 2);
  assert.equal(E.dayNo(new Date(2027, 6, 1)), 184);
});

test('Tempo und Balance (Ausgabe)', () => {
  ms.sort((a, b) => a - b);
  const g = puzzles.map(p => E.greedy(p.sticks) / p.best);
  const with20 = puzzles.filter(p => p.path.some(i => p.sticks[i].v === 20)).length;
  console.log({ median: ms[DAYS >> 1], p99: ms[Math.floor(DAYS * .99)], max: ms.at(-1), greedyAvg: g.reduce((a, b) => a + b) / DAYS,
    best: [Math.min(...puzzles.map(p => p.best)), Math.max(...puzzles.map(p => p.best))], with20: with20 / DAYS });
  assert.ok(ms.at(-1) < 5000);
});
