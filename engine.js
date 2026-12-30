// Rätsel-Logik ohne DOM: Browser (window.Engine) und Node (Tests).
// Nur Ganzzahlen, deshalb bekommen alle am selben Tag dieselben Rätsel.
(function (root) {
  const DAY1 = Date.UTC(2026, 11, 30);
  const NAMES = ['Ada', 'Ben', 'Cem', 'Eli', 'Finn', 'Ida', 'Jonas', 'Lina', 'Mia', 'Noah', 'Olga', 'Tom'];
  // n Kinder, lie Lügner; ass = nötige Annahmen, work = Länge der Gedankenketten darin
  const LEVELS = [
    { n: 4, lie: [2, 2], ass: [1, 2], work: [2, 4], kinds: 3 },
    { n: 6, lie: [2, 3], ass: [2, 4], work: [7, 12], kinds: 4 },
    { n: 8, lie: [3, 4], ass: [3, 7], work: [14, 40], kinds: 6 }
  ];

  function rng(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    const next = () => {
      h = (h + 0x6d2b79f5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return (t ^ (t >>> 14)) >>> 0;
    };
    return n => next() % n;
  }
  const bits = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = r(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // Ist die Aussage s von Kind i wahr? l = Bitmaske der Lügner, t = Dieb
  function truth(s, i, l, t, groups) {
    const a = s.a, b = s.b;
    switch (s.k) {
      case 'me': return t !== i;
      case 'was': return t === a;
      case 'not': return t !== a;
      case 'duo': return t === a || t === b;
      case 'lie': return !!(l >> a & 1);
      case 'hon': return !(l >> a & 1);
      case 'xor': return (l >> a & 1) !== (l >> b & 1);
      case 'both': return !!(l >> a & l >> b & 1);
      case 'any': return !!((l >> a | l >> b) & 1);
      case 'grp': return !!(groups[a] >> t & 1);
      case 'cnt': return bits(l & groups[a]) === b;
    }
  }

  // Alle Welten (Lügner, Dieb), in denen der Dieb lügt
  const cache = {};
  function worlds(n) {
    if (cache[n]) return cache[n];
    const w = [];
    for (let l = 1; l < 1 << n; l++) for (let t = 0; t < n; t++) if (l >> t & 1) w.push({ l, t });
    return cache[n] = w;
  }
  // Regeln: 0..n-1 = Aussage von Kind i, n = Anzahl Lügner, n+1 = der Dieb lügt
  function tables(p) {
    const w = worlds(p.n), out = [];
    for (let i = 0; i < p.n; i++) out.push(w.filter(x => truth(p.says[i], i, x.l, x.t, p.groups) === !(x.l >> i & 1)));
    out.push(w.filter(x => bits(x.l) === p.lie), w);
    return out;
  }
  function solutions(p) {
    return worlds(p.n).filter(x => bits(x.l) === p.lie && p.says.every((s, i) => truth(s, i, x.l, x.t, p.groups) === !(x.l >> i & 1)));
  }

  // Wissensstand: may = könnte lügen, must = lügt sicher, T = Verdächtige
  const start = n => ({ may: (1 << n) - 1, must: 0, T: (1 << n) - 1 });
  function apply(tab, st) {
    let may = 0, must = -1, T = 0;
    for (const x of tab) if (!(x.l & ~st.may) && !(st.must & ~x.l) && st.T >> x.t & 1) { may |= x.l; must &= x.l; T |= 1 << x.t; }
    return T ? { may, must, T } : null;
  }
  const same = (a, b) => a.may === b.may && a.must === b.must && a.T === b.T;
  function propagate(tabs, st) {
    const chain = [];
    for (;;) {
      let moved = false;
      for (let q = 0; q < tabs.length; q++) {
        const c = (q + tabs.length - 1) % tabs.length; // „der Dieb lügt“ zuerst
        const nx = apply(tabs[c], st);
        if (!nx) return { chain, conflict: c };
        if (!same(nx, st)) { chain.push({ c, from: st, to: nx }); st = nx; moved = true; }
      }
      if (!moved) return { chain, st };
    }
  }
  const replay = (tabs, st, rules) => {
    const chain = [];
    for (const c of rules) {
      const nx = apply(tabs[c], st);
      if (!nx) return { chain, conflict: c };
      if (!same(nx, st)) { chain.push({ c, from: st, to: nx }); st = nx; }
    }
    return null;
  };
  // Überflüssige Gedankenschritte aus einem Widerspruch streichen
  function trim(tabs, st, r) {
    let rules = r.chain.map(x => x.c).concat(r.conflict), out = r;
    for (let i = rules.length - 2; i >= 0; i--) {
      const less = rules.slice(0, i).concat(rules.slice(i + 1)), z = replay(tabs, st, less);
      if (z) { rules = z.chain.map(x => x.c).concat(z.conflict); out = z; i = Math.min(i, rules.length - 1); }
    }
    return out;
  }

  // Löst wie ein Mensch: direkt folgern, sonst eine Annahme treffen und zum Widerspruch führen
  function explain(p, st = start(p.n)) {
    const tabs = tables(p), steps = [];
    for (;;) {
      const r = propagate(tabs, st);
      if (!r.st) return null;
      steps.push(...r.chain.map(x => ({ ...x, kind: 'fact' })));
      st = r.st;
      if (st.may === st.must && bits(st.T) === 1) return steps;
      let best = null;
      const probe = (from, info, after) => {
        const z = propagate(tabs, from);
        if (z.st) return;
        const s = trim(tabs, from, z);
        if (!best || s.chain.length < best.chain.length) best = { ...s, ...info, kind: 'try', to: after, from: st };
      };
      for (let i = 0; i < p.n; i++) {
        const b = 1 << i;
        if (st.may & b && !(st.must & b)) {
          probe({ ...st, must: st.must | b }, { who: i, as: 'lie' }, { ...st, may: st.may & ~b, T: st.T & ~b });
          probe({ ...st, may: st.may & ~b, T: st.T & ~b }, { who: i, as: 'hon' }, { ...st, must: st.must | b });
        }
      }
      if (!best) for (let i = 0; i < p.n; i++) if (st.T >> i & 1)
        probe({ ...st, must: st.must | 1 << i, T: 1 << i }, { who: i, as: 'was' }, { ...st, T: st.T & ~(1 << i) });
      if (!best) return null; // bräuchte Annahmen in Annahmen: unfair
      steps.push(best);
      st = best.to;
    }
  }
  function grade(steps) {
    const tries = steps.filter(s => s.kind === 'try');
    return { ass: tries.length, work: tries.reduce((a, s) => a + s.chain.length + 1, 0) };
  }

  const POOL = ['me', 'was', 'not', 'duo', 'lie', 'lie', 'hon', 'hon', 'xor', 'xor', 'both', 'any', 'any', 'grp', 'cnt', 'cnt'];
  function statement(r, i, n, groups) {
    const k = POOL[r(POOL.length)], o = shuffle([...Array(n).keys()].filter(x => x !== i), r);
    if (k === 'me') return { k };
    if (k === 'grp') return { k, a: r(2) };
    if (k === 'cnt') { const a = r(2); return { k, a, b: 1 + r(Math.max(1, bits(groups[a]) - 1)) }; }
    if (['duo', 'xor', 'both', 'any'].includes(k)) return { k, a: Math.min(o[0], o[1]), b: Math.max(o[0], o[1]) };
    return { k, a: o[0] };
  }

  function make(seed, level) {
    const L = LEVELS[level], r = rng(`keks:${seed}:${level}`), n = L.n, inside = (x, [a, b]) => x >= a && x <= b;
    for (let tries = 1; ; tries++) {
      const kids = shuffle([...Array(NAMES.length).keys()], r).slice(0, n).sort((a, b) => a - b);
      const grp = () => shuffle([...Array(n).keys()], r).slice(0, n / 2 - (n > 4 ? r(2) : 0)).reduce((m, i) => m | 1 << i, 0);
      const groups = [grp(), grp()]; // 0 = Brille, 1 = Mütze
      if (groups[0] === groups[1]) continue;
      const lie = L.lie[0] + r(L.lie[1] - L.lie[0] + 1);
      const liars = shuffle([...Array(n).keys()], r).slice(0, lie), l = liars.reduce((m, i) => m | 1 << i, 0), t = liars[0];
      const says = [], used = {};
      for (let i = 0; i < n; i++) {
        let s;
        do s = statement(r, i, n, groups);
        while (truth(s, i, l, t, groups) === !!(l >> i & 1) || (used[s.k] || 0) >= (n > 6 ? 2 : n > 4 ? 2 : 1) || says.some(x => x.k === s.k && x.a === s.a && x.b === s.b));
        used[s.k] = (used[s.k] || 0) + 1; says.push(s);
      }
      if (Object.keys(used).length < L.kinds) continue;
      const p = { seed, level, n, kids, groups, lie, says, l, t };
      if (solutions(p).length !== 1) continue;
      const steps = explain(p);
      // stures Durchgehen „A war's nicht, B war's nicht …“ macht keinen Spaß
      if (!steps || steps.filter(s => s.as === 'was').length > 1) continue;
      const g = grade(steps);
      if (inside(g.ass, L.ass) && inside(g.work, L.work)) return { ...p, grade: g, tries };
    }
  }

  // Nächster Gedankenschritt ab dem, was schon (richtig) markiert ist
  // suspects = Verdächtige, die nach früheren Tipps übrig sind. Der Schritt stützt sich nur auf Bekanntes.
  function hint(p, marks, suspects = -1) {
    const st = start(p.n);
    st.T &= suspects;
    marks.forEach((m, i) => {
      if (m === 1) { st.may &= ~(1 << i); st.T &= ~(1 << i); }
      if (m >= 2) st.must |= 1 << i;
      if (m === 3) st.T = 1 << i;
    });
    return (explain(p, st) || [])[0] || null;
  }
  const answer = p => p.says.map((_, i) => i === p.t ? 3 : p.l >> i & 1 ? 2 : 1);
  const dayNo = d => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAY1) / 864e5) + 1);

  const api = { NAMES, LEVELS, make, solutions, explain, grade, hint, answer, truth, bits, dayNo, tables, apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(this);
