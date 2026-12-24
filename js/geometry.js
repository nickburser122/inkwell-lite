const Geo = (() => {
  const style = { weight: 100, slant: 0, track: 0, space: 280 };
  let denseCache = new WeakMap(), pathCache = new WeakMap();
  const reset = () => { denseCache = new WeakMap(); pathCache = new WeakMap(); };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const n1 = v => Math.round(v * 10) / 10;

  function simplify(pts, eps) {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length), stack = [[0, pts.length - 1]];
    keep[0] = keep[pts.length - 1] = 1;
    while (stack.length) {
      const [s, e] = stack.pop(), a = pts[s], b = pts[e];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
      let far = 0, at = 0;
      for (let i = s + 1; i < e; i++) {
        const t = len ? Math.max(0, Math.min(1, ((pts[i][0] - a[0]) * dx + (pts[i][1] - a[1]) * dy) / len)) : 0;
        const d = Math.hypot(pts[i][0] - a[0] - t * dx, pts[i][1] - a[1] - t * dy);
        if (d > far) { far = d; at = i; }
      }
      if (far > eps) { keep[at] = 1; stack.push([s, at], [at, e]); }
    }
    return pts.filter((_, i) => keep[i]);
  }

  function tidy(raw, smooth) {
    let pts = raw.filter((p, i) => !i || dist(p, raw[i - 1]) > .5);
    for (let k = 0; k < smooth; k++)
      pts = pts.map((p, i) => i && i < pts.length - 1 ? p.map((v, j) => (pts[i - 1][j] + 2 * v + pts[i + 1][j]) / 4) : p);
    return simplify(pts, 1.5 + smooth * .3).map(p => [n1(p[0]), n1(p[1]), Math.round(p[2] * 100) / 100]);
  }

  function dense(st) {
    if (denseCache.has(st)) return denseCache.get(st);
    const p = st.p, n = p.length, out = [];
    if (n < 3 || st.sharp) { out.push(...p); if (st.closed) out.push(p[0]); }
    else {
      const at = i => st.closed ? p[(i + n) % n] : p[i];
      const unit = (a, b) => { const d = dist(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
      const tan = (i, dir) => {
        const a = at(i - 1), b = at(i), c = at(i + 1);
        if (!a) return unit(b, c);
        if (!c) return unit(a, b);
        const u = unit(a, b), v = unit(b, c);
        if (u[0] * v[0] + u[1] * v[1] < .2) return dir > 0 ? v : u;
        const m = Math.hypot(u[0] + v[0], u[1] + v[1]) || 1;
        return [(u[0] + v[0]) / m, (u[1] + v[1]) / m];
      };
      out.push(p[0]);
      for (let i = 0; i < (st.closed ? n : n - 1); i++) {
        const a = at(i), b = at(i + 1), L = dist(a, b), s = tan(i, 1), e = tan(i + 1, -1);
        const steps = Math.max(1, Math.min(24, Math.ceil(L / 12)));
        for (let k = 1; k <= steps; k++) {
          const t = k / steps, t2 = t * t, t3 = t2 * t;
          const h0 = 2 * t3 - 3 * t2 + 1, h1 = (t3 - 2 * t2 + t) * L, h2 = 3 * t2 - 2 * t3, h3 = (t3 - t2) * L;
          out.push([h0 * a[0] + h1 * s[0] + h2 * b[0] + h3 * e[0], h0 * a[1] + h1 * s[1] + h2 * b[1] + h3 * e[1], a[2] + (b[2] - a[2]) * t]);
        }
      }
    }
    const k = Math.tan(style.slant * Math.PI / 180);
    const res = out.map(q => [q[0] - q[1] * k, q[1], Math.max(3, st.w * style.weight / 200 * q[2])]);
    denseCache.set(st, res);
    return res;
  }

  const area = q => q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
  function quads(d) {
    const out = [];
    for (let i = 1; i < d.length; i++) {
      const a = d[i - 1], b = d[i], L = dist(a, b);
      if (L < .01) continue;
      const nx = (a[1] - b[1]) / L, ny = (b[0] - a[0]) / L;
      const q = [[a[0] + nx * a[2], a[1] + ny * a[2]], [b[0] + nx * b[2], b[1] + ny * b[2]], [b[0] - nx * b[2], b[1] - ny * b[2]], [a[0] - nx * a[2], a[1] - ny * a[2]]];
      out.push(area(q) < 0 ? q.reverse() : q);
    }
    return out;
  }
  const inside = (st, d) => { const q = d.map(p => [p[0], p[1]]); return area(q) < 0 ? q.reverse() : q; };
  const poly = q => 'M' + q.map(p => n1(p[0]) + ' ' + n1(p[1])).join('L') + 'Z';

  function path(st) {
    if (pathCache.has(st)) return pathCache.get(st);
    const d = dense(st);
    let s = quads(d).map(poly).join('');
    for (const [x, y, r] of d) s += `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 1 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 1 ${n1(-2 * r)} 0Z`;
    if (st.fill && d.length > 2) s += poly(inside(st, d));
    pathCache.set(st, s);
    return s;
  }
  const spine = st => 'M' + dense(st).map(p => n1(p[0]) + ' ' + n1(p[1])).join('L') + 'l.1 0';

  function bounds(strokes) {
    if (!strokes.length) return null;
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (const s of strokes) for (const [x, y, r] of dense(s)) { a = Math.min(a, x - r); b = Math.min(b, y - r); c = Math.max(c, x + r); d = Math.max(d, y + r); }
    return { x: a, y: b, w: c - a, h: d - b };
  }
  function metrics(g) {
    const b = bounds(g.s);
    return b && { x: b.x - g.l, adv: Math.max(20, b.w + g.l + g.r + style.track), b };
  }

  function contours(strokes) {
    const S = 100, polys = [];
    const add = q => polys.push(q.map(p => ({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) })));
    for (const st of strokes) {
      const d = dense(st);
      quads(d).forEach(add);
      for (const [x, y, r] of d) add(Array.from({ length: 32 }, (_, i) => [x + r * Math.cos(i * Math.PI / 16), y + r * Math.sin(i * Math.PI / 16)]));
      if (st.fill && d.length > 2) add(inside(st, d));
    }
    const c = new ClipperLib.Clipper(), out = new ClipperLib.Paths(), N = ClipperLib.PolyFillType.pftNonZero;
    c.AddPaths(polys, ClipperLib.PolyType.ptSubject, true);
    c.Execute(ClipperLib.ClipType.ctUnion, out, N, N);
    return out.filter(q => Math.abs(ClipperLib.Clipper.Area(q)) > 40 * S * S).map(q => {
      const pts = q.map(p => [p.X / S, p.Y / S]).reverse();
      return simplify([...pts, pts[0]], .6).slice(0, -1);
    }).filter(q => q.length > 2);
  }

  function fontPath(g) {
    const out = new opentype.Path(), m = metrics(g);
    if (!m) return out;
    const X = p => Math.round(p[0] - m.x), Y = p => Math.round(-p[1]);
    for (const q of contours(g.s)) {
      const n = q.length;
      const parts = q.map((v, i) => {
        const a = q[(i + n - 1) % n], b = q[(i + 1) % n], la = dist(a, v), lb = dist(v, b);
        const cos = ((v[0] - a[0]) * (b[0] - v[0]) + (v[1] - a[1]) * (b[1] - v[1])) / (la * lb || 1);
        if (cos < .77) return [v];
        const ta = Math.min(la / 2, 14) / la, tb = Math.min(lb / 2, 14) / lb;
        return [[v[0] + (a[0] - v[0]) * ta, v[1] + (a[1] - v[1]) * ta], v, [v[0] + (b[0] - v[0]) * tb, v[1] + (b[1] - v[1]) * tb]];
      });
      const end = parts[n - 1][parts[n - 1].length - 1];
      out.moveTo(X(end), Y(end));
      let last = end;
      for (const c of parts) {
        if (X(c[0]) !== X(last) || Y(c[0]) !== Y(last)) out.lineTo(X(c[0]), Y(c[0]));
        if (c.length > 1) out.quadraticCurveTo(X(c[1]), Y(c[1]), X(c[2]), Y(c[2]));
        last = c[c.length - 1];
      }
      out.close();
    }
    return out;
  }

  function buildFont(family, glyphs, chars) {
    const make = (name, unicode, advanceWidth, path) => new opentype.Glyph({ name, unicode, advanceWidth: Math.round(advanceWidth), path });
    const box = new opentype.Path();
    box.moveTo(60, 0); box.lineTo(440, 0); box.lineTo(440, 700); box.lineTo(60, 700); box.close();
    box.moveTo(110, 50); box.lineTo(110, 650); box.lineTo(390, 650); box.lineTo(390, 50); box.close();
    const list = [make('.notdef', 0, 500, box), make('space', 32, style.space, new opentype.Path()), make('uni00A0', 160, style.space, new opentype.Path())];
    for (const c of [...chars].sort((a, b) => a.codePointAt(0) - b.codePointAt(0))) {
      const g = glyphs[c], u = c.codePointAt(0);
      if (g && g.s.length) list.push(make('uni' + u.toString(16).toUpperCase().padStart(4, '0'), u, metrics(g).adv, fontPath(g)));
    }
    return new opentype.Font({ familyName: family, styleName: 'Regular', unitsPerEm: 1000, ascender: 900, descender: -300, glyphs: list });
  }
  return { style, reset, dist, tidy, dense, path, spine, bounds, metrics, buildFont };
})();
