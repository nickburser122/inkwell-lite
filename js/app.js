(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'inkwell.studio.v1';
  const BASIC = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?\'"-()&'];
  const EXTENDED = [...BASIC, ...';:/@#%+=*_[]<>$€“”‘’'];
  const SETS = { basic: BASIC, extended: EXTENDED, latin: [...EXTENDED, ...'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝàáâãäåæçèéêëìíîïñòóôõöøùúûüýÿßœŒ¿¡«»–—…'] };
  const FAMILIES = ['nmhur', 'oceadgqbp', 'vwyx', 'iljt1!', 'EFLHTI', 'OCGQD0', 'PRB', 'VWAMN', '.:;,!', '([])', '“”‘’\'"', '-–—_=+', '?¿', '¡!', '<>«»', 'S5$', 'S8'];
  const TOOLS = ['Pen', 'Line', 'Box', 'Oval', 'Triangle', 'Select', 'Points', 'Erase'];
  const DONE = { erase: 'Erased', side: 'Spacing', node: 'Moved point', move: 'Moved', scale: 'Scaled', rotate: 'Rotated' };
  const SPACING = 45;
  const FONTS = { serif: 'Georgia,serif', sans: 'Arial,sans-serif', hand: 'Hand,cursive' };
  const START_STYLE = { ...Geo.style };
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  let doc = { app: 'inkwell', family: 'My Handwriting', set: 'basic', glyphs: {}, style: { ...START_STYLE }, text: 'The quick brown fox jumps over the lazy dog', cur: 'A', trail: [] };
  const ui = { width: 58, smooth: 4, pressure: true, fill: false, guide: 'serif', near: true, size: 64, tab: 'adjust', theme: matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light' };
  let tool = 'Pen', filter = 'all', sel = [], live = null, clip = [], drag = null, space = false, penSeen = false, storageOK = true;
  const cam = { x: 300, y: -270, k: 1 }, history = {}, touches = new Map();

  function valid(d) {
    const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
    if (!d || typeof d.glyphs !== 'object' || !d.glyphs) return null;
    const glyphs = {};
    for (const [c, g] of Object.entries(d.glyphs)) {
      if (!SETS.latin.includes(c) || !Array.isArray(g?.s)) continue;
      const s = g.s.filter(t => Array.isArray(t?.p) && t.p.length && num(t.w, 1, 400) && t.p.every(p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)))
        .map(t => ({ p: t.p, w: t.w, sharp: !!t.sharp, closed: !!t.closed, fill: !!t.fill }));
      glyphs[c] = { s, l: num(g.l, -500, 500) ? g.l : 45, r: num(g.r, -500, 500) ? g.r : 45 };
    }
    const style = { ...START_STYLE };
    for (const k in style) if (num(d.style?.[k], -1000, 1000)) style[k] = d.style[k];
    const set = SETS[d.set] ? d.set : 'basic';
    return { app: 'inkwell', family: String(d.family || 'My Handwriting').slice(0, 40), set, glyphs, style, text: String(d.text ?? '').slice(0, 240), cur: SETS[set].includes(d.cur) ? d.cur : 'A', trail: Array.isArray(d.trail) ? d.trail.filter(c => SETS.latin.includes(c)).slice(0, 6) : [] };
  }
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw) { doc = valid(raw.doc) || doc; for (const k in ui) if (typeof raw.ui?.[k] === typeof ui[k]) ui[k] = raw.ui[k]; }
  } catch { storageOK = false; }
  let timer;
  function store() {
    clearTimeout(timer);
    try { localStorage.setItem(KEY, JSON.stringify({ doc, ui })); storageOK = true; } catch { storageOK = false; }
    $('saved').textContent = storageOK ? 'Saved in this browser' : 'Not saved. Use Save copy.';
  }
  const save = () => { clearTimeout(timer); $('saved').textContent = 'Saving…'; timer = setTimeout(store, 350); };
  addEventListener('pagehide', store);

  const chars = () => SETS[doc.set];
  const glyph = c => doc.glyphs[c] || { s: [], l: 45, r: 45 };
  const drawn = c => !!doc.glyphs[c]?.s.length;
  const strokes = () => live || glyph(doc.cur).s;
  const hist = () => history[doc.cur] ||= { past: [], future: [] };
  function put(g) { doc.glyphs = { ...doc.glyphs, [doc.cur]: g }; }
  function commit(s, extra, label = 'Edited') {
    const h = hist(), last = h.past.at(-1), now = Date.now();
    if (label === 'Nudged' && last?.label === label && now - last.t < 900) last.t = now;
    else h.past.push({ g: glyph(doc.cur), label, t: now });
    if (h.past.length > 100) h.past.shift();
    h.future = [];
    if ($('toast').querySelector('button')) $('toast').classList.remove('on');
    put({ ...glyph(doc.cur), ...extra, s }); live = null; changed();
  }
  function changed() { refreshGlyph(doc.cur); proof(); render(); timeline(); save(); }
  function travel(redo) {
    const h = hist(), from = redo ? h.future : h.past, to = redo ? h.past : h.future;
    if (!from.length) return false;
    const e = from.pop(); to.push({ g: glyph(doc.cur), label: e.label }); put(e.g);
    return true;
  }
  function undo(redo) { if (!drag && travel(redo)) { sel = []; live = null; changed(); } }
  function rewind(i) {
    if (drag) return;
    const n = i - hist().past.length;
    for (let k = Math.abs(n); k > 0; k--) travel(n > 0);
    sel = []; live = null; changed();
  }
  function timeline() {
    const h = hist(), now = glyph(doc.cur), at = h.past.length;
    const steps = [{ label: 'Start', g: h.past[0]?.g || now }, ...h.past.map((e, i) => ({ label: e.label, g: h.past[i + 1]?.g || now })), ...[...h.future].reverse()];
    $('hname').textContent = doc.cur;
    $('hnote').hidden = steps.length > 1;
    $('steps').innerHTML = steps.map((e, i) => `<li><button class="step${i > at ? ' ahead' : ''}" data-step="${i}"${i === at ? ' aria-current="step"' : ''}><span class="mini">${mini(e.g)}</span><span><b>${esc(e.label)}</b><small>${e.g.s.length ? e.g.s.length + (e.g.s.length > 1 ? ' strokes' : ' stroke') : 'Blank'}</small></span></button></li>`).reverse().join('');
    $('steps').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }

  function jump(c) {
    if (drag || !c) return;
    if (!chars().includes(c)) { doc.set = EXTENDED.includes(c) ? 'extended' : 'latin'; $('set').value = doc.set; library(); }
    if (c !== doc.cur) { doc.trail = [doc.cur, ...doc.trail.filter(x => x !== c && x !== doc.cur)].slice(0, 6); doc.cur = c; sel = []; live = null; }
    mark(); render(); save();
  }
  const step = d => { const i = chars().indexOf(doc.cur) + d; if (chars()[i]) jump(chars()[i]); };
  function nextEmpty() {
    const a = chars(), i = a.indexOf(doc.cur), c = [...a.slice(i + 1), ...a.slice(0, i)].find(x => !drawn(x));
    c ? jump(c) : toast('Every glyph in this set is drawn');
  }
  function mini(g) {
    const m = Geo.metrics(g); if (!m) return '';
    const h = Math.max(1180, m.b.w * 1.15), mid = m.b.x + m.b.w / 2;
    return `<svg viewBox="${mid - h / 2} ${-250 - h / 2} ${h} ${h}" aria-hidden="true"><path d="${g.s.map(Geo.path).join('')}"/></svg>`;
  }
  const thumb = c => drawn(c) ? `${mini(glyph(c))}<small>${esc(c)}</small>` : `<span class="blank">${esc(c)}</span>`;
  const tile = c => `<button class="g${drawn(c) ? ' done' : ''}" data-c="${esc(c)}" aria-label="${esc(c)}, ${drawn(c) ? 'drawn' : 'empty'}">${thumb(c)}</button>`;
  function library() {
    $('glyphs').innerHTML = chars().filter(c => filter === 'all' || c === doc.cur || drawn(c) === (filter === 'done')).map(tile).join('');
    count(); mark();
  }
  function count() {
    const n = chars().filter(drawn).length;
    $('count').textContent = `${n} drawn`; $('meter').style.width = n / chars().length * 100 + '%';
  }
  function refreshGlyph(c) {
    for (const b of document.querySelectorAll('.library .g')) if (b.dataset.c === c) { b.innerHTML = thumb(c); b.classList.toggle('done', drawn(c)); b.setAttribute('aria-label', `${c}, ${drawn(c) ? 'drawn' : 'empty'}`); }
    count(); trail();
  }
  function trail() { $('trail').innerHTML = [doc.cur, ...doc.trail].map(tile).join(''); $('trail').firstChild.setAttribute('aria-current', 'true'); }
  function mark() {
    if (![...$('glyphs').children].some(b => b.dataset.c === doc.cur)) { $('glyphs').innerHTML = chars().filter(c => filter === 'all' || c === doc.cur || drawn(c) === (filter === 'done')).map(tile).join(''); }
    for (const b of document.querySelectorAll('.library .g,.l')) {
      const on = b.dataset.c === doc.cur;
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      if (on && b.classList.contains('g')) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    trail(); timeline();
  }
  function related(c) {
    const base = c.normalize('NFD')[0], swap = c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase();
    return [...new Set([base, ...FAMILIES.filter(f => f.includes(c)).join(''), swap])].filter(x => x !== c && drawn(x)).slice(0, 5);
  }

  function proof() {
    $('proof').style.fontSize = ui.size + 'px';
    const gap = Geo.style.space / 1000;
    $('proof').innerHTML = doc.text.split(' ').map(w => `<span class="word" style="margin-right:${gap}em">${[...w].map(c => {
      const g = glyph(c), m = Geo.metrics(g), known = SETS.latin.includes(c);
      const adv = m ? m.adv : 540, x = m ? m.x : 0;
      const body = m ? `<path d="${g.s.map(Geo.path).join('')}"/>` : `<text x="270" y="0" font-size="1000" text-anchor="middle">${esc(c)}</text>`;
      return `<button class="l${m ? '' : ' miss'}" ${known ? '' : 'disabled'} data-c="${esc(c)}" aria-label="Edit ${esc(c)}" style="width:${adv / 1000}em"${c === doc.cur ? ' aria-current="true"' : ''}><svg style="width:${adv / 1000}em" viewBox="${x} -920 ${adv} 1240" aria-hidden="true">${body}</svg></button>`;
    }).join('')}</span>`).join('');
  }

  const pad = $('pad');
  const viewSize = () => { const w = pad.clientWidth || 1, h = pad.clientHeight || 1, u = Math.max(1330 / h, 760 / w) / cam.k; return { w: w * u, h: h * u, u }; };
  function point(e) {
    const r = pad.getBoundingClientRect(), v = viewSize();
    return [cam.x + (e.clientX - r.left - r.width / 2) * v.u, cam.y + (e.clientY - r.top - r.height / 2) * v.u];
  }
  const slantK = () => Math.tan(Geo.style.slant * Math.PI / 180);
  const unslant = p => [p[0] + p[1] * slantK(), p[1]];
  function render() {
    const v = viewSize(), s = strokes(), g = { ...glyph(doc.cur), s }, m = Geo.metrics(g), u = v.u, x0 = cam.x - v.w / 2;
    pad.setAttribute('viewBox', `${x0} ${cam.y - v.h / 2} ${v.w} ${v.h}`);
    pad.dataset.tool = tool; pad.setAttribute('aria-label', 'Draw ' + doc.cur);
    let o = '';
    if (ui.guide !== 'none') o += `<text class="ghost" x="300" y="0" text-anchor="middle" font-size="${ui.guide === 'hand' ? 1150 : 1000}" font-family="${FONTS[ui.guide]}">${esc(doc.cur)}</text>`;
    for (const [n, y] of [['Ascender', -757], ['x-height', -481], ['Baseline', 0], ['Descender', 216]])
      o += `<path class="rule${y ? '' : ' base'}" d="M${x0} ${y}h${v.w}"/><text class="rname" x="${x0 + 52 * u}" y="${y - 5 * u}" font-size="${11 * u}">${n}</text>`;
    if (ui.near && m) {
      const i = chars().indexOf(doc.cur);
      for (const d of [-1, 1]) {
        const n = glyph(chars()[i + d]), k = Geo.metrics(n);
        if (k) o += `<path class="near" transform="translate(${d < 0 ? m.x - k.adv - k.x : m.x + m.adv - k.x} 0)" d="${n.s.map(Geo.path).join('')}"/>`;
      }
    }
    s.forEach((t, i) => { if (!drag?.gone?.has(i)) o += `<path class="ink${sel.includes(i) ? ' sel' : ''}" d="${Geo.path(t)}"/>`; });
    if (tool === 'Select' || tool === 'Erase' || tool === 'Points')
      s.forEach((t, i) => { if (!drag?.gone?.has(i)) o += `<path class="hit" data-i="${i}" pointer-events="${t.fill ? 'all' : 'stroke'}" stroke-width="${t.w + 16 * u}" d="${Geo.spine(t)}"/>`; });
    if (m && !drag?.pts) for (const [side, x] of [['l', m.x], ['r', m.x + m.adv]])
      o += `<g class="sidehandle" data-side="${side}"><path class="side" d="M${x} -800V260"/><path class="sidehit" d="M${x} 225V275"/><circle class="grab" cx="${x}" cy="260" r="${6 * u}"/></g>`;
    if (tool === 'Points') s.forEach((t, i) => t.p.forEach((p, j) => { o += `<circle class="knob" data-n="${i},${j}" cx="${p[0] - p[1] * slantK()}" cy="${p[1]}" r="${5.5 * u}"/>`; }));
    if (tool === 'Select' && sel.length) {
      const b = Geo.bounds(sel.map(i => s[i]).filter(Boolean));
      if (b) {
        o += `<rect class="frame" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/><path class="frame" d="M${b.x + b.w / 2} ${b.y}v${-26 * u}"/><circle class="knob" data-h="rot" cx="${b.x + b.w / 2}" cy="${b.y - 26 * u}" r="${6 * u}"/>`;
        for (const [h, x, y] of [['00', 0, 0], ['10', 1, 0], ['01', 0, 1], ['11', 1, 1]]) o += `<rect class="knob" data-h="${h}" x="${b.x + b.w * x - 5 * u}" y="${b.y + b.h * y - 5 * u}" width="${10 * u}" height="${10 * u}"/>`;
      }
    }
    if (drag?.band) { const [a, b] = drag.band; o += `<rect class="frame band" x="${Math.min(a[0], b[0])}" y="${Math.min(a[1], b[1])}" width="${Math.abs(a[0] - b[0])}" height="${Math.abs(a[1] - b[1])}"/>`; }
    pad.innerHTML = o;
    panels(m);
  }
  function setRange(id, v, text = Math.round(v)) { $(id).value = v; $(id).nextElementSibling.textContent = text; }
  function panels() {
    const g = glyph(doc.cur), h = hist(), empty = !strokes().length && !drag;
    $('undo').disabled = !h.past.length; $('redo').disabled = !h.future.length; $('resetglyph').disabled = !g.s.length && g.l === SPACING && g.r === SPACING;
    $('resetname').textContent = doc.cur;
    $('fit').textContent = Math.round(cam.k * 100) + '%';
    $('gname').textContent = doc.cur; $('paste').disabled = !clip.length;
    $('prev').disabled = chars()[0] === doc.cur; $('next').disabled = chars().at(-1) === doc.cur;
    setRange('lsb', g.l); setRange('rsb', g.r); $('lsb').disabled = $('rsb').disabled = !g.s.length;
    $('selbox').hidden = !sel.length; $('penbox').hidden = !!sel.length;
    if (sel.length) { $('selname').textContent = sel.length === 1 ? '1 stroke selected' : sel.length + ' strokes selected'; setRange('selw', strokes()[sel[0]]?.w || 58); }
    const r = empty ? related(doc.cur) : [], html = r.length ? '<span>Start from</span>' + r.map(tile).join('') : '';
    if ($('starter').dataset.k !== doc.cur + r.join('') || !html) { $('starter').innerHTML = html; $('starter').dataset.k = html ? doc.cur + r.join('') : ''; }
    $('starter').hidden = !html;
  }
  function setTool(t) {
    if (drag) return;
    tool = t; if (t !== 'Select') sel = [];
    for (const b of $('tools').children) b.setAttribute('aria-pressed', b.dataset.t === t);
    render();
  }
  function zoom(f, at) {
    const k = Math.max(.4, Math.min(8, cam.k * f)); f = k / cam.k;
    if (at) { cam.x = at[0] + (cam.x - at[0]) / f; cam.y = at[1] + (cam.y - at[1]) / f; }
    cam.k = k; render();
  }
  const mapSel = fn => glyph(doc.cur).s.map((t, i) => sel.includes(i) ? { ...t, p: t.p.map(p => [...fn(p), p[2]].map(v => Math.round(v * 100) / 100)) } : t);

  function shape(a, b, shift) {
    let [x, y] = b, dx = x - a[0], dy = y - a[1];
    if (shift) {
      if (tool === 'Line' || tool === 'Pen') { const q = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * Math.PI / 12, L = Math.hypot(dx, dy); x = a[0] + L * Math.cos(q); y = a[1] + L * Math.sin(q); }
      else { const L = Math.max(Math.abs(dx), Math.abs(dy)); x = a[0] + L * Math.sign(dx || 1); y = a[1] + L * Math.sign(dy || 1); }
    }
    const w = ui.width, one = q => q.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, 1]);
    if (tool === 'Line' || tool === 'Pen') return { p: one([a, [x, y]]), w, sharp: true };
    const base = { w, closed: true, fill: ui.fill };
    if (tool === 'Box') return { ...base, sharp: true, p: one([a, [x, a[1]], [x, y], [a[0], y]]) };
    if (tool === 'Triangle') return { ...base, sharp: true, p: one([[(a[0] + x) / 2, a[1]], [x, y], [a[0], y]]) };
    const cx = (a[0] + x) / 2, cy = (a[1] + y) / 2;
    return { ...base, sharp: false, p: one(Array.from({ length: 12 }, (_, i) => [cx + (x - a[0]) / 2 * Math.cos(i * Math.PI / 6), cy + (y - a[1]) / 2 * Math.sin(i * Math.PI / 6)])) };
  }
  const sample = e => [...unslant(point(e)), ui.pressure && e.pointerType === 'pen' ? .35 + e.pressure * 1.1 : 1];
  function eraseAt(e) { const i = document.elementFromPoint(e.clientX, e.clientY)?.dataset?.i; if (i !== undefined) { drag.gone.add(+i); render(); } }

  pad.addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen') penSeen = true;
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 2) { live = null; drag = { mode: 'pinch' }; render(); return; }
    }
    if (drag || (e.button !== 0 && e.button !== 1)) return;
    document.activeElement?.blur?.();
    try { pad.setPointerCapture(e.pointerId); } catch {}
    const p = point(e), base = glyph(doc.cur).s, d = e.target.dataset, side = e.target.closest?.('[data-side]')?.dataset.side;
    if (space || e.button === 1 || (penSeen && e.pointerType === 'touch')) drag = { mode: 'pan', at: [e.clientX, e.clientY] };
    else if (side) drag = { mode: 'side', side, p, g: glyph(doc.cur) };
    else if (tool === 'Erase') { drag = { mode: 'erase', gone: new Set() }; eraseAt(e); }
    else if (tool === 'Points') { if (!d.n) return; const [i, j] = d.n.split(',').map(Number); drag = { mode: 'node', i, j, base }; }
    else if (tool === 'Select') {
      if (d.h) { const b = Geo.bounds(sel.map(i => base[i])); drag = { mode: d.h === 'rot' ? 'rotate' : 'scale', h: d.h, b, p }; }
      else if (d.i !== undefined) {
        const i = +d.i;
        if (e.shiftKey) sel = sel.includes(i) ? sel.filter(x => x !== i) : [...sel, i]; else if (!sel.includes(i)) sel = [i];
        drag = { mode: 'move', p };
      } else { drag = { mode: 'band', band: [p, p], keep: e.shiftKey ? sel : [] }; sel = drag.keep; }
    } else drag = { mode: 'draw', pts: [sample(e)] };
    drag.id = e.pointerId;
    if (drag.mode === 'draw') { const q = drag.pts[0]; live = [...base, { p: [q], w: ui.width }]; }
    render(); e.preventDefault();
  });
  pad.addEventListener('pointermove', e => {
    if (drag?.mode === 'pinch' && touches.has(e.pointerId)) {
      const mid = () => { const [a, b] = [...touches.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
      if (touches.size < 2) return;
      const a = mid(); touches.set(e.pointerId, [e.clientX, e.clientY]); const b = mid(), u = viewSize().u;
      cam.x -= (b.x - a.x) * u; cam.y -= (b.y - a.y) * u; zoom(b.d / a.d, point({ clientX: b.x, clientY: b.y })); return;
    }
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (!drag || drag.id !== e.pointerId) return;
    const p = point(e), base = glyph(doc.cur).s, k = slantK();
    const warp = fn => q => { const r = fn([q[0] - q[1] * k, q[1]]); return [r[0] + r[1] * k, r[1]]; };
    if (drag.mode === 'pan') { const u = viewSize().u; cam.x -= (e.clientX - drag.at[0]) * u; cam.y -= (e.clientY - drag.at[1]) * u; drag.at = [e.clientX, e.clientY]; }
    else if (drag.mode === 'draw') {
      const a = drag.pts[0];
      if (tool === 'Pen' && !e.shiftKey) {
        for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const q = sample(c); if (Geo.dist(q, drag.pts.at(-1)) > 2) drag.pts.push(q); }
        live = [...base, { p: Geo.tidy(drag.pts, ui.smooth), w: ui.width }];
      } else { drag.end = shape(a, sample(e), e.shiftKey); live = [...base, drag.end]; }
      if (tool === 'Pen' && !e.shiftKey) drag.end = null;
    } else if (drag.mode === 'erase') { eraseAt(e); return; }
    else if (drag.mode === 'side') {
      const dx = Math.round(p[0] - drag.p[0]), g = drag.g, v = Math.max(-120, Math.min(250, (drag.side === 'l' ? g.l - dx : g.r + dx)));
      drag.next = { ...g, [drag.side]: v };
      put(drag.next);
    } else if (drag.mode === 'node') {
      const q = unslant(p); drag.moved = true;
      live = base.map((t, i) => i === drag.i ? { ...t, p: t.p.map((o, j) => j === drag.j ? [Math.round(q[0]), Math.round(q[1]), o[2]] : o) } : t);
    } else if (drag.mode === 'move') {
      const dx = p[0] - drag.p[0], dy = p[1] - drag.p[1];
      if (drag.moved || Math.hypot(dx, dy) > 3 * viewSize().u) { drag.moved = true; live = mapSel(warp(q => [q[0] + dx, q[1] + dy])); }
    } else if (drag.mode === 'scale') {
      const b = drag.b, hx = +drag.h[0], hy = +drag.h[1], ax = b.x + b.w * (1 - hx), ay = b.y + b.h * (1 - hy);
      let sx = (p[0] - ax) / ((hx ? 1 : -1) * Math.max(b.w, 1)), sy = (p[1] - ay) / ((hy ? 1 : -1) * Math.max(b.h, 1));
      if (e.shiftKey) sx = sy = Math.max(sx, sy);
      sx = Math.max(.05, sx); sy = Math.max(.05, sy);
      live = mapSel(warp(q => [ax + (q[0] - ax) * sx, ay + (q[1] - ay) * sy]));
    } else if (drag.mode === 'rotate') {
      const b = drag.b, cx = b.x + b.w / 2, cy = b.y + b.h / 2; let a = Math.atan2(p[1] - cy, p[0] - cx) + Math.PI / 2;
      if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * Math.PI / 12;
      live = mapSel(warp(q => { const x = q[0] - cx, y = q[1] - cy; return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]; }));
    } else if (drag.mode === 'band') {
      drag.band[1] = p; const [a] = drag.band, x1 = Math.min(a[0], p[0]), x2 = Math.max(a[0], p[0]), y1 = Math.min(a[1], p[1]), y2 = Math.max(a[1], p[1]);
      sel = [...new Set([...drag.keep, ...base.map((t, i) => Geo.dense(t).some(q => q[0] >= x1 && q[0] <= x2 && q[1] >= y1 && q[1] <= y2) ? i : -1).filter(i => i >= 0)])];
    }
    render();
  });
  function end(e, cancel) {
    touches.delete(e.pointerId);
    if (drag?.mode === 'pinch') { if (!touches.size) drag = null; return; }
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag, next = live, base = glyph(doc.cur).s; drag = null; live = null;
    if (d.mode === 'side') {
      put(d.g); if (d.next && !cancel) commit(d.g.s, { l: d.next.l, r: d.next.r }, DONE.side); else render(); return;
    }
    if (cancel) return render();
    if (d.mode === 'erase' && d.gone.size) return commit(base.filter((_, i) => !d.gone.has(i)), null, DONE.erase);
    if (d.mode === 'draw' && (tool === 'Pen' || d.end)) return commit(next, null, tool === 'Pen' ? 'Pen stroke' : tool);
    if (next && next !== base && d.mode !== 'draw') return commit(next, null, DONE[d.mode]);
    render();
  }
  pad.addEventListener('pointerup', e => end(e));
  pad.addEventListener('pointercancel', e => end(e, true));
  pad.addEventListener('dblclick', e => {
    if (tool !== 'Points') return;
    const s = glyph(doc.cur).s, hit = document.elementFromPoint(e.clientX, e.clientY)?.dataset || {};
    if (hit.n) {
      const [i, j] = hit.n.split(',').map(Number);
      commit(s[i].p.length < 3 ? s.filter((_, x) => x !== i) : s.map((t, x) => x === i ? { ...t, p: t.p.filter((_, y) => y !== j) } : t), null, 'Removed point');
    } else if (hit.i !== undefined) {
      const t = s[+hit.i], q = unslant(point(e)); let best = 1e9, at = 1;
      t.p.forEach((a, j) => {
        const b = t.p[j + 1] || (t.closed ? t.p[0] : null); if (!b) return;
        const extra = Geo.dist(a, q) + Geo.dist(q, b) - Geo.dist(a, b); if (extra < best) { best = extra; at = j + 1; }
      });
      commit(s.map((o, x) => x === +hit.i ? { ...o, p: [...o.p.slice(0, at), [Math.round(q[0]), Math.round(q[1]), 1], ...o.p.slice(at)] } : o), null, 'Added point');
    }
  });
  pad.addEventListener('wheel', e => {
    e.preventDefault(); if (drag) return;
    if (e.ctrlKey || e.metaKey) return zoom(Math.exp(-e.deltaY * .006), point(e));
    const u = viewSize().u; cam.x += (e.shiftKey ? e.deltaY : e.deltaX) * u; cam.y += (e.shiftKey ? 0 : e.deltaY) * u; render();
  }, { passive: false });

  function act(name) {
    if (drag) return;
    const s = glyph(doc.cur).s, picked = sel.map(i => s[i]).filter(Boolean);
    if (name === 'copy' || name === 'copyall') { clip = name === 'copy' && picked.length ? picked : [...s]; if (clip.length) toast(`Copied. Open any glyph and paste.`); render(); }
    if (name === 'paste' && clip.length) { tool = 'Select'; sel = clip.map((_, i) => s.length + i); commit([...s, ...clip.map(t => ({ ...t }))], null, 'Pasted'); setTool('Select'); }
    if (name === 'dup' && picked.length) { sel = picked.map((_, i) => s.length + i); commit([...s, ...picked.map(t => ({ ...t, p: t.p.map(p => [p[0] + 40, p[1] + 40, p[2]]) }))], null, 'Duplicated'); }
    if (name === 'del' && picked.length) { const gone = sel; sel = []; commit(s.filter((_, i) => !gone.includes(i)), null, 'Deleted'); }
    if (name === 'none') { sel = []; render(); }
    if ((name === 'flipx' || name === 'flipy') && picked.length) {
      const all = picked.flatMap(t => t.p), a = name === 'flipx' ? 0 : 1, v = all.map(p => p[a]), sum = Math.min(...v) + Math.max(...v);
      commit(mapSel(p => a ? [p[0], sum - p[1]] : [sum - p[0], p[1]]), null, 'Flipped');
    }
  }
  let toastTimer;
  function toast(t, undoFn) {
    const el = $('toast'), hide = () => el.classList.remove('on');
    el.textContent = t;
    if (undoFn) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { hide(); undoFn(); }; el.append(b); }
    el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(hide, undoFn ? 12000 : 2600);
  }
  function menu(on) { $('resetmenu').hidden = !on; $('reset').setAttribute('aria-expanded', on); }
  function panel(tab) {
    ui.tab = tab;
    $('paneadjust').hidden = tab !== 'adjust'; $('panehistory').hidden = tab !== 'history';
    for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.p === tab);
    $('history').setAttribute('aria-pressed', tab === 'history');
    if (tab === 'history') timeline();
  }
  function sheet(on) { $('inspect').classList.toggle('on', on); $('adjust').setAttribute('aria-expanded', on); }
  function resetGlyph() {
    if (drag || $('resetglyph').disabled) return;
    sel = []; commit([], { l: SPACING, r: SPACING }, 'Reset letter'); toast(`${doc.cur} is blank again. Undo brings it back.`);
  }
  function resetCanvas() {
    if (drag) return;
    Object.assign(cam, { x: 300, y: -270, k: 1 }); Object.assign(ui, { guide: 'serif', near: true });
    $('guide').value = ui.guide; $('near').setAttribute('aria-pressed', 'true');
    setTool('Pen'); save(); toast('Canvas reset. Your strokes are untouched.');
  }
  function resetFont() {
    const glyphs = doc.glyphs, style = doc.style, past = {};
    for (const c in history) past[c] = { past: [...history[c].past], future: [...history[c].future] };
    for (const c of Object.keys(glyphs)) { const h = history[c] ||= { past: [], future: [] }; h.past.push({ g: glyphs[c], label: 'Reset font' }); h.future = []; }
    doc.glyphs = {}; doc.style = { ...START_STYLE }; sel = []; live = null; restyle(); save();
    toast('Every letter is blank.', () => {
      doc.glyphs = glyphs; doc.style = style; sel = []; live = null;
      for (const c in history) delete history[c];
      Object.assign(history, past); restyle(); save();
    });
  }
  function download(data, name, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const fileName = () => doc.family.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'Inkwell';

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.do) act(b.dataset.do);
    else if (b.dataset.t) setTool(b.dataset.t);
    else if (b.dataset.p) { panel(b.dataset.p); save(); }
    else if (b.dataset.step) rewind(+b.dataset.step);
    else if (b.dataset.f) { filter = b.dataset.f; for (const x of $('filter').children) x.setAttribute('aria-pressed', x === b); library(); }
    else if (b.dataset.c) {
      if (b.parentNode === $('starter')) { const g = glyph(b.dataset.c); commit(g.s.map(t => ({ ...t })), { l: g.l, r: g.r }, `Started from ${b.dataset.c}`); toast(`Started from ${b.dataset.c}. The original is untouched.`); }
      else jump(b.dataset.c);
    }
  });
  $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
  $('undo').onclick = () => undo(); $('redo').onclick = () => undo(true);
  $('reset').onclick = () => menu($('resetmenu').hidden);
  $('resetglyph').onclick = () => { menu(false); resetGlyph(); };
  $('resetcanvas').onclick = () => { menu(false); resetCanvas(); };
  $('resetfont').onclick = () => { menu(false); $('wipe').showModal(); };
  $('wipesave').onclick = () => $('backup').click();
  $('wipego').onclick = resetFont;
  $('history').onclick = () => { const small = matchMedia('(max-width:800px)').matches; panel(!small && ui.tab === 'history' ? 'adjust' : 'history'); sheet(true); save(); };
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#resetmenu,#reset')) menu(false); });
  $('fit').onclick = () => { Object.assign(cam, { x: 300, y: -270, k: 1 }); render(); };
  $('adjust').onclick = () => { panel('adjust'); sheet(true); };
  $('sheetclose').onclick = () => sheet(false);
  $('help').onclick = () => $('keys').showModal();
  $('theme').onclick = () => { ui.theme = ui.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = ui.theme; save(); };
  $('near').onclick = () => { ui.near = !ui.near; $('near').setAttribute('aria-pressed', ui.near); render(); save(); };
  $('guide').onchange = e => { ui.guide = e.target.value; render(); save(); };
  $('set').onchange = e => { doc.set = e.target.value; if (!chars().includes(doc.cur)) { doc.cur = 'A'; sel = []; } library(); render(); proof(); save(); };
  $('family').oninput = e => { doc.family = e.target.value; save(); };
  $('text').oninput = e => { doc.text = e.target.value; proof(); save(); };
  $('size').oninput = e => { ui.size = +e.target.value; $('proof').style.fontSize = ui.size + 'px'; save(); };
  for (const id of ['width', 'smooth']) $(id).oninput = e => { ui[id] = +e.target.value; setRange(id, ui[id]); save(); };
  for (const id of ['pressure', 'fill']) $(id).onchange = e => { ui[id] = e.target.checked; save(); };
  for (const [id, k] of [['lsb', 'l'], ['rsb', 'r']]) {
    let before = null;
    $(id).oninput = e => { before ||= glyph(doc.cur); put({ ...glyph(doc.cur), [k]: +e.target.value }); render(); proof(); };
    $(id).onchange = () => { if (!before) return; const now = glyph(doc.cur); put(before); before = null; commit(now.s, { [k]: now[k] }, DONE.side); };
  }
  $('selw').oninput = e => { live = glyph(doc.cur).s.map((t, i) => sel.includes(i) ? { ...t, w: +e.target.value } : t); render(); };
  $('selw').onchange = () => { if (live) commit(live, null, 'Stroke width'); };
  let styleFrame;
  function restyle() { Object.assign(Geo.style, doc.style); Geo.reset(); for (const k in doc.style) setRange(k, doc.style[k]); library(); proof(); render(); }
  for (const k in START_STYLE) $(k).oninput = e => { doc.style = { ...doc.style, [k]: +e.target.value }; cancelAnimationFrame(styleFrame); styleFrame = requestAnimationFrame(restyle); save(); };
  $('resetstyle').onclick = () => { doc.style = { ...START_STYLE }; restyle(); save(); };

  $('backup').onclick = () => { download(JSON.stringify(doc), fileName() + '.inkwell', 'application/json'); toast('Editable copy downloaded'); };
  $('open').onclick = () => $('file').click();
  $('file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let d = null; try { d = valid(JSON.parse(await f.text())); } catch {}
    if (!d) return toast('That file is not an Inkwell copy.');
    if (Object.keys(doc.glyphs).some(drawn) && !confirm('Replace the font you have open? Save a copy first if you want to keep it.')) return;
    doc = d; for (const k in history) delete history[k]; sel = []; live = null; boot(); save();
  };
  $('export').onclick = () => {
    const ready = SETS.latin.filter(drawn);
    if (!ready.length) return toast('Draw at least one glyph first.');
    $('export').disabled = true; $('export').lastElementChild.textContent = 'Building…';
    setTimeout(() => {
      try { download(Geo.buildFont(doc.family.trim() || 'My Handwriting', doc.glyphs, ready).toArrayBuffer(), fileName() + '.otf', 'font/otf'); toast(`Font exported with ${ready.length} glyph${ready.length > 1 ? 's' : ''}`); }
      catch (err) { console.error(err); toast('The font could not be built. Your drawings are safe.'); }
      $('export').disabled = false; $('export').lastElementChild.textContent = 'Export font';
    }, 30);
  };

  addEventListener('keydown', e => {
    const t = e.target, k = e.key;
    if (document.querySelector('dialog[open]') || t.matches?.('select,input:not([type=range]):not([type=checkbox])')) return;
    const mod = e.ctrlKey || e.metaKey, low = k.toLowerCase();
    const go = fn => { e.preventDefault(); fn(); };
    if (mod) {
      if (low === 'z') go(() => undo(e.shiftKey)); else if (low === 'y') go(() => undo(true));
      else if (low === 'c' && !String(getSelection())) go(() => act(sel.length ? 'copy' : 'copyall')); else if (low === 'v') go(() => act('paste'));
      else if (low === 'd') go(() => act('dup')); else if (low === 'a') go(() => { setTool('Select'); sel = glyph(doc.cur).s.map((_, i) => i); render(); });
      return;
    }
    if (e.altKey && /^Digit[1-8]$/.test(e.code)) return go(() => setTool(TOOLS[e.code.slice(5) - 1]));
    const focused = t.matches?.('button:focus-visible,input');
    if (k === ' ') { if (!focused) go(() => { space = true; pad.classList.add('pan'); }); return; }
    if (k === 'Enter') { if (!focused) go(nextEmpty); return; }
    if (k === 'Escape') { menu(false); sheet(false); return act('none'); }
    if (k === 'Delete' || k === 'Backspace') return go(() => e.shiftKey ? resetGlyph() : act('del'));
    if (k === '`') return go(() => jump(doc.trail[0]));
    if (k.startsWith('Arrow') && !t.matches?.('input')) {
      const n = e.shiftKey ? 20 : 4, d = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[k];
      if (sel.length) return go(() => { if (!drag) commit(mapSel(p => [p[0] + d[0], p[1] + d[1]]), null, 'Nudged'); });
      if (d[0]) return go(() => step(Math.sign(d[0])));
    }
    if ([...k].length === 1 && SETS.latin.includes(k)) go(() => jump(k));
  });
  addEventListener('keyup', e => { if (e.key === ' ') { space = false; pad.classList.remove('pan'); } });
  addEventListener('blur', () => { space = false; pad.classList.remove('pan'); });

  function boot() {
    document.documentElement.dataset.theme = ui.theme;
    $('family').value = doc.family; $('text').value = doc.text; $('set').value = doc.set; $('guide').value = ui.guide; $('size').value = ui.size;
    $('near').setAttribute('aria-pressed', ui.near); $('pressure').checked = ui.pressure; $('fill').checked = ui.fill;
    setRange('width', ui.width); setRange('smooth', ui.smooth);
    restyle(); panel(ui.tab === 'history' ? 'history' : 'adjust');
  }
  $('tools').innerHTML = TOOLS.map((n, i) => `<button data-t="${n}" aria-pressed="${n === tool}" aria-label="${n}" title="${n} (Alt ${i + 1})">${Icon(n)}</button>`).join('');
  boot();
  $('saved').textContent = storageOK ? 'Saved in this browser' : 'Not saved. Use Save copy.';
  new ResizeObserver(render).observe(pad);
})();
