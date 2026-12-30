// Erzeugt data/world.json und data/puzzles.json aus Natural Earth (gemeinfrei).
// Aufruf: NODE_PATH=<node_modules mit topojson-*> node tools/build.js <Ordner mit ne_10m_*.json>
const fs = require('fs'), path = require('path'), G = require('../geo.js');
const dir = process.argv[2], out = path.join(__dirname, '..', 'data');
const read = f => JSON.parse(fs.readFileSync(path.join(dir, f))).features;
const countries = read('ne_10m_admin_0_countries_deu.json').filter(f => f.properties.ADM0_A3 !== 'BRT');
const places = read('ne_10m_populated_places.json');

// ---------- Karte ----------
const ts = require('topojson-server'), tz = require('topojson-simplify');
const LAND = { CHN: ['China', 'China'], USA: ['USA', 'USA'], TWN: ['Taiwan', 'Taiwan'], COD: ['DR Kongo', 'DR Congo'], COG: ['Republik Kongo', 'Republic of the Congo'], ARE: ['V. A. Emirate', 'UAE'], GBR: ['Großbritannien', 'United Kingdom'], CAF: ['Zentralafrika', 'Central African Rep.'] };
const ORT = { Samarqand: 'Samarkand', 'Aşgabat': 'Aschgabat', 'Salvador da Bahía': 'Salvador', 'Davao City': 'Davao', 'Ōsaka': 'Osaka', 'New York City': 'New York', 'Cuzco': 'Cusco' };
const C = countries.map(f => ({ a3: f.properties.ADM0_A3, de: LAND[f.properties.ADM0_A3]?.[0] || f.properties.NAME_DE, en: LAND[f.properties.ADM0_A3]?.[1] || f.properties.NAME_EN }));
if (!process.env.SKIP_MAP) {
  const topo = tz.presimplify(ts.topology({ c: { type: 'FeatureCollection', features: countries.map((f, i) => ({ type: 'Feature', id: i, properties: {}, geometry: f.geometry })) } }));
  const lod = (w, keep, q) => require("topojson-client").quantize(tz.filter(tz.simplify(topo, w), tz.filterWeight(topo, keep)), q);
  const hi = lod(0.0035, 0.0012, 1e5), lo = lod(0.2, 0.6, 1e4);
  fs.writeFileSync(path.join(out, 'world.json'), JSON.stringify({ hi, lo }));
}

// ---------- Raster 0,05° mit Länderindex, Küstenzellen extra ----------
const W = 7200, H = 3600, ras = new Uint8Array(W * H), edge = new Uint8Array(W * H);
countries.forEach((f, i) => {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const rings of polys) {
    const rows = new Map();
    for (const r of rings) for (let k = 1; k < r.length; k++) {
      let [x1, y1] = r[k - 1], [x2, y2] = r[k];
      const n = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / 0.04) || 1;
      for (let q = 0; q <= n; q++) { const x = Math.floor((x1 + (x2 - x1) * q / n + 180) * 20), y = Math.floor((y1 + (y2 - y1) * q / n + 90) * 20); edge[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))] = i + 1; }
      if (y1 > y2) [x1, y1, x2, y2] = [x2, y2, x1, y1];
      for (let y = Math.max(0, Math.ceil((y1 + 90) * 20 - .5)); y < H && (y + .5) / 20 - 90 < y2; y++) {
        const la = (y + .5) / 20 - 90; if (la < y1) continue;
        if (!rows.has(y)) rows.set(y, []); rows.get(y).push(x1 + (la - y1) / (y2 - y1) * (x2 - x1));
      }
    }
    for (const [y, xs] of rows) { xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil((xs[k] + 180) * 20 - .5)); x < W && (x + .5) / 20 - 180 < xs[k + 1]; x++) ras[y * W + x] = i + 1; }
  }
});
const cell = ([lo, la]) => Math.min(H - 1, Math.floor((la + 90) * 20)) * W + Math.min(W - 1, Math.floor((lo + 180) * 20));
const at = p => ras[cell(p)] - 1, land = p => { const c = cell(p); return (ras[c] || edge[c]) - 1; };

const area = new Float64Array(countries.length);
for (let y = 0; y < H; y++) { const k = 30.9 * Math.cos(((y + .5) / 20 - 90) * Math.PI / 180); for (let x = 0; x < W; x++) { const l = ras[y * W + x]; if (l) area[l - 1] += k; } }

// ---------- Orte ----------
const FAMOUS = `Berlin London Paris Madrid Rome Athens Istanbul Moscow Stockholm Oslo Cairo Lagos Nairobi Johannesburg|Cape Town|Casablanca Dakar|Addis Ababa|Dubai Riyadh Tehran Karachi Mumbai|New Delhi|Kolkata Bangkok Singapore Jakarta Manila|Hong Kong|Shanghai Beijing Seoul Tokyo Sydney Perth Auckland Honolulu Anchorage Vancouver|San Francisco|Los Angeles|Denver Chicago Miami|New York|Toronto|Mexico City|Havana Panama City Bogota Lima Quito Santiago|Buenos Aires|Rio de Janeiro|Brasilia Reykjavik Lisbon Kinshasa`;
const HARD = `Samarkand Tashkent Almaty Bishkek Ulaanbaatar Kathmandu Thimphu Dhaka Yangon Vientiane|Phnom Penh|Hanoi Colombo Male|Port Moresby|Darwin Adelaide Brisbane Hobart Noumea Suva Apia Wellington Christchurch Vladivostok Yakutsk Irkutsk Novosibirsk Yekaterinburg Murmansk Arkhangelsk Tbilisi Yerevan Baku Kabul Islamabad Lahore Ashgabat Dushanbe Muscat Sanaa Doha Baghdad Amman Beirut Ankara Tripoli Tunis Algiers Rabat Marrakesh Nouakchott Bamako Timbuktu Niamey Ndjamena Khartoum Asmara Djibouti Mogadishu Kampala Kigali Lusaka Harare Windhoek Gaborone Maputo Antananarivo|Port Louis|Luanda Libreville Accra Abidjan Freetown Conakry Praia Durban Ouagadougou Lubumbashi|Dar es Salaam|Mombasa Tromsø Helsinki Riga Kiev Warsaw Bucharest Sofia Dublin Edinburgh Bergen Porto Naples Valletta Nuuk Halifax Montreal Winnipeg Calgary Yellowknife Fairbanks Seattle Houston|New Orleans|Boston Atlanta Phoenix|Salt Lake City|Minneapolis Monterrey Tijuana Guadalajara Managua Caracas Paramaribo Cayenne Manaus Belem Recife Salvador Fortaleza|Porto Alegre|Montevideo Asuncion|La Paz|Cusco Guayaquil Cali Antofagasta|Punta Arenas|Ushuaia|Comodoro Rivadavia|Mendoza Sapporo Fukuoka Osaka Chengdu Lhasa Urumqi Harbin Kunming|Davao Denpasar|Makassar Medan|Chennai|Ahmedabad`;
const parse = s => s.split('|').flatMap(x => /^(Cape Town|Addis Ababa|New Delhi|Hong Kong|San Francisco|Los Angeles|New York|Mexico City|Buenos Aires|Rio de Janeiro|Phnom Penh|Port Moresby|Port Louis|Dar es Salaam|New Orleans|Salt Lake City|Porto Alegre|La Paz|Punta Arenas|Comodoro Rivadavia)$/.test(x) ? [x] : x.replace('Panama City', 'Panama_City').split(' ').map(y => y.replace('_', ' ')));
const norm = s => (s || '').normalize('NFD').replace(/[^a-z ]/gi, '').toLowerCase();
const miss = [];
const seen = {};
const find = tier => n => {
  const c = places.filter(p => [p.properties.NAME, p.properties.NAMEASCII, p.properties.NAME_EN].some(x => norm(x) === norm(n) || norm(x) === norm(n) + ' city')).sort((a, b) => b.properties.POP_MAX - a.properties.POP_MAX)[0];
  if (!c) { miss.push(n); return []; }
  const q = c.properties, p = [+q.LONGITUDE.toFixed(3), +q.LATITUDE.toFixed(3)];
  if (seen[p]) return []; seen[p] = 1;
  return [{ de: ORT[q.NAME_DE] || q.NAME_DE || q.NAME, en: ORT[q.NAME_EN] || q.NAME_EN || q.NAME, p, c: C.findIndex(x => x.a3 === countries[land(p)]?.properties.ADM0_A3), tier, pop: q.POP_MAX }];
};
const P = [...parse(FAMOUS).flatMap(find(1)), ...parse(HARD).flatMap(find(2))];
console.log('fehlend:', miss.join(), '| Orte', P.length);
if (process.env.LIST) console.log(P.map(x => `${x.de}/${x.en} ${x.p} ${C[x.c]?.de}`).join('\n'));

// ---------- Zufall ----------
let h = 20261230;
const rnd = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const one = a => a[Math.floor(rnd() * a.length)];
const idx = P.map((_, i) => i), DAYS = 500;
const angle = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);

// Städte, die (fast) jeder kennt: für Nordnung
const KNOWN = pickSet(`Berlin,London,Paris,Madrid,Rome,Athens,Istanbul,Moscow,Stockholm,Oslo,Cairo,Nairobi,Cape Town,Casablanca,Dubai,Tehran,Mumbai,New Delhi,Bangkok,Singapore,Jakarta,Manila,Hong Kong,Shanghai,Beijing,Seoul,Tokyo,Sydney,Perth,Auckland,Honolulu,Anchorage,Vancouver,San Francisco,Los Angeles,Denver,Chicago,Miami,New York,Toronto,Mexico City,Havana,Panama City,Lima,Santiago,Buenos Aires,Rio de Janeiro,Reykjavík,Lisbon,Johannesburg,Dublin,Edinburgh,Warsaw,Kyiv,Helsinki,Naples,Boston,Seattle,Houston,New Orleans,Montreal,Osaka,Marrakesh,Tunis,Algiers,Baghdad,Ankara,Kabul,Hanoi,Bucharest,Sofia,Porto,Beirut,Tripoli,Phoenix,Atlanta,Melbourne,Brisbane,Kathmandu`);
// Für Punktlandung: Namen, die man schon gehört hat, deren Lage aber knifflig ist
const PINS = pickSet(`Samarkand,Tashkent,Almaty,Ulaanbaatar,Kathmandu,Dhaka,Yangon,Phnom Penh,Hanoi,Colombo,Darwin,Adelaide,Brisbane,Hobart,Wellington,Christchurch,Perth,Auckland,Vladivostok,Novosibirsk,Murmansk,Tbilisi,Yerevan,Baku,Kabul,Islamabad,Lahore,Karachi,Kolkata,Mumbai,Jakarta,Manila,Hong Kong,Seoul,Osaka,Lhasa,Denpasar,Chennai,Muscat,Sanaa,Doha,Riyadh,Tehran,Baghdad,Amman,Beirut,Ankara,Tripoli,Tunis,Algiers,Marrakesh,Dakar,Timbuktu,Khartoum,Mogadishu,Addis Ababa,Nairobi,Kampala,Kigali,Lusaka,Harare,Windhoek,Maputo,Antananarivo,Luanda,Lagos,Accra,Abidjan,Kinshasa,Johannesburg,Durban,Dar es Salaam,Mombasa,Helsinki,Riga,Kyiv,Warsaw,Bucharest,Sofia,Edinburgh,Bergen,Naples,Reykjavík,Nuuk,Halifax,Montreal,Winnipeg,Calgary,Anchorage,Seattle,Denver,Houston,New Orleans,Atlanta,Phoenix,Salt Lake City,Minneapolis,Tijuana,Havana,Caracas,Bogotá,Quito,Lima,La Paz,Manaus,Recife,Salvador,Brasília,Montevideo,Asunción,Santiago,Ushuaia,Punta Arenas`);
function pickSet(s) { return s.split(',').filter(n => n !== 'Melbourne').map(n => { const i = P.findIndex(x => x.en === n); if (i < 0) throw Error('Ort fehlt: ' + n); return i; }); }
// 1 Nordnung: fünf Städte, rund um die Welt verteilt, Nord nach Süd
const lat = [], latSeen = new Set();
while (lat.length < DAYS) {
  const set = [one(KNOWN)];
  for (let k = 0; k < 60 && set.length < 5; k++) { const i = one(KNOWN); if (set.every(j => angle(P[i].p[0], P[j].p[0]) > 18 && Math.abs(P[i].p[1] - P[j].p[1]) > 0.7 && Math.abs(P[i].p[1] - P[j].p[1]) < 13)) set.push(i); }
  const key = [...set].sort().join();
  if (set.length < 5 || latSeen.has(key)) continue;
  latSeen.add(key); lat.push(shuffle(set));
}
// 2 Punktlandung: kein Ort doppelt, bevor alle dran waren
const pins = []; while (pins.length < DAYS) pins.push(...shuffle(PINS.slice()));

// 3 Geradeaus: von der Küste übers offene Meer bis zum ersten Land
const isTiny = new Set(['SAH', 'SOL', 'CYN', 'PSX', 'ESB', 'WSB']);
function ray(p, b) {
  let sea = 0;
  for (let km = 0; km < 19000; km += 3) {
    const q = G.go(p, b, km), l = land(q);
    if (!sea) { if (l < 0) sea = km; else if (km > 70) return null; }
    else if (l >= 0) return { q, l, km, sea: km - sea };
  }
  return null;
}
const rays = [];
idx.forEach(i => { for (let w = 0; w < 36; w++) {
  const b = w * 10, r = ray(P[i].p, b);
  if (!r || r.sea < 1800 || isTiny.has(C[r.l].a3)) continue;
  const v = [-.6, -.3, .3, .6].map(d => ray(P[i].p, b + d));
  if (v.some(x => !x || G.dist(x.q, r.q) > 260)) continue; // Streifschüsse sind unfair
  let solid = 0; for (let k = 0; k < 200; k += 5) if (at(G.go(P[i].p, b, r.km + k)) === r.l) solid++;
  if (solid < 20) continue; // keine schmalen Inselstreifen
  let size = 0; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (at([((r.q[0] + x * .25 + 540) % 360) - 180, Math.max(-89, Math.min(89, r.q[1] + y * .25))]) >= 0) size++;
  if (size < 45) continue; // keine Mini-Inseln
  rays.push({ i, b, q: r.q.map(x => +x.toFixed(2)), l: r.l, km: Math.round(r.km) });
} });
console.log('Geradeaus-Kandidaten', rays.length, 'Starts', new Set(rays.map(r => r.i)).size);

// 4 Luftlinie
const BAD = new Set(['SAH', 'SOL', 'CYN', 'PSX', 'KAS', 'KOS', 'TWN', 'ESB', 'WSB', 'USG', 'ATA']);
const step = (a, b, km) => { const d = G.dist(a, b), o = []; for (let s = 0; s <= d; s += km) o.push(s); return o; };
function flight(a, b) {
  const A = P[a], B = P[b], brg = G.bearing(A.p, B.p), len = {}, near = new Set(), wide = new Set();
  for (const s of step(A.p, B.p, 5)) {
    const q = G.go(A.p, brg, s), l = at(q);
    if (l >= 0) { if (C[l].a3 === 'FRA' && q[0] < -20) return null; (len[l] ||= { km: 0, first: s }).km += 5; }
    if (s % 20 === 0) { const t = G.bearing(q, B.p); for (const o of [15, 30, 45, 150, 350, 600]) for (const d of [-90, 90]) { const n = at(G.go(q, t + d, o)); if (n >= 0) (o < 50 ? near : wide).add(n); } }
  }
  const own = new Set([A.c, B.c]);
  if ([...Object.keys(len), ...near].some(l => BAD.has(C[l].a3))) return null;
  const right = Object.keys(len).map(Number).filter(l => !own.has(l) && len[l].km >= 70).sort((x, y) => len[x].first - len[y].first);
  if (right.length < 4 || right.length > 7) return null;
  // Lockvögel: die gerade Linie auf der flachen Karte, dann nahe Länder
  const my = l => Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360)), y0 = my(A.p[1]), y1 = my(B.p[1]);
  let dl = B.p[0] - A.p[0]; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
  const flat = new Set(); for (let k = 0; k <= 1500; k++) { const y = y0 + (y1 - y0) * k / 1500, l = at([((A.p[0] + dl * k / 1500 + 540) % 360) - 180, (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180 / Math.PI]); if (l >= 0) flat.add(l); }
  const ok = l => !own.has(l) && !near.has(l) && !len[l] && !BAD.has(C[l].a3) && area[l] > 2500; // keine Zwergstaaten als Lockvogel
  const lure = shuffle([...flat].filter(ok)), more = shuffle([...wide].filter(l => ok(l) && !flat.has(l)));
  const wrong = [...lure, ...more].slice(0, 12 - right.length);
  return wrong.length + right.length === 12 ? { a, b, right, opt: shuffle([...right, ...wrong]), lure: lure.length } : null;
}
const fl = [], flSeen = new Set(), used = {};
for (let k = 0; fl.length < DAYS && k < 60000; k++) {
  const a = one(idx), b = one(idx), d = G.dist(P[a].p, P[b].p), key = [a, b].sort().join();
  if (d < 3500 || d > 14500 || flSeen.has(key) || (P[a].tier === 2 && P[b].tier === 2) || (used[a] || 0) > 15 || (used[b] || 0) > 15 || P[a].c === P[b].c) continue;
  const f = flight(a, b); if (!f || (f.lure < 3 && k % 3)) continue;
  flSeen.add(key); used[a] = (used[a] || 0) + 1; used[b] = (used[b] || 0) + 1; delete f.lure; fl.push(f);
}
console.log('Luftlinien', fl.length);

// 5 Peilung: Ort aus drei Entfernungen
const bear = [], F = idx.filter(i => P[i].tier === 1);
while (bear.length < DAYS) {
  const t = one(idx), refs = shuffle(F.slice()).filter(i => { const d = G.dist(P[i].p, P[t].p); return d > 900 && d < 6500; }).slice(0, 3);
  if (refs.length < 3) continue;
  const az = refs.map(i => G.bearing(P[t].p, P[i].p));
  if (angle(az[0], az[1]) < 50 || angle(az[0], az[2]) < 50 || angle(az[1], az[2]) < 50) continue;
  const km = refs.map(i => Math.round(G.dist(P[i].p, P[t].p) / 10) * 10);
  let twin = false; // zweite passende Stelle?
  for (let b = 0; b < 360 && !twin; b += .5) { const q = G.go(P[refs[0]].p, b, km[0]); if (G.dist(q, P[t].p) > 500 && Math.abs(G.dist(q, P[refs[1]].p) - km[1]) < 250 && Math.abs(G.dist(q, P[refs[2]].p) - km[2]) < 250) twin = true; }
  if (!twin) bear.push({ t, refs, km });
}
// Tage zusammenstellen: keine Stadt zweimal am selben Tag
const rp = []; while (rp.length < DAYS + 60) rp.push(...shuffle(rays.slice()));
const pools = { lat, pin: pins, ray: rp, fly: fl, fix: bear }, cities = { lat: x => x, pin: x => [x], ray: x => [x.i], fly: x => [x.a, x.b], fix: x => [x.t, ...x.refs] };
const days = [];
for (let d = 0; d < DAYS; d++) {
  const day = {}, has = new Set();
  for (const k of ['lat', 'fly', 'ray', 'pin', 'fix']) {
    let j = pools[k].findIndex(x => !cities[k](x).some(c => has.has(c))); if (j < 0) j = 0;
    const x = pools[k].splice(j, 1)[0]; cities[k](x).forEach(c => has.add(c)); day[k] = x;
  }
  days.push(day);
}
fs.writeFileSync(path.join(out, 'puzzles.json'), JSON.stringify({ v: 2, countries: C.map(c => [c.de, c.en, c.a3]), places: P.map(p => [p.de, p.en, p.p[0], p.p[1], p.c]), days }));
for (const f of ['world.json', 'puzzles.json']) if (fs.existsSync(path.join(out, f))) console.log(f, fs.statSync(path.join(out, f)).size);
for (const d of days.slice(0, 4)) console.log(d.lat.map(i => P[i].de).join(' '), '|', P[d.pin].de, '|', P[d.ray.i].de, d.ray.b, C[d.ray.l].de, d.ray.km, '|', P[d.fly.a].de, P[d.fly.b].de, d.fly.right.map(l => C[l].de).join(), 'aus', d.fly.opt.map(l => C[l].de).join(), '|', P[d.fix.t].de, d.fix.refs.map((r, i) => P[r].de + d.fix.km[i]).join());
