// Kugelgeometrie und Wertung. Browser (window.Geo) und Node.
(function (root) {
  const R = 6371, D = Math.PI / 180;
  const vec = ([lo, la]) => [Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)];
  const dist = (a, b) => { const p = vec(a), q = vec(b), x = p[1] * q[2] - p[2] * q[1], y = p[2] * q[0] - p[0] * q[2], z = p[0] * q[1] - p[1] * q[0];
    return R * Math.atan2(Math.sqrt(x * x + y * y + z * z), p[0] * q[0] + p[1] * q[1] + p[2] * q[2]); };
  // Punkt, den man von a aus mit Kurs brg nach km Kilometern geradeaus erreicht
  function go(a, brg, km) {
    const d = km / R, la = a[1] * D, b = brg * D, s = Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b);
    const lo = a[0] + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * s) / D;
    return [((lo + 540) % 360 + 360) % 360 - 180, Math.asin(Math.max(-1, Math.min(1, s))) / D];
  }
  function bearing(a, b) {
    const dl = (b[0] - a[0]) * D, p = a[1] * D, q = b[1] * D;
    return (Math.atan2(Math.sin(dl) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(dl)) / D + 360) % 360;
  }
  // Punkte 0–1000
  const near = (km, free, scale) => km <= free ? 1000 : Math.round(1000 * Math.exp(-(km - free) / scale));
  function sorted(order, lat) { // richtige Paare; Raten bringt im Schnitt 0
    let ok = 0, n = 0;
    for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) { n++; if (lat[order[i]] > lat[order[j]]) ok++; }
    return Math.max(0, Math.round((2 * ok / n - 1) * 1000));
  }
  const picks = (chosen, right) => { const hit = chosen.filter(c => right.includes(c)).length; return Math.max(0, Math.round((hit - (chosen.length - hit)) / right.length * 1000)); };
  const DAY1 = Date.UTC(2026, 11, 30);
  const dayNo = d => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAY1) / 864e5) + 1);
  const api = { R, dist, go, bearing, near, sorted, picks, dayNo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Geo = api;
})(this);
