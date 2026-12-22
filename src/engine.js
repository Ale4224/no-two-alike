/* No two alike: rules. No DOM in here, so the simulator can play it.
   A folded sheet is a grid of cells: the fold tip at the bottom, the rim arc on top. */
(function (root) {
'use strict';
const G = 200;                         // cells per radius
const TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

/* ---------- paper ---------- */
const shapes = {};
function shape(n) {                    // n-fold sheet: 2n layers, sector angle PI/n
  if (shapes[n]) return shapes[n];
  const alpha = Math.PI / n, half = alpha / 2, hw = Math.ceil(Math.sin(half) * G) + 2, w = 2 * hw + 1, h = G + 6;
  const type = new Uint8Array(w * h), rad = new Float32Array(w * h), ang = new Float32Array(w * h);
  const side = new Uint8Array(w * h);  // 1 on the left fold, 2 on the right fold, 4 at the tip
  let area = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i - hw) / G, y = (j + .5) / G, k = j * w + i, a = Math.atan2(x, y), r = Math.hypot(x, y);
    ang[k] = a; rad[k] = r;
    if (Math.abs(a) <= half) { type[k] = r <= 1 ? 1 : 2; if (r <= 1) area++; }
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i; if (type[k] !== 1) continue;
    if (i === 0 || type[k - 1] === 0) side[k] |= 1;
    if (i === w - 1 || type[k + 1] === 0) side[k] |= 2;
    if (rad[k] * G < 5) side[k] |= 4;
  }
  return shapes[n] = { n, alpha, half, hw, w, h, type, rad, ang, side, area };
}
function sheet(n) { const s = shape(n), m = new Uint8Array(s.w * s.h); for (let k = 0; k < m.length; k++) m[k] = s.type[k] === 1 ? 1 : 0; return m; }

function fillPoly(s, m, p) {           // remove a polygon (flat [x,y,...], radius = 1), nonzero winding
  const n = p.length / 2;
  for (let j = 0; j < s.h; j++) {
    const y = (j + .5) / G, xs = [];
    for (let a = 0; a < n; a++) {
      const b = (a + 1) % n, x1 = p[2 * a], y1 = p[2 * a + 1], x2 = p[2 * b], y2 = p[2 * b + 1];
      if ((y1 <= y) !== (y2 <= y)) xs.push([x1 + (y - y1) / (y2 - y1) * (x2 - x1), y2 > y1 ? 1 : -1]);
    }
    if (!xs.length) continue;
    xs.sort((u, v) => u[0] - v[0]);
    let wnd = 0;
    for (let q = 0; q < xs.length - 1; q++) {
      wnd += xs[q][1]; if (!wnd) continue;
      const i0 = Math.max(0, Math.ceil(xs[q][0] * G + s.hw)), i1 = Math.min(s.w - 1, Math.floor(xs[q + 1][0] * G + s.hw));
      for (let i = i0; i <= i1; i++) m[j * s.w + i] = 0;
    }
  }
}

/* What still hangs together once a cut is made. Necks thinner than 2*r cells tear.
   Returns null when nothing would hold the whole flake. */
function settle(s, m, r) {
  const { w, h, type, side } = s, N = w * h, d = new Int32Array(N).fill(1e9);
  for (let k = 0; k < N; k++) if (type[k] === 2 || (type[k] === 1 && !m[k])) d[k] = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i; if (!d[k] || !type[k]) continue; let v = d[k];
    if (i && type[k - 1]) v = Math.min(v, d[k - 1] + 3);
    if (j) { if (type[k - w]) v = Math.min(v, d[k - w] + 3); if (i && type[k - w - 1]) v = Math.min(v, d[k - w - 1] + 4); if (i < w - 1 && type[k - w + 1]) v = Math.min(v, d[k - w + 1] + 4); }
    d[k] = v;
  }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) {
    const k = j * w + i; if (!d[k] || !type[k]) continue; let v = d[k];
    if (i < w - 1 && type[k + 1]) v = Math.min(v, d[k + 1] + 3);
    if (j < h - 1) { if (type[k + w]) v = Math.min(v, d[k + w] + 3); if (i < w - 1 && type[k + w + 1]) v = Math.min(v, d[k + w + 1] + 4); if (i && type[k + w - 1]) v = Math.min(v, d[k + w - 1] + 4); }
    d[k] = v;
  }
  const lab = new Int32Array(N), q = new Int32Array(N), comps = [null], T = 3 * r;
  for (let k0 = 0; k0 < N; k0++) {
    if (!m[k0] || lab[k0] || d[k0] <= T) continue;
    const id = comps.length, c = { area: 0, f: 0 }; comps.push(c);
    let a = 0, b = 0; q[b++] = k0; lab[k0] = id;
    while (a < b) {
      const k = q[a++], i = k % w; c.area++; c.f |= side[k];
      if (i && m[k - 1] && !lab[k - 1] && d[k - 1] > T) { lab[k - 1] = id; q[b++] = k - 1; }
      if (i < w - 1 && m[k + 1] && !lab[k + 1] && d[k + 1] > T) { lab[k + 1] = id; q[b++] = k + 1; }
      if (k >= w && m[k - w] && !lab[k - w] && d[k - w] > T) { lab[k - w] = id; q[b++] = k - w; }
      if (k < N - w && m[k + w] && !lab[k + w] && d[k + w] > T) { lab[k + w] = id; q[b++] = k + w; }
    }
  }
  let main = 0;
  for (let c = 1; c < comps.length; c++) { const f = comps[c].f; if (((f & 4) || (f & 3) === 3) && (!main || comps[c].area > comps[main].area)) main = c; }
  if (!main || comps[main].area < s.area * .03) return null;
  let a = 0, b = 0; for (let k = 0; k < N; k++) if (lab[k]) q[b++] = k;
  while (a < b) {
    const k = q[a++], i = k % w, l = lab[k];
    if (i && m[k - 1] && !lab[k - 1]) { lab[k - 1] = l; q[b++] = k - 1; }
    if (i < w - 1 && m[k + 1] && !lab[k + 1]) { lab[k + 1] = l; q[b++] = k + 1; }
    if (k >= w && m[k - w] && !lab[k - w]) { lab[k - w] = l; q[b++] = k - w; }
    if (k < N - w && m[k + w] && !lab[k + w]) { lab[k + w] = l; q[b++] = k + w; }
  }
  const out = new Uint8Array(N); let lost = 0;
  for (let k = 0; k < N; k++) if (m[k]) { if (lab[k] === main) out[k] = 1; else lost++; }
  return { m: out, lost };
}
function snip(n, m, poly, tear) {      // -> {m, removed, lost} or null if it would fall apart
  const s = shape(n), c = m.slice(); fillPoly(s, c, poly);
  let removed = 0; for (let k = 0; k < c.length; k++) if (m[k] && !c[k]) removed++;
  if (removed < 12) return { m, removed: 0, lost: 0 };
  const r = settle(s, c, tear); return r && { m: r.m, removed, lost: r.lost };
}

/* One snip frees one piece. A stroke that loops into several pieces costs that many snips. */
function pieces(n, poly) {
  const s = shape(n), { w, h, type } = s, N = w * h, c = new Uint8Array(N).fill(1); fillPoly(s, c, poly);
  const on = k => type[k] === 1 && !c[k], core = new Uint8Array(N), q = [];
  for (let k = w + 1; k < N - w - 1; k++) if (on(k)) { let e = 1; for (const u of [k - 1, k + 1, k - w, k + w]) if (type[u] === 1 && c[u]) e = 0; core[k] = e; }
  let got = 0;
  for (let k0 = 0; k0 < N; k0++) if (core[k0]) { let a = 0; q.push(k0); core[k0] = 0; while (q.length) { const k = q.pop(); a++; for (const u of [k - 1, k + 1, k - w, k + w]) if (core[u]) { core[u] = 0; q.push(u); } } if (a > 14) got++; }
  return Math.max(1, got);
}

/* Read a finished flake: windows, points, edge, air, and so on, for the whole unfolded sheet. */
const MINWIN = .0011 * G * G;
function read(n, m) {
  const s = shape(n), { w, h, type, rad, ang, side } = s, N = w * h;
  const seen = new Uint8Array(N), q = new Int32Array(N); let a, b;
  const flood = k0 => { a = 0; b = 0; q[b++] = k0; seen[k0] = 1; let area = 0, f = 0;
    while (a < b) { const k = q[a++], i = k % w; if (type[k] === 1) { area++; f |= side[k]; }
      for (const u of [i ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) if (u >= 0 && u < N && !seen[u] && !m[u] && type[u]) { seen[u] = 1; q[b++] = u; } }
    return { area, f }; };
  for (let k = 0; k < N; k++) if (type[k] === 2 && !seen[k]) flood(k);
  let W = 0, H = 0;
  for (let k = 0; k < N; k++) if (type[k] === 1 && !m[k] && !seen[k]) {
    const c = flood(k), edges = (c.f & 1 ? 1 : 0) + (c.f & 2 ? 1 : 0);
    if (c.f & 4) { if (c.area * 2 * n >= MINWIN) { W += 1; H = 1; } }
    else if (c.area >= (edges ? MINWIN / 2 : MINWIN)) W += edges ? n : 2 * n;
  }
  let area = 0, edge = 0, rmin = 1; const B = clamp(Math.round(s.alpha * G * .4), 16, 96), prof = new Float32Array(B);
  for (let k = 0; k < N; k++) if (m[k]) {
    area++; const i = k % w;
    if (i && type[k - 1] && !m[k - 1]) edge++; if (i < w - 1 && type[k + 1] && !m[k + 1]) edge++;
    if (k >= w && type[k - w] && !m[k - w]) edge++; if (k < N - w && type[k + w] && !m[k + w]) edge++;
    if (rad[k] < rmin) rmin = rad[k];
    const t = clamp(Math.floor((ang[k] / s.alpha + .5) * B), 0, B - 1); if (rad[k] > prof[t]) prof[t] = rad[k];
  }
  const cyc = []; for (let t = 0; t < B; t++) cyc.push(prof[t]); for (let t = B - 1; t >= 0; t--) cyc.push(prof[t]);
  let lo = 0, R = 0; cyc.forEach((v, t) => { if (v < cyc[lo]) lo = t; if (v > R) R = v; });
  let P = 0; const dl = .07;
  if (R - cyc[lo] >= dl) { let up = true, mx = -1, mn = 9;
    for (let t = 0; t <= cyc.length; t++) { const v = cyc[(lo + t) % cyc.length];
      if (up) { if (v < mn) mn = v; if (v > mx) mx = v; if (mx - mn >= dl && v <= mx - dl) { P++; up = false; mn = v; } else if (mx - mn < dl && v < mx) mx = v; }
      else { if (v < mn) mn = v; if (v >= mn + dl) { up = true; mx = v; } } } }
  return { W, P: P * n, H, hr: H ? +rmin.toFixed(3) : 0, A: +(1 - area / s.area).toFixed(3), L: +(edge * .89 / G * 2 * n / TAU).toFixed(2), D: +(1 - cyc[lo] / R).toFixed(3), R: +R.toFixed(3), n };
}
/* A coarse picture of where the cuts are, for "have I seen this one before?" */
const DT = 7, DR = 11, A64 = '0123456789abcdefghijklmnopqrstuvwxyz';
function portrait(n, m) {
  const s = shape(n), tot = new Float32Array(DT * DR), cut = new Float32Array(DT * DR);
  for (let k = 0; k < m.length; k++) if (s.type[k] === 1) {
    const c = clamp(Math.floor(s.rad[k] * DR), 0, DR - 1) * DT + clamp(Math.floor((s.ang[k] / s.alpha + .5) * DT), 0, DT - 1);
    tot[c]++; if (!m[k]) cut[c]++;
  }
  let o = ''; for (let j = 0; j < DR; j++) for (let i = 0; i < DT; i++) {
    let v = 0, t = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const jj = j + y, ii = clamp(i + x, 0, DT - 1); if (jj < 0 || jj >= DR) continue; const g = (x ? 1 : 3) * (y ? 1 : 3), c = jj * DT + ii; if (tot[c]) { v += g * cut[c] / tot[c]; t += g; } }
    o += A64[Math.round(v / (t || 1) * 35)];
  }
  return o;
}
function alike(a, b, sameFold) {        // 0 = nothing in common, 1 = the same cut
  let df = 0, sm = 0, dm = 0; const L = a.length;
  for (let j = 0; j < DR; j++) { const g = j + .5; for (let i = 0; i < DT; i++) { const x = parseInt(a[j * DT + i], 36), y = parseInt(b[j * DT + i], 36), y2 = parseInt(b[j * DT + DT - 1 - i], 36); df += g * Math.abs(x - y); dm += g * Math.abs(x - y2); sm += g * (x + y); } }
  return sm ? (1 - Math.min(df, dm) / sm) * (sameFold ? 1 : .85) : 1;
}
/* A flake is also a music-box disc: 8 steps across the sheet, 7 pitches from tip to rim. */
function tune(n, m) {
  const s = shape(n), tot = new Uint16Array(56), cut = new Uint16Array(56);
  for (let k = 0; k < m.length; k++) if (s.type[k] === 1 && s.rad[k] > .12) { const c = clamp(Math.floor((s.ang[k] / s.alpha + .5) * 8), 0, 7) * 7 + clamp(Math.floor((s.rad[k] - .12) / .88 * 7), 0, 6); tot[c]++; if (!m[k]) cut[c]++; }
  const o = []; for (let t = 0; t < 8; t++) { let v = 0; for (let r = 0; r < 7; r++) { const c = t * 7 + r, on = cut[c] > tot[c] * .5, was = t && cut[c - 7] > tot[c - 7] * .5; if (on && !was) v |= 1 << r; } o.push(v); } return o;
}

/* ---------- patterns: what a flake is called and what that is worth ---------- */
const KINDS = [
  { id: 'storm',  name: 'Whiteout',      x: 9,   rule: '60 windows and 24 points', t: f => f.W >= 60 && f.P >= 24 },
  { id: 'rose',   name: 'Rose window',   x: 6.5, rule: '36 windows, more air than paper, an unbroken rim', t: f => f.W >= 36 && f.A >= .5 && !f.P },
  { id: 'ghost',  name: 'Ghost',         x: 5,   rule: '80% air or more', t: f => f.A >= .8 },
  { id: 'fern',   name: 'Fern',          x: 4.5, rule: '24 points, with notches at least half way in', t: f => f.P >= 24 && f.D >= .5 },
  { id: 'crown',  name: 'Crown',         x: 4,   rule: '12 points around a middle hole 35% as wide as the sheet', t: f => f.P >= 12 && f.hr >= .35 },
  { id: 'const',  name: 'Constellation', x: 3.8, rule: '48 windows and an unbroken rim', t: f => f.W >= 48 && !f.P },
  { id: 'lace',   name: 'Lace',          x: 3.5, rule: '24 windows and an edge of 6 or more', t: f => f.W >= 24 && f.L >= 6 },
  { id: 'needle', name: 'Compass',       x: 3,   rule: 'Points, with notches three quarters of the way in', t: f => f.P >= 4 && f.D >= .75 },
  { id: 'speck',  name: 'Speck',         x: 2.8, rule: 'Trimmed to less than half the size of the sheet', t: f => f.R <= .5 },
  { id: 'wreath', name: 'Wreath',        x: 2.6, rule: 'A middle hole half as wide as the sheet', t: f => f.hr >= .5 },
  { id: 'haiku',  name: 'One snip',      x: 2.5, rule: 'A single snip that takes a quarter of the paper or more', t: f => f.S === 1 && f.A >= .25 },
  { id: 'flower', name: 'Flower',        x: 2.3, rule: '6 points, 6 windows and a hole in the middle', t: f => f.P >= 6 && f.W >= 7 && f.H },
  { id: 'cog',    name: 'Cog',           x: 2,   rule: '12 points and only shallow notches', t: f => f.P >= 12 && f.D <= .3 },
  { id: 'wheel',  name: 'Wheel',         x: 1.9, rule: 'An unbroken rim, 4 windows and 45% air', t: f => !f.P && f.A >= .45 && f.W >= 4 },
  { id: 'sieve',  name: 'Sieve',         x: 1.7, rule: '12 windows and an unbroken rim', t: f => f.W >= 12 && !f.P },
  { id: 'star',   name: 'Star',          x: 1.5, rule: 'Points, with notches 40% of the way in', t: f => f.P >= 4 && f.D >= .4 },
  { id: 'plate',  name: 'Plate',         x: 1,   rule: 'Anything else', t: () => true },
];
const KIND = Object.fromEntries(KINDS.map((k, i) => (k.i = i, [k.id, k])));
const kindOf = f => KINDS.find(k => k.t(f)).id;

/* ---------- towns ---------- */
const TOWNS = [
  { id: 'hollin', name: 'Hollin', goal: 6e5, deep: 30, twist: '', arrive: 'Hollin has a church, a bakery and eleven chimneys. It is the twenty-second of December and it has not snowed. You have paper and a pair of scissors.', left: 'By morning you cannot see the road out of Hollin. The night train takes you anyway.' },
  { id: 'saltmouth', name: 'Saltmouth', goal: 2.5e7 * 14, deep: 45, twist: 'Sea wind. Points catch it: they count three times. Windows count half.', arrive: 'Saltmouth gets rain, salt and herring. The wind here takes hold of anything with a corner.', left: 'The boats are white to the waterline. Somebody rings the harbour bell for you.' },
  { id: 'kessel', name: 'Kessel Halt', goal: 4e8 * 196, deep: 80, twist: 'Thin air. The more air in a flake, the more it is worth, up to four times. A solid one is worth half.', arrive: 'Two thousand metres up, with one platform. The snow line passed over Kessel Halt this year and did not stop.', left: 'They dig the train out with shovels. Nobody minds.' },
  { id: 'merrion', name: 'Merrion', goal: 8e8 * 2744, deep: 40, twist: 'City people only look up for something new. The bonus for being unlike the others counts twice.', arrive: 'Half a million people in Merrion, and all of them looking down.', left: 'The trams have stopped. The whole city is out in the street, looking up.' },
  { id: 'portsol', name: 'Port Sol', goal: 2e9 * 38416, deep: 25, twist: 'Warm air. Flakes melt to a quarter of their worth in a few minutes. Heavier flakes last longer.', arrive: 'The end of the line. There are lemons on the trees in Port Sol, and it has never snowed here.', left: '' },
];
const FAME = 14;                       // every town left behind multiplies everything by this

const PAPERS = {
  plain:  { name: 'White', note: 'Good for anything.' },
  tissue: { name: 'Tissue', note: 'Worth 1.7×, but thin necks tear much sooner.' },
  foil:   { name: 'Foil', note: 'Windows count 2.5×. Points count for nothing.' },
  news:   { name: 'Newsprint', note: 'Points and edge count 2×. Windows count for nothing.' },
};

/* ---------- shop (each town has its own) ---------- */
const SHOP = {
  win:   { name: 'Window glass', note: 'Each window is worth more.', base: 30, g: 1.8 },
  pt:    { name: 'Sharp points', note: 'Each point is worth more.', base: 30, g: 1.8 },
  edge:  { name: 'Clean edges', note: 'The cut edge is worth more.', base: 40, g: 1.8 },
  snip:  { name: 'One more snip', note: 'Every sheet can take another cut.', base: 250, g: 8, max: 6 },
  sky:   { name: 'More sky', note: 'Room for one more flake to keep falling.', base: 120, g: 4, max: 14 },
  stack: { name: 'Cut a thicker stack', note: 'Twice as many sheets under the scissors. Doubles every flake.', base: 4000, g: 26 },
};
const FOLDS = [2, 3, 4, 6, 8, 12];
const FOLD = {
  3: { name: 'Fold in sixths', note: '6 layers: every cut appears six times.', cost: 300, town: 0 },
  4: { name: 'Fold in eighths', note: '8 layers: every cut appears eight times.', cost: 8000, town: 0 },
  6: { name: 'Fold in twelfths', note: '12 layers, six arms, like the real thing.', cost: 6e3 * 14, town: 1 },
  8: { name: 'Fold in sixteenths', note: '16 layers. The wedge gets narrow.', cost: 1.2e4 * 196, town: 2 },
  12: { name: 'Fold in twenty-fourths', note: '24 layers. Mind your fingers.', cost: 3e4 * 2744, town: 3 },
};
const FOLDNAME = { 2: 'quarters', 3: 'sixths', 4: 'eighths', 6: 'twelfths', 8: 'sixteenths', 12: '24ths' };

/* ---------- workbox (ribbons, kept for the whole journey) ---------- */
const PERKS = {
  light:  { name: 'Window light', note: 'Shows the sheet unfolded while you cut.', cost: [2] },
  punch:  { name: 'Hole punch', note: 'Tap to punch a clean round hole. Two punches use one snip.', cost: [2] },
  arm:    { name: 'A good throw', note: 'A new flake brings down twice as much snow at once.', cost: [2] },
  rag:    { name: 'Rag paper', note: 'Necks can be half as thick before they tear.', cost: [3] },
  spare:  { name: 'Spare scissors', note: 'One more snip on every sheet, in every town.', cost: [3, 5, 8] },
  tissue: { name: 'Tissue paper', note: 'A new sheet: worth 1.7×, tears easily.', cost: [3] },
  pink:   { name: 'Pinking shears', note: 'Cuts a zigzag line, for much more edge.', cost: [3] },
  tall:   { name: 'Taller sky', note: 'Two more flakes in every sky.', cost: [3, 5] },
  mitten: { name: 'Mittens', note: 'Drifting flakes come twice as often and bring twice as much.', cost: [3] },
  foil:   { name: 'Foil', note: 'A new sheet: windows 2.5×, points nothing.', cost: [4] },
  news:   { name: 'Newsprint', note: 'A new sheet: points and edge 2×, windows nothing.', cost: [4] },
  door:   { name: 'Open door', note: 'One more person asks for a flake.', cost: [4] },
  night:  { name: 'Night shift', note: 'It snows at full strength while you are away.', cost: [3] },
  post:   { name: 'Postcards', note: 'All snow doubles.', cost: [5, 7, 9] },
};

/* ---------- wishes ---------- */
const WHO = ['The baker', 'The postwoman', 'A small boy', 'The organist', 'The night nurse', 'The stationmaster', 'Two sisters', 'The schoolteacher', 'A tired cat owner', 'The locksmith', 'The mayor', 'A girl with a sledge', 'The bookbinder', 'Somebody’s grandfather', 'The lamplighter', 'The florist'];
const WISH = {
  win:   { w: a => `${a} windows or more`, t: (f, a) => f.W >= a },
  winx:  { w: a => `Exactly ${a} windows`, t: (f, a) => f.W === a },
  pt:    { w: a => `${a} points or more`, t: (f, a) => f.P >= a },
  ptx:   { w: a => `Exactly ${a} points`, t: (f, a) => f.P === a },
  hollow:{ w: a => `A hole in the middle and at least ${a} points`, t: (f, a) => f.H && f.P >= a },
  air:   { w: () => 'More air than paper', t: f => f.A > .5 },
  rim:   { w: a => `An unbroken rim and at least ${a} windows`, t: (f, a) => !f.P && f.W >= a },
  few:   { w: a => a === 1 ? 'Made with a single snip, taking a fifth of the paper' : `Made with only ${a} snips, taking 40% of the paper`, t: (f, a) => f.S <= a && f.A >= (a === 1 ? .2 : .4) },
  tiny:  { w: () => 'A tiny one, less than half the sheet', t: f => f.R <= .5 },
  solid: { w: a => `No windows at all, but ${a} points`, t: (f, a) => !f.W && f.P >= a },
  same:  { w: a => `As many points as windows, ${a} or more`, t: (f, a) => f.W === f.P && f.W >= a },
  edge:  { w: a => `A long edge: ${a} or more`, t: (f, a) => f.L >= a },
  kind:  { w: a => `A ${KIND[a].name.toLowerCase()}`, t: (f, a) => f.kind === a },
};
function makeWish(S, rnd) {
  const n = S.folds[S.folds.length - 1], c = maxSnips(S), top = Math.min(n, 8), has = S.wishes.map(w => w.k);
  const o = [['win', 2 * top * Math.max(1, Math.floor(c * .5))], ['winx', n * (2 + Math.floor(rnd() * 3))], ['pt', 2 * n], ['ptx', n * (1 + Math.floor(rnd() * 2))], ['hollow', n], ['air', 0], ['rim', 2 * n], ['few', c > 4 && rnd() < .5 ? 2 : 1], ['tiny', 0], ['solid', 2 * n], ['same', 2 * top], ['edge', Math.round(2 + c * .35 + n * .15)]];
  const ks = KINDS.filter(k => S.kinds[k.id] && k.id !== 'plate'); if (ks.length) o.push(['kind', ks[Math.floor(rnd() * ks.length)].id]);
  const p = o.filter(x => !has.includes(x[0]) && !(x[0] === 'solid' && S.town < 0)); const pick = p[Math.floor(rnd() * p.length)];
  let who; do who = Math.floor(rnd() * WHO.length); while (S.wishes.some(w => w.who === who));
  return { k: pick[0], a: pick[1], who, r: ['same', 'winx', 'ptx', 'solid'].includes(pick[0]) ? 2 : 1 };
}
const wishText = w => WISH[w.k].w(w.a);

/* ---------- state ---------- */
function fresh() {
  return { v: 1, town: 0, snow: 0, total: 0, lv: {}, folds: [2], n: 2, paper: 'plain', ribbons: 0, perks: {}, kinds: {}, sky: [], book: [], seq: 0, wishes: [], wishT: 1e9, time: 0, townT: 0, done: false, over: false, stats: { cuts: 0, wishes: 0, best: 0, caught: 0, fallen: 0 }, last: 0 };
}
const lvl = (S, id) => S.lv[id] || 0, perk = (S, id) => S.perks[id] || 0;
const maxSnips = S => 3 + lvl(S, 'snip') + perk(S, 'spare');
const skyRoom = S => 4 + lvl(S, 'sky') + 2 * perk(S, 'tall');
const tearAt = (S, paper) => (perk(S, 'rag') ? 1.2 : 2.4) * (paper === 'tissue' ? 2.6 : 1);
const cost = (S, id) => { const u = SHOP[id], l = lvl(S, id); return u.max && l >= u.max ? Infinity : Math.ceil(u.base * Math.pow(u.g, l) * Math.pow(FAME, S.town)); };
const nextFold = S => FOLDS.find(n => !S.folds.includes(n));
const lineX = l => (1 + l) * Math.pow(2, Math.floor(l / 10));
const kindX = (S, id) => KIND[id].x * (1 + .1 * Math.min(20, Math.max(0, (S.kinds[id] || 0) - 1)));
const found = S => Object.keys(S.kinds).length;
const globalX = S => Math.pow(2, lvl(S, 'stack')) * Math.pow(FAME, S.town) * Math.pow(2, perk(S, 'post')) * Math.pow(1.1, found(S));
const novelX = (S, f) => { const v = clamp(1.6 - (f.sim - .55) * 3.8, .15, 1.6); return S.town === 3 ? v * v : v; };
const airX = (S, f) => S.town === 2 ? .5 + 3.5 * clamp(f.A / .8, 0, 1) : 1;
function parts(S, f) {
  const wi = f.W * lineX(lvl(S, 'win')) * (f.pp === 'foil' ? 2.5 : f.pp === 'news' ? 0 : 1) * (S.town === 1 ? .5 : 1);
  const pt = f.P * lineX(lvl(S, 'pt')) * (f.pp === 'news' ? 2 : f.pp === 'foil' ? 0 : 1) * (S.town === 1 ? 3 : 1);
  const ed = Math.max(0, f.L - 1) * 6 * lineX(lvl(S, 'edge')) * (f.pp === 'news' ? 2 : 1);
  return { wi, pt, ed, sum: wi + pt + ed + 1, kind: kindX(S, f.kind), nov: novelX(S, f), air: airX(S, f), paper: f.pp === 'tissue' ? 1.7 : 1, all: globalX(S) * .05 };
}
function worth(S, f) { const p = parts(S, f); return p.sum * p.kind * p.nov * p.air * p.paper * p.all; }
const meltX = (S, f) => S.town === 4 && !S.over ? .25 + .75 * Math.exp(-(f.age || 0) / (150 + 450 * (1 - f.A))) : 1;
const varietyX = fs => 1 + .12 * Math.max(0, new Set(fs.map(f => f.kind)).size - 1);
function rateOf(S, fs) { let r = 0; for (const f of fs) r += worth(S, f) * meltX(S, f); return r * varietyX(fs); }
const skyFlakes = S => S.sky.map(id => S.book.find(f => f.id === id)).filter(Boolean);
const rate = S => rateOf(S, skyFlakes(S));

/* ---------- actions ---------- */
function judge(S, n, m, snips, paper) {    // everything about a finished flake except its place in the sky
  const f = read(n, m); f.S = snips; f.pp = paper; f.pic = portrait(n, m); f.mus = tune(n, m); f.kind = kindOf(f);
  f.sim = 0; f.twin = 0;
  for (const b of S.book) { const s = alike(f.pic, b.pic, b.n === n); if (s > f.sim) { f.sim = +s.toFixed(3); f.twin = b.id; } }
  
  return f;
}
const BOOK = 600;
function hang(S, f) {                      // put it up; returns what happened
  f.id = ++S.seq; f.town = S.town; f.age = 0;
  const first = !S.kinds[f.kind], ev = { first, granted: [], out: 0, up: false };
  if (first || f.sim < .8) S.kinds[f.kind] = (S.kinds[f.kind] || 0) + 1;
  S.book.push(f); S.stats.cuts++;
  const v = worth(S, f); ev.v = v; S.stats.best = Math.max(S.stats.best, v);
  const cur = skyFlakes(S);
  if (cur.length < skyRoom(S)) { S.sky.push(f.id); ev.up = true; }
  else { let best = rateOf(S, cur), bi = -1; for (let i = 0; i < cur.length; i++) { const t = cur.slice(); t[i] = f; const r = rateOf(S, t); if (r > best) { best = r; bi = i; } }
    if (bi >= 0) { ev.out = cur[bi].id; S.sky[S.sky.indexOf(ev.out)] = f.id; ev.up = true; } }
  ev.burst = v * 40 * (perk(S, 'arm') ? 2 : 1); gain(S, ev.burst);
  for (let i = S.wishes.length - 1; i >= 0; i--) { const w = S.wishes[i]; if (WISH[w.k].t(f, w.a) && f.sim < .97) { const g = rate(S) * 45; gain(S, g); S.ribbons += w.r; S.stats.wishes++; ev.granted.push({ w, g }); S.wishes.splice(i, 1); } }
  if (ev.granted.length) S.wishT = Math.min(S.wishT, 25);
  if (S.book.length > BOOK) { const i = S.book.findIndex(b => !S.sky.includes(b.id)); S.book.splice(i, 1); }
  if (S.seq === 2) S.wishT = 0;
  return ev;
}
function gain(S, x) { S.snow += x; S.total += x; S.stats.fallen += x; if (!S.done && S.total >= TOWNS[S.town].goal) S.done = true; }
const wishRoom = S => 3 + perk(S, 'door');
function step(S, dt, rnd = Math.random) {
  const fs = skyFlakes(S); gain(S, rateOf(S, fs) * dt); for (const f of fs) f.age = (f.age || 0) + dt;
  S.time += dt; S.townT += dt;
  if (S.wishes.length < wishRoom(S) && S.seq >= 2) { S.wishT -= dt; if (S.wishT <= 0) { S.wishes.push(makeWish(S, rnd)); S.wishT = S.stats.wishes < 1 && S.wishes.length < 2 ? 20 : 40; } }
}
function away(S, sec) { const t = Math.min(sec, 12 * 3600), r = rate(S) * (S.town === 4 ? .4 : 1) * (perk(S, 'night') ? 1 : .5); const g = r * t; gain(S, g); return g; }
function buy(S, id) { const c = cost(S, id); if (S.snow < c) return false; S.snow -= c; S.lv[id] = lvl(S, id) + 1; return true; }
function canFold(S) { const n = nextFold(S); return n && FOLD[n].town <= S.town ? n : 0; }
function buyFold(S) { const n = canFold(S); if (!n || S.snow < FOLD[n].cost) return false; S.snow -= FOLD[n].cost; S.folds.push(n); S.n = n; return true; }
function perkCost(S, id) { return PERKS[id].cost[perk(S, id)]; }
function buyPerk(S, id) { const c = perkCost(S, id); if (!c || S.ribbons < c) return false; S.ribbons -= c; S.perks[id] = perk(S, id) + 1; return true; }
function travel(S) {
  if (!S.done || S.town >= TOWNS.length - 1) return false;
  S.town++; S.snow = 0; S.total = 0; S.lv = {}; S.sky = []; S.done = false; S.townT = 0; S.ribbons += 3; S.wishes = []; S.wishT = 15; return true;
}
const progress = S => S.over ? 1 : clamp(Math.pow(S.total / TOWNS[S.town].goal, .4), 0, 1);

/* cuts are kept as short strings so a book of 600 fits in local storage */
const C = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function pack(p) { let o = ''; for (const v of p) { const q = clamp(Math.round((v + 1.5) * 1000), 0, 4095); o += C[q >> 6] + C[q & 63]; } return o; }
function unpack(s) { const p = []; for (let i = 0; i < s.length; i += 2) p.push((C.indexOf(s[i]) * 64 + C.indexOf(s[i + 1])) / 1000 - 1.5); return p; }
function recut(f) { let m = sheet(f.n); for (const c of f.cuts) { const r = snip(f.n, m, unpack(c), f.tr); if (r) m = r.m; } return m; }

const API = { G, shape, sheet, snip, pieces, read, portrait, alike, tune, KINDS, KIND, TOWNS, PAPERS, SHOP, FOLDS, FOLD, FOLDNAME, PERKS, WHO, WISH, wishText, FAME, fresh, lvl, perk, maxSnips, skyRoom, tearAt, cost, nextFold, canFold, kindX, found, globalX, parts, worth, meltX, varietyX, rate, skyFlakes, judge, hang, gain, step, away, buy, buyFold, perkCost, buyPerk, travel, progress, pack, unpack, recut, wishRoom, BOOK, clamp };
if (typeof module !== 'undefined') module.exports = API; else root.E = API;
})(typeof window === 'undefined' ? globalThis : window);
