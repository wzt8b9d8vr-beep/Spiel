// Spiellogik ohne DOM. Läuft im Browser (window.Engine) und in Node (Tests).
// Nur + - * / und sqrt: die sind in jedem Browser bitgenau gleich, also bekommen alle denselben Stapel.
(function (root) {
  const W = 1000, H = 1060, LEN = 520, MOVES = 10;
  const DAY1 = Date.UTC(2026, 11, 30);
  // Mo … So: unter der Woche kleiner, am Wochenende größer
  const SIZE = [16, 17, 18, 19, 20, 21, 22];

  function rng(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return () => {
      h = (h + 0x6d2b79f5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pointDist(px, py, s) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    let t = ((px - s.x1) * dx + (py - s.y1) * dy) / (dx * dx + dy * dy);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = s.x1 + t * dx - px, ey = s.y1 + t * dy - py;
    return Math.sqrt(ex * ex + ey * ey);
  }

  // null = kreuzen sich nicht, sonst Schnittpunkt mit Lage auf beiden Stäbchen und Winkel
  function cross(a, b) {
    const ax = a.x2 - a.x1, ay = a.y2 - a.y1, bx = b.x2 - b.x1, by = b.y2 - b.y1;
    const d = ax * by - ay * bx;
    if (d === 0) return null;
    const t = ((b.x1 - a.x1) * by - (b.y1 - a.y1) * bx) / d;
    const u = ((b.x1 - a.x1) * ay - (b.y1 - a.y1) * ax) / d;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { t, u, x: a.x1 + t * ax, y: a.y1 + t * ay, sin: Math.abs(d) / (LEN * LEN) };
  }

  function candidate(r) {
    let dx, dy, n;
    do { dx = r() * 2 - 1; dy = r() * 2 - 1; n = Math.sqrt(dx * dx + dy * dy); } while (n > 1 || n < 0.1);
    dx = dx / n * LEN / 2; dy = dy / n * LEN / 2;
    const cx = W / 2 + (r() + r() - 1) * 470, cy = H / 2 + (r() + r() - 1) * 500;
    const s = { x1: Math.round(cx - dx), y1: Math.round(cy - dy), x2: Math.round(cx + dx), y2: Math.round(cy + dy) };
    const ok = (x, y) => x > 25 && x < W - 25 && y > 25 && y < H - 25;
    return ok(s.x1, s.y1) && ok(s.x2, s.y2) ? s : null;
  }

  // Jede Lage muss mit bloßem Auge eindeutig sein: keine flachen Winkel, keine Beinahe-Berührungen,
  // keine Kreuzung direkt an der Spitze und keine zwei Kreuzungen übereinander.
  function fits(s, sticks) {
    const hits = [];
    for (const o of sticks) {
      const c = cross(s, o);
      if (!c) {
        if (pointDist(s.x1, s.y1, o) < 32 || pointDist(s.x2, s.y2, o) < 32 ||
            pointDist(o.x1, o.y1, s) < 32 || pointDist(o.x2, o.y2, s) < 32) return null;
      } else {
        if (c.sin < 0.34 || c.t < 0.07 || c.t > 0.93 || c.u < 0.07 || c.u > 0.93) return null;
        for (const p of hits.concat(o.pts)) {
          const ex = p.x - c.x, ey = p.y - c.y;
          if (ex * ex + ey * ey < 1100) return null;
        }
        hits.push({ x: c.x, y: c.y, o });
      }
    }
    return hits;
  }

  function pile(r, n) {
    const sticks = [];
    for (let tries = 0; sticks.length < n; tries++) {
      if (tries > 1500) return null;
      const s = candidate(r);
      if (!s) continue;
      const hits = fits(s, sticks);
      if (!hits || (sticks.length && !hits.length)) continue;
      s.pts = hits;
      s.above = 0;            // Bitmaske: wer liegt direkt auf mir
      s.id = sticks.length;   // höhere id = weiter oben
      for (const h of hits) { h.o.pts.push(h); h.o.above |= 1 << s.id; }
      sticks.push(s);
    }
    for (const s of sticks) delete s.pts;
    return sticks;
  }

  const bits = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };

  // Alle Stäbchen, die weg müssen, damit i frei ist (samt i)
  function closures(sticks) {
    const c = [];
    for (let i = sticks.length - 1; i >= 0; i--) {
      c[i] = 1 << i;
      for (let j = i + 1; j < sticks.length; j++) if (sticks[i].above >> j & 1) c[i] |= c[j];
    }
    return c;
  }

  // Exaktes Maximum mit höchstens `moves` Zügen (Branch and Bound)
  function solve(sticks, moves = MOVES) {
    const n = sticks.length, need = closures(sticks), v = sticks.map(s => s.v);
    const order = v.map((_, i) => i).sort((a, b) => v[b] - v[a] || bits(need[a]) - bits(need[b]) || a - b);
    let best = -1, mask = 0;
    (function go(k, taken, banned, sum, left) {
      if (sum > best) { best = sum; mask = taken; }
      let bound = sum, l = left;
      for (let q = k; q < n && l; q++) if (!((taken | banned) >> order[q] & 1)) { bound += v[order[q]]; l--; }
      if (bound <= best || k === n || !left) return;
      const i = order[k];
      if (taken >> i & 1) return go(k + 1, taken, banned, sum, left);
      const add = need[i] & ~taken, c = bits(add);
      if (c <= left && !(add & banned)) {
        let g = 0;
        for (let j = 0; j < n; j++) if (add >> j & 1) g += v[j];
        go(k + 1, taken | add, banned, sum + g, left - c);
      }
      go(k + 1, taken, banned | 1 << i, sum, left);
    })(0, 0, 0, 0, moves);
    const path = [];
    for (let i = n - 1; i >= 0; i--) if (mask >> i & 1) path.push(i); // von oben nach unten ist immer erlaubt
    return { best, path };
  }

  // So spielt, wer immer nur das wertvollste freie Stäbchen nimmt
  function greedy(sticks, moves = MOVES) {
    let gone = 0, sum = 0;
    for (let m = 0; m < moves; m++) {
      let pick = null;
      for (const s of sticks) if (!(gone >> s.id & 1) && !(s.above & ~gone) && (!pick || s.v > pick.v)) pick = s;
      gone |= 1 << pick.id; sum += pick.v;
    }
    return sum;
  }

  function make(seed, n) {
    const r = rng('wackel:' + seed);
    for (;;) {
      const sticks = pile(r, n);
      if (!sticks) continue;
      const vals = [20, 10, 10, 10, 5, 5, 5, 5, 3, 3, 3, 3, 3];
      while (vals.length < n) vals.push(2);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [vals[i], vals[j]] = [vals[j], vals[i]]; }
      sticks.forEach((s, i) => { s.v = vals[i]; });
      const need = closures(sticks);
      const free = sticks.filter(s => !s.above).length;
      const top = sticks.find(s => s.v === 20);
      if (free < 3 || free > 7 || bits(need[top.id]) < 4) continue;
      const { best, path } = solve(sticks);
      if (greedy(sticks) > best * 0.85) continue; // drauflos ziehen darf nie reichen
      return { sticks, best, path, seed, n };
    }
  }

  const dayNo = d => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAY1) / 864e5) + 1);
  const daily = no => make('d' + no, SIZE[(no - 1 + 2) % 7]); // Tag 1 war ein Mittwoch
  const practice = seed => make('p' + seed, 19);
  const blockers = (sticks, id, gone) => sticks.filter(s => sticks[id].above >> s.id & 1 && !(gone >> s.id & 1));

  const api = { W, H, LEN, MOVES, make, daily, practice, dayNo, solve, greedy, closures, blockers, pointDist, cross, bits };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(this);
