const test = require('node:test'), assert = require('node:assert'), G = require('../geo.js'), D = require('../data/puzzles.json');
const W = require('../data/world.json'), path = require('path');
const load = f => require(path.join(__dirname, '..', 'lib', f));
const p = i => [D.places[i][2], D.places[i][3]];
test('Kugelgeometrie stimmt mit bekannten Werten', () => {
  assert.ok(Math.abs(G.dist([13.4, 52.52], [-74, 40.71]) - 6385) < 15); // Berlin – New York
  assert.ok(Math.abs(G.bearing([13.4, 52.52], [139.7, 35.69]) - 41.5) < 1.5); // Berlin – Tokio: Nordost
  const q = G.go([10, 50], 77, 5000); assert.ok(Math.abs(G.dist([10, 50], q) - 5000) < 1e-6);
});
test('Wertung: perfekt = 1000, alles ankreuzen und umgekehrt sortieren = 0', () => {
  for (const d of D.days) {
    const lat = Object.fromEntries(d.lat.map(i => [i, p(i)[1]])), best = [...d.lat].sort((a, b) => lat[b] - lat[a]);
    assert.equal(G.sorted(best, lat), 1000); assert.equal(G.sorted(best.reverse(), lat), 0);
    assert.equal(G.picks(d.fly.right, d.fly.right), 1000); assert.ok(G.picks(d.fly.opt, d.fly.right) <= 400);
  }
  assert.equal(G.near(10, 40, 900), 1000); assert.ok(G.near(3000, 40, 900) < 50);
});
test('Aufbau jedes Tages', () => {
  assert.equal(D.days.length, 500);
  for (const d of D.days) {
    assert.equal(new Set(d.fly.opt).size, 12); assert.ok(d.fly.right.every(x => d.fly.opt.includes(x)));
    const all = [...d.lat, d.pin, d.ray.i, d.fly.a, d.fly.b, d.fix.t, ...d.fix.refs];
    assert.ok(new Set(all).size >= all.length - 1);
    d.fix.refs.forEach((r, k) => assert.ok(Math.abs(G.dist(p(r), p(d.fix.t)) - d.fix.km[k]) <= 5));
    assert.ok(G.dist(G.go(p(d.ray.i), d.ray.b, d.ray.km), d.ray.q) < 5);
  }
});
test('Überflüge und Landepunkte gegen die Karte geprüft (unabhängig vom Raster)', () => {
  const topo = load('topojson-client.min.js'), geo = topo.feature(W.hi, W.hi.objects.c).features;
  const box = geo.map(f => { let b = [1e9, 1e9, -1e9, -1e9]; const polys = f.geometry ? (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) : [];
    for (const r of polys) for (const [x, y] of r[0]) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return { b, polys, id: f.id }; });
  const inside = (q, id) => { const g = box.find(x => x.id === id); if (q[0] < g.b[0] || q[0] > g.b[2] || q[1] < g.b[1] || q[1] > g.b[3]) return false;
    return g.polys.some(rs => rs.reduce((c, r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > q[1]) !== (r[j][1] > q[1]) && q[0] < (r[j][0] - r[i][0]) * (q[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }, false)); };
  for (const d of D.days.slice(0, 150)) {
    const a = p(d.fly.a), b = p(d.fly.b), brg = G.bearing(a, b), n = G.dist(a, b);
    for (const id of d.fly.opt) { let km = 0; for (let s = 0; s < n; s += 10) if (inside(G.go(a, brg, s), id)) km += 10;
      if (d.fly.right.includes(id)) assert.ok(km >= 40, D.countries[id][0] + km); else assert.ok(km === 0, D.countries[id][0] + km); }
    let hit = false; for (let s = -10; s <= 150 && !hit; s += 5) hit = inside(G.go(p(d.ray.i), d.ray.b, d.ray.km + s), d.ray.l); assert.ok(hit, JSON.stringify(d.ray));
  }
});
