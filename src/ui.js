(() => {
'use strict';
const $ = s => document.querySelector(s), KEY = 'no-two-alike-1', TAU = Math.PI * 2;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const UNIT = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc'];
const num = x => { if (!isFinite(x)) return 'max'; if (x < 10) return x < .05 ? '0' : (+x.toFixed(1)).toString(); if (x < 1e4) return Math.floor(x).toLocaleString('en'); const k = Math.min(UNIT.length - 1, Math.floor(Math.log10(x) / 3)); const v = x / 1000 ** k; return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v)) + UNIT[k]; };
const mult = x => '×' + (x >= 1000 ? num(x) : x >= 10 ? Math.round(x) : +x.toFixed(2));
let S = E.fresh(), opt = { sfx: true, mus: true };

/* ---------- saving ---------- */
function check(o) { if (!o || o.v !== 1 || !Array.isArray(o.book) || !Array.isArray(o.sky) || !(o.town >= 0 && o.town < E.TOWNS.length)) throw new Error('bad save'); const f = E.fresh(); for (const k in f) if (!(k in o)) o[k] = f[k]; o.stats = { ...f.stats, ...o.stats }; return o; }
function save() { S.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); localStorage.setItem(KEY + '-opt', JSON.stringify(opt)); return true; } catch (e) { return false; } }
function load() { try { Object.assign(opt, JSON.parse(localStorage.getItem(KEY + '-opt') || '{}')); const t = localStorage.getItem(KEY); if (t) { S = check(JSON.parse(t)); return true; } } catch (e) { S = E.fresh(); } return false; }
const code = () => 'FLAKE1.' + btoa(JSON.stringify(S));

/* ---------- drawing paper ---------- */
let newsTile, foilTile;
function sheetFill(x, paper, R) {
  if (paper === 'foil') { const g = x.createLinearGradient(-R * .5, -R, R * .5, 0); ['#fff3c4', '#eebd5a', '#fff0b8', '#d99a3c', '#ffe59a'].forEach((c, i) => g.addColorStop(i / 4, c)); return g; }
  if (paper === 'tissue') return '#ffd9e4';
  if (paper === 'news') { if (!newsTile) { newsTile = el('canvas'); newsTile.width = 66; newsTile.height = 48; const q = newsTile.getContext('2d'); q.fillStyle = '#ece7da'; q.fillRect(0, 0, 66, 48); q.fillStyle = '#8b8a92'; for (let i = 0; i < 8; i++) q.fillRect(4, 4 + i * 6, i % 4 === 3 ? 30 : 54, i ? 1.6 : 3.4); } return x.createPattern(newsTile, 'repeat'); }
  return '#fff';
}
/* one sector, tip at (cx, cy), pointing up; polygons give clean edges, the cell mask drops whatever fell off */
function sector(n, cuts, m, R, paper, tone) {
  const s = E.shape(n), half = s.half, w = Math.ceil(2 * Math.sin(half) * R) + 8, h = Math.ceil(R) + 8, c = el('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), e = .7 / R;
  x.translate(w / 2, h - 4); x.beginPath(); x.moveTo(0, 1); x.arc(0, 0, R, -Math.PI / 2 - half - e, -Math.PI / 2 + half + e); x.closePath(); x.fillStyle = sheetFill(x, paper, R); x.fill();
  if (tone) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(66,78,160,${tone})`; x.fillRect(-w, -h, 2 * w, 2 * h); }
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
  for (const p of cuts) { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i] * R, -p[i + 1] * R); x.closePath(); x.fill(); }
  if (m && cuts.length) { const k = mask(s, m); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingEnabled = true; const u = R / E.G; x.drawImage(k, -(s.hw + .5) * u, -s.h * u, s.w * u, s.h * u); }
  c.ox = w / 2; c.oy = h - 4; return c;
}
function mask(s, m) {
  const { w, h, type } = s, k = el('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'), d = x.createImageData(w, h), on = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (m[j * w + i]) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const jj = j + b, ii = i + a; if (jj >= 0 && jj < h && ii >= 0 && ii < w && a * a + b * b < 6) on[jj * w + ii] = 1; }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on[j * w + i]) d.data[((h - 1 - j) * w + i) * 4 + 3] = 255;
  x.putImageData(d, 0, 0); return k;
}
function whole(n, cuts, m, size, paper) {
  const R = size / 2 - 1, a = sector(n, cuts, m, R, paper), b = sector(n, cuts, m, R, paper, .09), c = el('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  for (let k = 0; k < 2 * n; k++) { x.setTransform(1, 0, 0, 1, size / 2, size / 2); x.rotate(k * Math.PI / n); if (k % 2) x.scale(-1, 1); const q = k % 2 ? b : a; x.drawImage(q, -q.ox, -q.oy); }
  return c;
}
const thumbs = new Map();
function thumb(f, size = 72) { const k = f.id + ':' + size; let t = thumbs.get(k); if (!t) { t = whole(f.n, f.cuts.map(E.unpack), E.recut(f), size, f.pp); thumbs.set(k, t); if (thumbs.size > 900) thumbs.delete(thumbs.keys().next().value); } return t; }
function flakeEl(f, cls = '') { const b = el('button', 'fl ' + cls), c = el('canvas'); c.width = c.height = 72; b.append(c); b.title = `No. ${f.id}, ${E.KIND[f.kind].name}`; b.setAttribute('aria-label', b.title); b.onclick = () => showFlake(f.id); b.paint = () => c.getContext('2d').drawImage(thumb(f), 0, 0); return b; }

/* ---------- the bench ---------- */
const cv = $('#cut'), cx = cv.getContext('2d'); let bw = 0, bh = 0, dpr = 1, geo = {};
let cur, mode = 'fold', clock = 0, stroke = null, tool = 'cut', bmp, falls = [], hover = null, shake = 0, blade = 0, result = null, lines = [], scoreT = 0, demo = 0, busy = false;
function measure() {
  dpr = Math.min(2, devicePixelRatio || 1); const r = $('#bench').getBoundingClientRect(); bw = r.width; bh = r.height; cv.width = bw * dpr; cv.height = bh * dpr; place(); if (cur) redraw();
}
function place() {
  const s = E.shape(S.n), top = innerWidth <= 860 ? 34 : 52, av = Math.max(120, (bh || 600) - $('#controls').offsetHeight - top - 16), R = Math.min(av, (Math.max(bw, 200) - 28) / (2 * Math.sin(s.half)), 620);
  geo = { R, x: bw / 2, y: top + (av + R) / 2, av, top, half: s.half };
}
function fresh(anim = true) { cur = { n: S.n, pp: S.paper, cuts: [], m: E.sheet(S.n), used: 0, hist: [], tr: E.tearAt(S, S.paper) }; result = null; lines = []; $('#score').innerHTML = ''; place(); redraw(); mode = anim ? 'fold' : 'cut'; clock = 0; if (anim) Snd.fold(); controls(); hint(); }
function redraw() { bmp = sector(cur.n, cur.cuts, cur.m, geo.R * dpr, cur.pp); const l = $('#light'), show = E.perk(S, 'light') && mode !== 'unfold' && mode !== 'show'; l.hidden = !show; if (show) { l.width = l.height = 240; l.getContext('2d').drawImage(whole(cur.n, cur.cuts, cur.m, 240, cur.pp), 0, 0); } }
const left = () => E.maxSnips(S) - cur.used;
const toPaper = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - geo.x) / geo.R, (geo.y - (e.clientY - r.top)) / geo.R]; };
cv.addEventListener('pointerdown', e => {
  Snd.wake(); if (e.button) return; demo = -1;
  if (mode === 'show') { if (scoreT < 1e3) finishScore(); else next(); return; } if (mode !== 'cut') return;
  const p = toPaper(e); hover = p; if (tool === 'punch') { doPunch(p); return; }
  if (left() < 1) { toast(left() > 0 ? 'Half a snip left: enough for one punch.' : 'No snips left. Unfold it.'); Snd.no(); return; }
  stroke = { p: [p], len: 0, id: e.pointerId }; try { cv.setPointerCapture(e.pointerId); } catch (_) {}
});
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' || stroke) hover = toPaper(e); if (!stroke || e.pointerId !== stroke.id) return;
  for (const q of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { const p = toPaper(q), a = stroke.p[stroke.p.length - 1], d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > .008 && stroke.len < 6) { stroke.p.push(p); stroke.len += d; blade += d; if (blade > .11) { blade = 0; Snd.blade(); } } }
});
const end = e => { if (!stroke || (e && e.pointerId !== stroke.id)) return; const s = stroke; stroke = null; if (e && e.type === 'pointercancel') return; if (e && e.pointerType !== 'mouse') hover = null; doCut(s.p); };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', () => { if (!stroke) hover = null; });
function thin(p, tol) { // Douglas-Peucker
  if (p.length < 3) return p; const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let mx = 0, mi = 0; const [x1, y1] = p[a], [x2, y2] = p[b], L = Math.hypot(x2 - x1, y2 - y1); for (let i = a + 1; i < b; i++) { const d = L < 1e-6 ? Math.hypot(p[i][0] - x1, p[i][1] - y1) : Math.abs((x2 - x1) * (y1 - p[i][1]) - (x1 - p[i][0]) * (y2 - y1)) / L; if (d > mx) { mx = d; mi = i; } } if (mx > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
  return p.filter((_, i) => keep[i]);
}
function pinked(p) { // zigzag along the drawn line
  const o = []; let acc = 0, side = 1; const st = .034, am = .016;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue; let t = acc; for (; t < L; t += st) { const u = t / L; o.push([a[0] + (b[0] - a[0]) * u - (b[1] - a[1]) / L * am * side, a[1] + (b[1] - a[1]) * u + (b[0] - a[0]) / L * am * side]); side = -side; } acc = t - L; } return o;
}
function doCut(p) {
  let xs = p.map(q => q[0]), ys = p.map(q => q[1]); if (p.length < 3 || Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys) < .035) return;
  let q = thin(p, .0045); if (q.length < 3) return; if (tool === 'pink') q = pinked(q); apply(q.flat(), 0);
}
function doPunch(p) { if (left() < .5) { toast('No snips left. Unfold it.'); Snd.no(); return; } const o = []; for (let i = 0; i < 16; i++) o.push(p[0] + .036 * Math.cos(i / 16 * TAU), p[1] + .036 * Math.sin(i / 16 * TAU)); apply(o, .5); }
function apply(poly, price) {
  const packed = E.pack(poly), pl = E.unpack(packed), c = price || E.pieces(cur.n, pl);
  const r = E.snip(cur.n, cur.m, pl, cur.tr);
  if (!r) { shake = 1; Snd.no(); toast('That would leave nothing holding it together.'); return; } if (!r.removed) return;
  if (c > left() + 1e-9) { shake = 1; Snd.no(); toast(`That frees ${c} pieces, so it needs ${c} snips.`); return; }
  cur.hist.push({ m: cur.m, used: cur.used }); const before = bmp; cur.cuts.push(pl); (cur.packed ||= []).push(packed); cur.m = r.m; cur.used += c; redraw();
  const d = el('canvas'); d.width = before.width; d.height = before.height; const x = d.getContext('2d'); x.drawImage(before, 0, 0); x.globalCompositeOperation = 'destination-out'; x.drawImage(bmp, 0, 0); falls.push({ c: d, ox: before.ox, oy: before.oy, t: 0, r: (Math.random() - .5) * 1.6, vx: (Math.random() - .5) * 60 });
  price ? Snd.punch() : Snd.snip(); Snd.fallen(); if (r.lost > 350) { Snd.rip(); toast('A thin neck tore, and that part fell off.'); } controls(); hint();
}
function undo() { if (mode !== 'cut' || !cur.hist.length) return; const h = cur.hist.pop(); cur.cuts.pop(); cur.packed.pop(); cur.m = h.m; cur.used = h.used; redraw(); controls(); hint(); }
function unfold() {
  if (mode === 'show') { if (scoreT < 1e3) finishScore(); else next(); return; } if (mode !== 'cut' || !cur.cuts.length) return;
  mode = 'unfold'; clock = 0; stroke = null; $('#light').hidden = true; Snd.unfold(cur.n * 2);
  const f = E.judge(S, cur.n, cur.m, Math.ceil(cur.used), cur.pp); f.cuts = cur.packed; f.tr = +cur.tr.toFixed(2);
  const p = E.parts(S, f), twin = f.twin && f.sim > .55 ? f.twin : 0, wasSky = S.sky.slice(), ev = E.hang(S, f); if (ev.first) p.all *= 1.1;
  const Rf = Math.max(70, Math.min((bh - 335 - geo.top * .4) / 2, bw * .4, 210)) * dpr; result = { f, ev, big: [sector(f.n, cur.cuts, cur.m, Rf, f.pp), sector(f.n, cur.cuts, cur.m, Rf, f.pp, .09)], Rf: Rf / dpr };
  const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, L = lines = [];
  if (f.W) L.push([pl(f.W, 'window'), '+' + num(p.wi)]); if (f.P) L.push([pl(f.P, 'point'), '+' + num(p.pt)]); L.push([`Edge ${f.L.toFixed(1)}`, '+' + num(p.ed)]);
  L.push([E.KIND[f.kind].name + (ev.first ? ', your first' : ''), mult(p.kind), 'x']);
  const nv = p.nov; L.push([f.sim < .56 ? 'Unlike any other' : nv >= .95 ? 'Its own shape' : nv >= .45 ? `A little like No. ${twin}` : `Too much like No. ${twin}`, mult(nv), nv < .95 ? 'bad' : 'x']);
  if (S.town === 2) L.push([`${Math.round(f.A * 100)}% air`, mult(p.air), p.air < 1 ? 'bad' : 'x']); if (p.paper > 1) L.push(['Tissue', mult(p.paper), 'x']);
  if (p.all * 20 > 1.02) L.push(['Stack, towns and patterns', mult(p.all * 20), 'x']);
  controls(); hint(); save();
}
function pushLine(i) { const [a, b, c] = lines[i]; $('#score').append(el('div', '', `<span>${a}</span><b class="${c || ''}">${b}</b>`)); Snd.tick(i); }
function finishScore() { const n = $('#score').children.length; for (let i = n; i < lines.length; i++) pushLine(i); if (scoreT < 1e3) total(); }
function total() {
  scoreT = 1e3; const { f, ev } = result; $('#score').append(el('div', 'sum', `<span>${num(ev.v * E.meltX(S, f))} snow/s <small>${ev.up ? '' : 'not enough to stay up'}</small></span><span>+${num(ev.burst)}</span>`)); Snd.land(ev.first ? 2 : 1); Snd.disc(f.mus, .11, .115, .35);
  if (ev.first && f.id > 1) toast(`New pattern: ${E.KIND[f.kind].name}. All snow +10%.`); for (const g of ev.granted) { toast(`${E.WHO[g.w.who]} has their flake. +${g.w.r} ribbon${g.w.r > 1 ? 's' : ''}`); Snd.gift(); } if (ev.granted.length || ev.first) dot(ev.granted.length ? 'box' : 'patterns');
  refreshSky(f.id); lists(true); controls(); hint();
}
function next() { mode = 'leave'; clock = 0; $('#score').innerHTML = ''; hint(); }
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
function fan(sec, n, t, x, y, k, rot) { // t: 0 folded, 1 open
  for (let i = 2 * n - 1; i >= 0; i--) { const q = sec[i % 2]; cx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr); cx.rotate(rot + i * Math.PI / n * t); cx.scale(i % 2 ? -k : k, k); cx.drawImage(q, -q.ox / q.s, -q.oy / q.s, q.width / q.s, q.height / q.s); } cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
let blank = null;
function scissors(p, open, dir) { const x = geo.x + p[0] * geo.R, y = geo.y - p[1] * geo.R; cx.save(); cx.translate(x, y); cx.rotate(dir); cx.lineCap = 'round';
  for (const s of [1, -1]) { cx.save(); cx.translate(-17, 0); cx.rotate(s * open); cx.fillStyle = '#dfe4f7'; cx.strokeStyle = '#4a5190'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(-3, -2.4 * s); cx.lineTo(19, 0); cx.lineTo(-3, 2.4 * s); cx.closePath(); cx.fill(); cx.stroke(); cx.strokeStyle = '#e5483a'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(-3, 0); cx.lineTo(-9, s * -3); cx.stroke(); cx.beginPath(); cx.ellipse(-17, s * -6.5, 8, 5.4, s * .35, 0, TAU); cx.stroke(); cx.restore(); } cx.restore(); }
let dir = -1.2, lastTip = null, openA = .3;
function bench(dt, t) {
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, bw, bh); clock += dt; const { R, x, y } = geo; cv.classList.toggle('idle', mode !== 'cut');
  if (mode === 'fold') {
    const d = .5, u = Math.min(1, clock / d), v = 1 - ease(u), rr = Math.min(R, 200); if (!blank || blank.n !== cur.n || blank.pp !== cur.pp || blank.R !== R) { blank = [sector(cur.n, [], cur.m, R * dpr, cur.pp), sector(cur.n, [], cur.m, R * dpr, cur.pp, .09)]; blank.forEach(q => q.s = dpr); Object.assign(blank, { n: cur.n, pp: cur.pp, R }); }
    const k = (rr / R) * v + 1 - v, cyy = (geo.top + geo.av * .5) * v + y * (1 - v); cx.globalAlpha = Math.min(1, clock * 6); fan(blank, cur.n, v, x, cyy, k, 0); cx.globalAlpha = 1; if (u >= 1) { mode = 'cut'; clock = 0; controls(); } return;
  }
  if (mode === 'cut') {
    shake *= Math.exp(-dt * 9); const sx = Math.sin(t * 60) * shake * 9; cx.save(); cx.translate(sx, 0);
    const lay = Math.min(6, cur.n), dw = bmp.width / dpr, dh = bmp.height / dpr; // the thickness of the folded stack
    cx.save(); cx.shadowColor = 'rgba(10,12,44,.55)'; cx.shadowBlur = 26 * dpr; cx.shadowOffsetY = 12 * dpr; cx.drawImage(bmp, x - bmp.ox / dpr, y - bmp.oy / dpr + lay * .9, dw, dh); cx.restore();
    if (!under || under.of !== bmp) { under = el('canvas'); under.width = bmp.width; under.height = bmp.height; const q = under.getContext('2d'); q.drawImage(bmp, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = '#a3add8'; q.fillRect(0, 0, bmp.width, bmp.height); under.of = bmp; }
    for (let i = lay; i > 0; i--) { cx.globalAlpha = i % 2 ? 1 : .75; cx.drawImage(under, x - bmp.ox / dpr + (i % 2 ? .5 : -.5), y - bmp.oy / dpr + i * .9, dw, dh); } cx.globalAlpha = 1; cx.drawImage(bmp, x - bmp.ox / dpr, y - bmp.oy / dpr, dw, dh);
    cx.strokeStyle = 'rgba(80,92,170,.35)'; cx.lineWidth = 1.2; cx.setLineDash([2, 5]); for (const s of [-1, 1]) { cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + s * Math.sin(geo.half) * (R + 12), y - Math.cos(geo.half) * (R + 12)); cx.stroke(); } cx.setLineDash([]);
    let tip = hover;
    if (stroke) { cx.beginPath(); stroke.p.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](x + p[0] * R, y - p[1] * R)); cx.fillStyle = 'rgba(229,72,58,.2)'; cx.fill(); cx.strokeStyle = '#e5483a'; cx.lineWidth = 2.4; cx.lineJoin = 'round'; if (tool === 'pink') cx.setLineDash([4, 4]); cx.stroke(); const a = stroke.p[0], b = stroke.p[stroke.p.length - 1]; cx.setLineDash([5, 6]); cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(x + a[0] * R, y - a[1] * R); cx.lineTo(x + b[0] * R, y - b[1] * R); cx.stroke(); cx.setLineDash([]); tip = b; }
    else if (S.seq === 0 && !cur.cuts.length && demo >= 0) { demo += dt; const T = (demo % 3.4) / 2.2, pts = 30, q = []; for (let i = 0; i <= pts * Math.min(1, T); i++) { const a = -.5 * Math.PI + i / pts * TAU; q.push([geo.half * .5 + Math.cos(a) * .15 - .33, .62 + Math.sin(a) * .13]); } cx.strokeStyle = '#e5483a'; cx.lineWidth = 2.4; cx.setLineDash([6, 6]); cx.beginPath(); q.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](x + p[0] * R, y - p[1] * R)); cx.stroke(); cx.setLineDash([]); if (!hover) tip = q[q.length - 1]; }
    if (tip) { if (tool === 'punch') { cx.strokeStyle = '#e5483a'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x + tip[0] * R, y - tip[1] * R, .036 * R, 0, TAU); cx.stroke(); } else { if (lastTip) { const dx = tip[0] - lastTip[0], dy = lastTip[1] - tip[1], l = Math.hypot(dx, dy); if (l > .004) { const a = Math.atan2(dy, dx), df = Math.atan2(Math.sin(a - dir), Math.cos(a - dir)); dir += df * Math.min(1, dt * 9); openA = .1 + .26 * Math.abs(Math.sin(t * 13)); lastTip = tip; } else openA += (.3 - openA) * dt * 6; } else lastTip = tip; scissors(tip, openA, dir); } } else lastTip = null;
    cx.restore();
    for (const f of falls) { f.t += dt; cx.save(); cx.globalAlpha = Math.max(0, 1 - f.t / .9); cx.translate(x + f.vx * f.t, y - R * .5 + 480 * f.t * f.t); cx.rotate(f.r * f.t); cx.drawImage(f.c, -f.ox / dpr, -f.oy / dpr + R * .5, f.c.width / dpr, f.c.height / dpr); cx.restore(); } falls = falls.filter(f => f.t < .9); return;
  }
  if (!result) return; const mid = geo.top * .4 + result.Rf; result.big.forEach(q => q.s = dpr);
  if (mode === 'unfold') { const u = Math.min(1, clock / .95), v = ease(u), k = (R / result.Rf) * (1 - v) + v; shadow(true); fan(result.big, cur.n, v, x, y * (1 - v) + mid * v, k, 0); shadow(false); if (u >= 1) { mode = 'show'; clock = 0; scoreT = 0; $('#score').style.top = mid + result.Rf + 12 + 'px'; controls(); } return; }
  if (mode === 'show') { shadow(true); fan(result.big, cur.n, 1, x, mid, 1 + .06 * Math.exp(-clock * 7) * Math.sin(clock * 22), clock * .09); shadow(false); if (scoreT < 1e3) { const i = Math.floor((clock - .1) / .2); while ($('#score').children.length < Math.min(lines.length, i + 1)) pushLine($('#score').children.length); if (i >= lines.length + .5) total(); } return; }
  if (mode === 'leave') { const u = Math.min(1, clock / .32), v = u * u; cx.globalAlpha = 1 - v * .8; fan(result.big, cur.n, 1, x, mid - v * (mid + 60), 1 - v * .6, .3 * v); cx.globalAlpha = 1; if (u >= 1) fresh(); }
}
let under = null; const shadow = on => { cx.shadowColor = on ? 'rgba(10,12,44,.35)' : 'transparent'; cx.shadowBlur = on ? 14 * dpr : 0; cx.shadowOffsetY = on ? 5 * dpr : 0; };

/* ---------- controls ---------- */
let ctlKey = '';
function controls() {
  const max = E.maxSnips(S), l = left(), p = $('#pips'); p.innerHTML = ''; const cutMode = mode === 'cut' || mode === 'fold'; for (let i = 0; i < max; i++) p.append(el('i', l >= i + 1 ? '' : l > i ? 'half' : 'out')); p.style.visibility = $('#opts').style.visibility = cutMode ? '' : 'hidden'; p.title = `${l} of ${max} snips left`;
  const u = $('#unfold'); u.disabled = mode === 'cut' ? !cur.cuts.length : mode !== 'show'; u.textContent = mode === 'show' ? 'New sheet' : 'Unfold'; const d = $('#undo'); d.disabled = !(mode === 'cut' && cur.hist.length); d.style.visibility = cutMode ? '' : 'hidden';
  const k = [S.folds, S.n, S.paper, tool, JSON.stringify(S.perks)].join('|'); if (k !== ctlKey) { ctlKey = k;
    chips('#folds', S.folds.length > 1 ? S.folds.map(n => [n, S.folds.length > 4 ? String(n * 2) : n * 2 + ' layers', S.n === n, `Folded in ${E.FOLDNAME[n]}`]) : [], n => { S.n = +n; swap(); });
    const ps = ['plain', ...['tissue', 'foil', 'news'].filter(k => E.perk(S, k))]; chips('#papers', ps.length > 1 ? ps.map(k => [k, E.PAPERS[k].name, S.paper === k, E.PAPERS[k].note]) : [], k => { S.paper = k; swap(); });
    const ts = [['cut', 'Scissors'], ...(E.perk(S, 'pink') ? [['pink', 'Zigzag']] : []), ...(E.perk(S, 'punch') ? [['punch', 'Punch']] : [])]; chips('#tools', ts.length > 1 ? ts.map(([k, n]) => [k, n, tool === k, '']) : [], k => { tool = k; controls(); }); requestAnimationFrame(() => { place(); if (mode === 'cut') redraw(); }); }
}
function chips(sel, a, fn) { const c = $(sel); c.innerHTML = ''; for (const [k, n, on, t] of a) { const b = el('button', '', n); b.title = t; b.setAttribute('aria-pressed', on); b.onclick = () => fn(k); c.append(b); } }
function swap() { ctlKey = ''; if (mode === 'cut' || mode === 'fold') fresh(); else controls(); }
function hint() { let h = ''; if (mode === 'cut' || mode === 'fold') { if (S.seq === 0) h = !cur.cuts.length ? 'Circle a shape on the paper to cut it out' : left() >= 1 ? 'Cut again, or unfold it and see' : 'Unfold it'; else if (S.seq === 1 && !cur.cuts.length) h = 'Every flake has to look different'; else if (S.seq === 2 && !cur.cuts.length) h = 'Cut into the edges as well as the middle'; } else if (mode === 'show' && S.seq === 1 && scoreT >= 1e3) h = ''; $('#hint').textContent = h; }

/* ---------- panels ---------- */
let tab = 'shop'; const phone = () => innerWidth <= 860;
function setTab(t) {
  if (phone() && document.body.classList.contains('open') && tab === t) { document.body.classList.remove('open', 'sky'); mark(); return; } tab = t; if (phone()) { document.body.classList.add('open'); document.body.classList.toggle('sky', t === 'sky'); } for (const id of ['shop', 'patterns', 'box', 'book']) $('#' + id).hidden = id !== t; const b = document.querySelector(`#tabs [data-t=${t}]`); b.classList.remove('dot'); mark(); lists(true); $('#panes').scrollTop = 0;
}
function mark() { document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tab && (!phone() || document.body.classList.contains('open')))); }
const dot = t => { if (tab !== t || (phone() && !document.body.classList.contains('open'))) document.querySelector(`#tabs [data-t=${t}]`).classList.add('dot'); };
const items = {};
function item(host, id, name, note, fn, cls = '') { const b = el('button', 'item ' + cls, `<span><b>${name}</b><em></em></span><span class="c"></span><span class="n">${note}</span>`); b.onclick = fn; host.append(b); return items[id] = { b, c: b.querySelector('.c'), e: b.querySelector('em'), n: b.querySelector('.n'), t: b.querySelector('b') }; }
function build() {
  const sh = $('#shop'); sh.innerHTML = '<p class="lead" id="twist"></p>'; item(sh, 'fold', '', '', () => { if (E.buyFold(S)) { Snd.gift(); toast('New fold. ' + E.FOLD[S.n].note); swap(); lists(true); } else Snd.no(); }, 'fold');
  for (const id in E.SHOP) item(sh, id, E.SHOP[id].name, E.SHOP[id].note, () => { if (E.buy(S, id)) { Snd.buy(); lists(true); if (id === 'snip') controls(); if (id === 'sky') refreshSky(); } else Snd.no(); });
  
  const bx = $('#box'); bx.innerHTML = ''; bx.append(el('p', 'lead', '<span id="boxn"></span> Ribbons come from people who asked for a flake and got one. What you buy here stays with you in every town.')); for (const id in E.PERKS) item(bx, 'p-' + id, E.PERKS[id].name, E.PERKS[id].note, () => { if (E.buyPerk(S, id)) { Snd.gift(); lists(true); swapPerk(id); } else Snd.no(); });
}
function swapPerk(id) { ctlKey = ''; if (id === 'tall') refreshSky(); if (id === 'rag') cur.tr = E.tearAt(S, cur.pp); controls(); if (mode === 'cut') redraw(); if (id === 'tissue' || id === 'foil' || id === 'news') toast('Pick the new sheet under the paper.'); if (id === 'punch' || id === 'pink') toast('Pick the new tool under the paper.'); }
function lists(full) {
  if (tab === 'shop') {
    const n = E.nextFold(S), f = items.fold; f.b.hidden = !n; if (n) { const F = E.FOLD[n], ok = F.town <= S.town; f.t.textContent = ok ? F.name : 'A smaller fold'; f.n.textContent = ok ? F.note : `Someone in ${E.TOWNS[F.town].name} can show you.`; f.c.textContent = ok ? num(F.cost) : ''; f.b.classList.toggle('can', ok && S.snow >= F.cost); }
    for (const id in E.SHOP) { const c = E.cost(S, id), i = items[id]; i.c.textContent = c === Infinity ? 'max' : num(c); i.b.classList.toggle('can', S.snow >= c); i.b.classList.toggle('max', c === Infinity); if (full) { const l = E.lvl(S, id); i.e.textContent = id === 'snip' ? `${E.maxSnips(S)} per sheet` : id === 'sky' ? `${E.skyRoom(S)} flakes` : id === 'stack' ? `×${2 ** l}` : `${mult((1 + l) * 2 ** Math.floor(l / 10))}${l % 10 === 9 ? ', doubles next' : ''}`; } }
    if (full) { $('#twist').textContent = E.TOWNS[S.town].twist; $('#twist').hidden = !E.TOWNS[S.town].twist || S.over; }
  }
  if (tab === 'box') { $('#boxn').innerHTML = `<b class="rib">${S.ribbons} ribbon${S.ribbons === 1 ? '' : 's'}.</b>`; for (const id in E.PERKS) { const c = E.perkCost(S, id), i = items['p-' + id], m = E.PERKS[id].cost.length, k = E.perk(S, id); i.c.textContent = c ? c : 'yours'; i.b.classList.toggle('has', !c); i.b.classList.toggle('can', !!c && S.ribbons >= c); i.e.textContent = m > 1 && k ? `${k} of ${m}` : ''; } }
  if (!full) return;
  if (tab === 'patterns') { const h = $('#patterns'); h.innerHTML = ''; h.append(el('p', 'lead', `A flake takes the best pattern it fits. Each new pattern adds 10% to all snow, and each fresh flake in a pattern raises it by a tenth. Found ${E.found(S)} of ${E.KINDS.length}.`));
    for (const k of E.KINDS.slice().reverse()) { const n = S.kinds[k.id] || 0, r = el('div', 'pat' + (n ? '' : ' no')); let f = null; if (n) for (const b of S.book) if (b.kind === k.id && (!f || b.sim < f.sim)) f = b; const t = f ? flakeEl(f) : el('div', 'fl empty'); if (f) t.paint(); r.append(t, el('div', '', `<b>${k.name}</b><span>${k.rule}</span>`), el('div', 'c', `${mult(E.kindX(S, k.id))}<small>${n ? n + ' cut' : 'not yet'}</small>`)); h.append(r); } }
  if (tab === 'book') { const h = $('#book'); h.innerHTML = ''; h.append(el('p', 'lead', S.book.length ? `${S.stats.cuts} flakes, no two alike. Open one to hear it: a snowflake is also a music-box disc.` : 'Every flake you cut is kept here.')); const g = el('div'); g.id = 'bookgrid'; const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); e.target.paint(); } }), { root: $('#panes'), rootMargin: '200px' }); for (const f of S.book.slice().reverse()) { const b = flakeEl(f); g.append(b); io.observe(b); } h.append(g); }
}
let skyKey = '';
function refreshSky(newest) {
  const fs = E.skyFlakes(S), g = $('#skygrid'), n = E.skyRoom(S); g.innerHTML = ''; fs.forEach(f => { const b = flakeEl(f, f.id === newest ? 'new' : ''); b.paint(); g.append(b); }); for (let i = fs.length; i < n; i++) g.append(el('div', 'fl empty')); $('#skyn').textContent = `${fs.length} of ${n}`;
  const k = new Set(fs.map(f => f.kind)).size; $('#skynote').textContent = fs.length < 2 ? 'Flakes up here keep snowing. When the sky is full, a better flake takes the place of the weakest.' : `${k} pattern${k > 1 ? 's' : ''} at once: ${mult(E.varietyX(fs))} snow. A mixed sky snows harder.`;
  snowing();
}
function snowing() { const fs = E.skyFlakes(S); const n = fs.length ? 12 + fs.length * 6 + 170 * E.progress(S) : 0; Scene.snow(fs.map(f => thumb(f)), Math.min(300, n)); }
let wishKey = '';
function wishes() { $('#wishblock').hidden = S.seq < 2; const k = JSON.stringify(S.wishes) + S.ribbons; if (k === wishKey) return; wishKey = k; $('#ribbons').innerHTML = `<span class="rib">${S.ribbons} ribbon${S.ribbons === 1 ? '' : 's'}</span>`; const h = $('#wishes'); h.innerHTML = ''; for (const w of S.wishes) h.append(el('div', 'wish', `<b>${E.wishText(w)}</b><span>${E.WHO[w.who]}<i class="rib" style="font-style:normal">+${w.r}</i></span>`)); if (!S.wishes.length) h.append(el('p', 'fine', 'Nobody just now. Somebody will ask soon.')); }
function head() {
  const T = E.TOWNS[S.town], r = E.rate(S), p = E.progress(S); $('#snow').textContent = num(S.snow); $('#rate').textContent = r > 0 ? `${num(r)} a second` : 'no snow yet'; $('#fill').style.width = p * 100 + '%'; $('#cm').textContent = S.over ? 'white' : `${p * T.deep < 10 ? (Math.floor(p * T.deep * 10) / 10) : Math.floor(p * T.deep)} of ${T.deep} cm`; $('#tname').textContent = T.name;
  const b = $('#train'), show = S.done && !S.over; if (b.hidden === show) { b.hidden = !show; b.textContent = S.town < E.TOWNS.length - 1 ? `${T.name} is white. Take the night train to ${E.TOWNS[S.town + 1].name}` : 'It is snowing in Port Sol. Go outside'; requestAnimationFrame(measure); if (show) Snd.gift(); }
}
function toast(m) { const t = el('div', '', m); $('#toasts').append(t); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => t.remove(), 3400); }

/* ---------- dialogs ---------- */
let onClose = null, spin = null, back = null;
function open(html, dark, close) { back = back || document.activeElement; const c = $('#card'); c.className = dark ? 'dark' : ''; c.innerHTML = html; $('#veil').hidden = false; onClose = close || null; spin = null; c.focus(); c.scrollTop = 0; return c; }
function shut() { $('#veil').hidden = true; spin = null; const f = onClose; onClose = null; if (back && back.focus) back.focus(); back = null; if (f) f(); }
$('#veil').addEventListener('pointerdown', e => { if (e.target === $('#veil')) shut(); });
addEventListener('keydown', e => {
  if (!$('#veil').hidden) { if (e.key === 'Escape') shut(); if (e.key === 'Tab') { const a = [...$('#card').querySelectorAll('button,textarea,input')]; if (!a.length) return; const i = a.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === a.length - 1) { e.preventDefault(); a[e.shiftKey ? a.length - 1 : 0].focus(); } } return; }
  if (e.key === 'Escape' && stroke) { stroke = null; return; } if (e.target.matches && e.target.matches('button,input,textarea')) { if ((e.key === ' ' || e.key === 'Enter')) return; } if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); Snd.wake(); unfold(); } if (e.key === 'z' || e.key === 'Z') undo();
});
function showFlake(id) {
  const f = S.book.find(b => b.id === id); if (!f) return; const c = open(`<canvas width="640" height="640" style="width:300px;height:300px"></canvas><h2>No. ${f.id}</h2><p>${E.KIND[f.kind].name}, cut in ${E.TOWNS[f.town].name}</p><dl><dt>Windows</dt><dd>${f.W}</dd><dt>Points</dt><dd>${f.P}</dd><dt>Edge</dt><dd>${f.L.toFixed(1)}</dd><dt>Air</dt><dd>${Math.round(f.A * 100)}%</dd><dt>Snips</dt><dd>${f.S}</dd><dt>${S.sky.includes(f.id) ? 'Snowing now' : 'Would snow here'}</dt><dd>${num(E.worth(S, f) * E.meltX(S, f))}/s</dd></dl><div class="btns"><button class="go" id="hear">Play it</button><button class="plain" id="pic">Save picture</button><button class="plain" id="x">Close</button></div>`, true);
  const big = whole(f.n, f.cuts.map(E.unpack), E.recut(f), 620, f.pp), x = c.querySelector('canvas').getContext('2d'); let a = 0, until = 0; const play = () => { Snd.wake(); until = performance.now() + Snd.disc(f.mus, .13) * 1000; }; play();
  spin = dt => { a += dt * (performance.now() < until ? .75 : .1); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 640, 640); x.translate(320, 320); x.rotate(a); x.drawImage(big, -310, -310); }; $('#hear').onclick = play; $('#x').onclick = shut;
  $('#pic').onclick = () => { const o = el('canvas'); o.width = o.height = 1200; const q = o.getContext('2d'), g = q.createLinearGradient(0, 0, 0, 1200); Scene.look.sky.forEach((k, i) => g.addColorStop(i / 3, k)); q.fillStyle = g; q.fillRect(0, 0, 1200, 1200); q.shadowColor = 'rgba(10,12,44,.45)'; q.shadowBlur = 40; q.shadowOffsetY = 16; q.drawImage(whole(f.n, f.cuts.map(E.unpack), E.recut(f), 1000, f.pp), 100, 100); down(o, `snowflake-${f.id}.png`); };
}
function down(c, name) { c.toBlob(b => { const a = el('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); }); }
function arrive() { const T = E.TOWNS[S.town]; open(`<h2>${T.name}</h2><p>${T.arrive}</p>${T.twist ? `<p class="twist">${T.twist}</p>` : ''}<div class="btns"><button class="go" id="x">${S.town ? 'Get to work' : 'Pick up the scissors'}</button></div>`, false, () => { Snd.wake(); }); $('#x').onclick = shut; }
function leave() { if (S.town === E.TOWNS.length - 1) { ending(); return; } const T = E.TOWNS[S.town], n = S.book.filter(f => f.town === S.town).length; open(`<h2>${T.name} is white</h2><p>${T.left}</p><dl><dt>Flakes cut here</dt><dd>${n}</dd><dt>Snow fallen here</dt><dd>${num(S.total)}</dd><dt>Snow is worth, from now on</dt><dd>×${E.FAME}</dd><dt>Ribbons for the road</dt><dd>+3</dd></dl><p>Your sky and your shop start again in ${E.TOWNS[S.town + 1].name}. Folds, patterns, the workbox and the book travel with you.</p><div class="btns"><button class="go" id="go">Board the train</button><button class="plain" id="x">Stay a while</button></div>`); $('#x').onclick = shut; $('#go').onclick = () => { E.travel(S); Snd.town = S.town; Scene.set(S.town, 0); skyKey = ''; refreshSky(); fresh(); head(); wishes(); lists(true); dot('box'); save(); onClose = null; arrive(); }; }
function poster() {
  const fs = S.book, n = fs.length, w = 1500, h = 2000, c = el('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, h); Scene.look.sky.forEach((k, i) => g.addColorStop(i / 3, k)); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const cols = Math.max(4, Math.ceil(Math.sqrt(n * .82))), rows = Math.ceil(n / cols), sz = Math.min((w - 160) / cols, (h - 460) / rows), ox = (w - cols * sz) / 2, oy = 90 + (h - 460 - rows * sz) / 2, last = (rows * cols - n) / 2; x.shadowColor = 'rgba(10,12,44,.4)'; x.shadowBlur = 10; x.shadowOffsetY = 5; fs.forEach((f, i) => { const s = sz * .88; x.save(); const row = Math.floor(i / cols); x.translate(ox + (i % cols + .5 + (row === rows - 1 ? last : 0)) * sz, oy + (row + .5) * sz); x.rotate((f.id * 37 % 60 - 30) / 180 * Math.PI); x.drawImage(thumb(f, sz > 150 ? 300 : 144), -s / 2, -s / 2, s, s); x.restore(); });
  x.textAlign = 'center'; x.fillStyle = '#171a3c'; x.shadowColor = 'transparent'; x.font = '150px "Londrina Solid", Impact, sans-serif'; x.fillText('No two alike', w / 2, h - 190); x.font = '38px "Nunito Sans", sans-serif'; x.fillText(`${S.stats.cuts} snowflakes, cut by hand, ${new Date().getFullYear()}`, w / 2, h - 110); return c;
}
function ending() { const c = poster(), first = !S.over; S.over = true; save(); refreshSky(); open(`<img class="poster" alt="Every snowflake you cut" src="${c.toDataURL('image/jpeg', .86)}"><h2>It is snowing in Port Sol</h2><p>${first ? 'People come out and hold up their hands. Nobody here has seen it before, and every flake of it is yours.' : 'Every flake of it is yours.'}</p><dl><dt>Snowflakes cut</dt><dd>${S.stats.cuts}</dd><dt>Patterns found</dt><dd>${E.found(S)} of ${E.KINDS.length}</dd><dt>People who asked and got one</dt><dd>${S.stats.wishes}</dd><dt>Time</dt><dd>${Math.floor(S.time / 3600)} h ${Math.floor(S.time / 60) % 60} min</dd></dl><div class="btns"><button class="go" id="pic">Save the poster</button><button class="plain" id="x">Keep cutting</button></div>`); $('#pic').onclick = () => down(c, 'no-two-alike.png'); $('#x').onclick = shut; }
function settings() {
  open(`<h2>Settings</h2><label><input type="checkbox" id="osfx" ${opt.sfx ? 'checked' : ''}>Scissors and paper sounds</label><label><input type="checkbox" id="omus" ${opt.mus ? 'checked' : ''}>Music box</label><p style="margin:16px 0 6px">The game saves itself in this browser. To move it to another one, copy your save code there.</p><textarea id="codebox" aria-label="Save code" placeholder="Paste a save code here to load it"></textarea><div class="btns"><button class="go" id="copy">Copy save code</button><button class="plain" id="paste">Load the pasted code</button></div><div class="btns">${S.over ? '<button class="plain" id="post">See the poster</button>' : ''}<button class="plain" id="wipe">Start over</button><button class="plain" id="x">Close</button></div><p id="msg" role="status" style="margin:12px 0 0;font-size:15px"></p>`);
  const msg = t => $('#msg').textContent = t, ch = () => { opt.sfx = $('#osfx').checked; opt.mus = $('#omus').checked; Object.assign(Snd.on, opt); Snd.wake(); Snd.vol(); save(); }; $('#osfx').onchange = $('#omus').onchange = ch; $('#x').onclick = shut; if (S.over) $('#post').onclick = ending;
  $('#copy').onclick = () => { const b = $('#codebox'); b.value = code(); b.select(); const no = () => msg('The code is selected above. Copy it from there.'); navigator.clipboard ? navigator.clipboard.writeText(b.value).then(() => msg('Copied.'), no) : no(); };
  $('#paste').onclick = () => { try { const t = $('#codebox').value.trim(); if (!t.startsWith('FLAKE1.')) throw 0; S = check(JSON.parse(atob(t.slice(7)))); boot(); shut(); save(); toast('Loaded.'); } catch (e) { msg('That is not a save code from this game. It should start with FLAKE1.'); } };
  let sure = false; $('#wipe').onclick = e => { if (!sure) { sure = true; e.target.textContent = 'Really erase every flake?'; return; } S = E.fresh(); boot(); save(); arrive(); };
}

/* ---------- a drifting flake to catch ---------- */
let drift = null, driftT = 70; const dr = $('#drifter');
function drifter(dt) {
  if (!drift) { driftT -= dt; if (driftT <= 0 && S.sky.length && $('#veil').hidden && !document.hidden) { const fs = E.skyFlakes(S), f = fs[Math.floor(Math.random() * fs.length)], r = $('#bench').getBoundingClientRect(), side = Math.random() < .5; drift = { t: 0, x0: side ? r.left + 6 : r.right - 94, y0: r.top + 10, h: r.height * .8, k: side ? 1 : -1 }; const x = dr.firstChild.getContext('2d'); x.clearRect(0, 0, 140, 140); x.drawImage(thumb(f, 144), 0, 0, 140, 140); dr.hidden = false; } return; }
  drift.t += dt; const u = drift.t / 13; dr.style.transform = `translate(${drift.x0 + drift.k * (Math.sin(drift.t * 1.1) + 1) * 16}px,${drift.y0 + u * drift.h}px) rotate(${drift.t * 30}deg)`; dr.style.opacity = Math.min(1, u * 8, (1 - u) * 8); if (u >= 1) gone();
}
function gone() { drift = null; dr.hidden = true; driftT = (80 + Math.random() * 60) / (E.perk(S, 'mitten') ? 2 : 1); }
dr.onclick = () => { if (!drift) return; const g = E.rate(S) * 60 * (E.perk(S, 'mitten') ? 2 : 1); E.gain(S, g); S.stats.caught++; Snd.wake(); Snd.gift(); toast(`Caught. +${num(g)} snow`); gone(); };

/* ---------- loop ---------- */
$('#undo').onclick = undo; $('#unfold').onclick = () => { Snd.wake(); unfold(); }; $('#gear').onclick = settings; $('#train').onclick = leave; document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { Snd.wake(); setTab(b.dataset.t); });
let lastT = 0, slow = 0, saveT = 0, bg = 14, lastP = -1;
function away(sec) { if (sec < 60 || !S.sky.length) return; const g = E.away(S, sec); if (g > 0) { const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60; toast(`It snowed while you were away (${h ? h + ' h ' : ''}${m} min). +${num(g)}`); } }
function tick(ms) {
  requestAnimationFrame(tick); let dt = Math.min(1, (ms - lastT) / 1000 || 0); const gap = (ms - lastT) / 1000; lastT = ms; if (gap > 30) away(gap); else E.step(S, Math.min(gap || 0, 30)); dt = Math.min(dt, .05);
  Scene.set(S.town, E.progress(S)); Scene.frame(dt, ms / 1000); bench(dt, ms / 1000); drifter(dt); if (spin) spin(dt);
  slow += dt; if (slow > .12) { slow = 0; head(); lists(false); wishes(); const p = Math.round(E.progress(S) * 20); if (p !== lastP) { lastP = p; snowing(); } }
  saveT += dt; if (saveT > 10) { saveT = 0; save(); } bg -= dt; if (bg < 0) { bg = 15 + Math.random() * 12; if (S.sky.length && mode === 'cut' && $('#veil').hidden) { const fs = E.skyFlakes(S); Snd.disc(fs[Math.floor(Math.random() * fs.length)].mus, .035, .24); } }
}
function boot() { thumbs.clear(); ctlKey = ''; wishKey = 'x'; lastP = -1; Snd.town = S.town; Object.assign(Snd.on, { sfx: opt.sfx, mus: opt.mus }); Snd.vol(); Scene.set(S.town, E.progress(S)); if (!E.FOLDS.includes(S.n)) S.n = 2; head(); refreshSky(); wishes(); build(); lists(true); measure(); fresh(false); mark(); }
const had = load(); Scene.init($('#scene')); boot(); if (had && S.last) away((Date.now() - S.last) / 1000); if (!S.seq) arrive(); lastT = performance.now(); requestAnimationFrame(tick);
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { Scene.resize(); measure(); mark(); }, 80); }); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
if (document.fonts) document.fonts.ready.then(measure);
window.__game = { get S() { return S; }, set S(v) { S = v; boot(); }, get mode() { return mode; }, get geo() { return geo; }, get cur() { return cur; }, E, ending, drift: () => driftT = 0 };
})();
