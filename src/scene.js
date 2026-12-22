/* The paper theatre: sky, town, and the snow, which is made of your own flakes. */
const Scene = (() => {
  const LOOK = {
    hollin:    { sky: ['#1c2350', '#4c4f93', '#c98a9c', '#f3bd9c'], far: '#5b5c9b', mid: '#35396f', near: '#1f2350', roof: ['#6d4a7d', '#7a3f5c', '#46508f'], ground: ['#4a4d89', '#2e3265', '#191c42'], lamp: '#ffd57c' },
    saltmouth: { sky: ['#0f2a3f', '#28596f', '#7fa8a6', '#e2c9a0'], far: '#4d8089', mid: '#23505f', near: '#123141', roof: ['#a5533f', '#3a7480', '#7c3a3a'], ground: ['#3a6e7a', '#1c4554', '#0e2836'], lamp: '#ffd98a' },
    kessel:    { sky: ['#191746', '#43378a', '#9a6bb4', '#f0a9a6'], far: '#8480c4', mid: '#4a458f', near: '#25235a', roof: ['#5c3b6e', '#6f3f52', '#3d437f'], ground: ['#6a66ac', '#3a367a', '#1b1a48'], lamp: '#ffcf70' },
    merrion:   { sky: ['#141733', '#33375f', '#7c6a80', '#dba37c'], far: '#5a5c80', mid: '#34375c', near: '#1b1d3c', roof: ['#454a74', '#5b4a63', '#394066'], ground: ['#43466a', '#2a2d50', '#151731'], lamp: '#ffdb86' },
    portsol:   { sky: ['#1b2a5e', '#5a5da6', '#e07f7a', '#ffc979'], far: '#a56a8b', mid: '#b2596b', near: '#5e2f58', roof: ['#e09a63', '#c96a56', '#8a4a72'], ground: ['#a9647c', '#7a3e60', '#3e2148'], lamp: '#ffe59b' },
  };
  const SNOW = '#f4f7ff';
  let cv, cx, W = 0, H = 0, dpr = 1, look, town = 0, p = 0, painted = -1, back, layers = [], slot = { y: 0, h: 0 }, sprites = [], flakes = [], want = 0, smoke = [], wind = 0, mouse = { x: -999, y: 0, vx: 0 }, calm = false;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w * dpr); c.height = Math.max(1, h * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); return [c, x]; };
  const rng = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
  const poly = (...a) => { const q = new Path2D(); q.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) q.lineTo(a[i], a[i + 1]); q.closePath(); return q; };
  function part(x, path, col, t) {        // a piece of card with t pixels of snow lying on its upper edges
    if (t < .4) { x.fillStyle = col; x.fill(path); return; }
    x.fillStyle = SNOW; x.fill(path); x.save(); x.clip(path); x.translate(0, t); x.fillStyle = col; x.fill(path); x.restore();
  }
  const shade = (c, k) => { const n = c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number); return `rgb(${n.map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')})`; };

  function panes(x, r, x0, y0, w, h, cols, rows, arch) {
    const pw = w / (cols * 2 + 1), ph = h / (rows * 2 + .6);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const lit = r() < .22 + .68 * p; x.fillStyle = lit ? look.lamp : 'rgba(8,8,34,.42)'; const a = x0 + pw * (1 + 2 * i), b = y0 + ph * (.8 + 2 * j); x.beginPath(); if (arch) { x.moveTo(a, b + ph); x.lineTo(a, b + pw / 2); x.arc(a + pw / 2, b + pw / 2, pw / 2, Math.PI, 0); x.lineTo(a + pw, b + ph); } else x.rect(a, b, pw, ph); x.fill(); }
  }
  function house(x, r, X, base, w, h, kind, col, t, chim) {
    const rh = kind === 'steep' ? w * .85 : kind === 'flat' ? h * .07 : kind === 'dome' ? w * .5 : w * .5, roof = look.roof[Math.floor(r() * look.roof.length)], y = base - h;
    if (chim) { const c = X + w * (.2 + r() * .15), cw = w * .12, cy = y - rh * .85; part(x, poly(c, cy, c + cw, cy, c + cw, y, c, y), shade(roof, .75), t * .7); smoke.push({ x: c + cw / 2, y: cy }); }
    x.fillStyle = col; x.fillRect(X, y - 1, w, h + 2);
    const cols = Math.max(1, Math.round(w / 26)), rows = Math.max(1, Math.round(h / 34)); panes(x, r, X, y, w, h * .96, cols, rows, kind === 'dome');
    const o = w * .07; let q;
    if (kind === 'flat') q = poly(X - o * .5, y - rh, X + w + o * .5, y - rh, X + w + o * .5, y + 1, X - o * .5, y + 1);
    else if (kind === 'dome') { q = new Path2D(); q.moveTo(X, y + 1); q.arc(X + w / 2, y + 1, w / 2, Math.PI, 0); q.closePath(); }
    else if (kind === 'step') { const s = w / 7; const a = []; for (let i = 0; i < 4; i++) a.push(X + s * i, y - s * i * 1.05, X + s * i, y - s * (i + 1) * 1.05); for (let i = 3; i >= 0; i--) a.push(X + w - s * i, y - s * (i + 1) * 1.05, X + w - s * i, y - s * i * 1.05); q = poly(...a); }
    else q = poly(X - o, y + 2, X + w / 2, y - rh, X + w + o, y + 2);
    part(x, q, roof, t);
  }
  function pine(x, X, base, h, col, t) { x.fillStyle = shade(col, .7); x.fillRect(X - h * .03, base - h * .15, h * .06, h * .16); for (let i = 0; i < 3; i++) { const y = base - h * (.1 + i * .27), w = h * (.3 - i * .07), q = h * .4; part(x, poly(X - w, y, X, y - q, X + w, y), col, t * .8); } }
  function palm(x, X, base, h, col, t, r) {
    const l = (r() - .5) * h * .3, tx = X + l, ty = base - h; x.strokeStyle = col; x.lineCap = 'round'; x.lineWidth = h * .055; x.beginPath(); x.moveTo(X, base); x.quadraticCurveTo(X, base - h * .5, tx, ty); x.stroke();
    for (let i = 0; i < 7; i++) { const a = -Math.PI * (.02 + i / 6 * .96), L = h * .42, ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * .45 + L * .35; for (const [c, dy, lw] of [[col, 0, .07], t > .5 ? [SNOW, -t * .35, .015 + t * .0016] : 0].filter(Boolean)) { x.strokeStyle = c; x.lineWidth = h * lw; x.beginPath(); x.moveTo(tx, ty + dy); x.quadraticCurveTo(tx + Math.cos(a) * L * .6, ty + Math.sin(a) * L * .6 + dy, ex, ey + dy); x.stroke(); } }
  }
  function hill(x, y, amp, seed, col, t, wd, bot) { const q = new Path2D(); q.moveTo(-20, bot); for (let i = -20; i <= wd + 20; i += 12) q.lineTo(i, y + Math.sin(i / 170 + seed) * amp + Math.sin(i / 67 + seed * 2) * amp * .35); q.lineTo(wd + 20, bot); q.closePath(); part(x, q, col, t); }
  function person(x, X, base, h, coat) { x.fillStyle = coat; x.fill(poly(X - h * .2, base, X, base - h * .72, X + h * .2, base)); x.fillStyle = '#ffd9bd'; x.beginPath(); x.arc(X, base - h * .76, h * .14, 0, 7); x.fill(); x.fillStyle = coat; x.beginPath(); x.arc(X, base - h * .8, h * .15, Math.PI, 0); x.fill(); x.fillStyle = SNOW; x.beginPath(); x.arc(X, base - h * .97, h * .05, 0, 7); x.fill(); }
  function snowman(x, X, base, h) { x.fillStyle = SNOW; for (const [y, r] of [[.24, .27], [.62, .19]]) { x.beginPath(); x.arc(X, base - h * y, h * r, 0, 7); x.fill(); } x.fillStyle = '#e5483a'; x.fill(poly(X, base - h * .63, X + h * .24, base - h * .59, X, base - h * .56)); x.fillStyle = '#171a3c'; x.fillRect(X - h * .15, base - h * .86, h * .3, h * .05); x.fillRect(X - h * .1, base - h * 1.04, h * .2, h * .2); }

  function paint() {
    painted = p; smoke = []; look = LOOK[E.TOWNS[town].id]; const id = E.TOWNS[town].id, r = rng(town * 991 + 7), h = slot.h, base = slot.y + h, u = Math.min(1.25, h / 260), dense = W;
    let g; [back, g] = mk(W, H);
    const gr = g.createLinearGradient(0, 0, 0, base); look.sky.forEach((c, i) => gr.addColorStop([0, .42, .8, 1][i], c)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${.1 + r() * .4})`; const s = r() * 1.5 + .4; g.fillRect(r() * W, r() * base * .5, s, s); }
    const mr = Math.min(W * .7, 560), mg = g.createRadialGradient(W * .5, slot.y * .5, 0, W * .5, slot.y * .5, mr); // moonlight behind the paper
    mg.addColorStop(0, 'rgba(200,210,255,.3)'); mg.addColorStop(1, 'rgba(200,210,255,0)'); g.fillStyle = mg; g.fillRect(0, 0, W, base);
    layers = [];
    const layer = f => { const [c, x] = mk(W, h + 180); x.translate(0, 180 - slot.y); f(x); const [d, y] = mk(W, h + 180); y.shadowColor = 'rgba(9,9,40,.5)'; y.shadowBlur = 16 * dpr; y.shadowOffsetY = 3 * dpr; y.drawImage(c, 0, 0, W, h + 180); layers.push(d); };
    const T = p * 15 * u, bot = H + 40;
    const row = (x, y, sz, gap, col, t, kinds, chim) => { let X = -20 - r() * 30; while (X < dense + 20) { const w = sz * (.75 + r() * .6), hh = sz * (.8 + r() * .75) * (kinds.tall || 1); house(x, r, X, y, w, hh, kinds.k[Math.floor(r() * kinds.k.length)], shade(col, .9 + r() * .25), t, r() < chim); X += w + gap * r(); if (r() < (kinds.gapP || .12)) X += sz * .7; } };
    if (id === 'hollin') {
      layer(x => { hill(x, base - h * .62, h * .09, 2, look.far, T * 1.2, W, bot); for (let i = 0; i < W / 34; i++) pine(x, r() * W, base - h * .55 + r() * 8, 40 * u + r() * 34 * u, shade(look.far, .86), T * .5); });
      layer(x => { const Y = base - h * .3, X = W * .5 + Math.min(250, W * .24), w = 46 * u; row(x, Y, 52 * u, 16, look.mid, T * .8, { k: ['gable', 'steep'] }, .5); x.fillStyle = shade(look.mid, 1.15); x.fillRect(X, Y - 150 * u, w, 152 * u); panes(x, r, X, Y - 148 * u, w, 120 * u, 1, 3, true); part(x, poly(X - 5, Y - 149 * u, X + w / 2, Y - 238 * u, X + w + 5, Y - 149 * u), look.roof[1], T); x.fillStyle = look.lamp; x.fillRect(X + w / 2 - 1.2, Y - 254 * u, 2.4, 17 * u); x.fillRect(X + w / 2 - 5, Y - 249 * u, 10, 2.4); hill(x, Y - 4, h * .02, 1, look.ground[1], T * 1.1, W, bot); });
      layer(x => { const Y = base - h * .1; row(x, Y, 82 * u, 70, look.near, T * 1.15, { k: ['gable', 'steep'], gapP: .5 }, .7); for (let i = 0; i < W / 190; i++) pine(x, r() * W, Y + 4, 80 * u + r() * 46 * u, '#1d3a4e', T); hill(x, Y - 2, h * .025, 4, look.ground[2], T * 1.7, W, bot); folk(x, Y); });
    } else if (id === 'saltmouth') {
      layer(x => { hill(x, base - h * .5, h * .06, 1, look.far, T, W, bot); const X = W * .5 - Math.min(280, W * .26), Y = base - h * .48, q = 26 * u, t = 175 * u; x.fillStyle = '#e8e4da'; x.fill(poly(X - q, Y, X - q * .62, Y - t, X + q * .62, Y - t, X + q, Y)); x.fillStyle = '#c84a3d'; for (let i = 0; i < 3; i++) { const a = .12 + i * .3, b = a + .15, f = v => q * (1 - .38 * v); x.fill(poly(X - f(a), Y - t * a, X - f(b), Y - t * b, X + f(b), Y - t * b, X + f(a), Y - t * a)); } x.fillStyle = look.lamp; x.fillRect(X - q * .5, Y - t - 20 * u, q, 21 * u); part(x, poly(X - q * .75, Y - t - 19 * u, X, Y - t - 42 * u, X + q * .75, Y - t - 19 * u), '#8f3a35', T); });
      layer(x => { const Y = base - h * .27; row(x, Y, 48 * u, 2, look.mid, T * .8, { k: ['step', 'steep', 'gable'], tall: 1.35, gapP: .06 }, .4); x.fillStyle = look.ground[1]; x.fillRect(0, Y - 2, W, 400); part(x, poly(-5, Y - 3, W + 5, Y - 3, W + 5, Y + 9, -5, Y + 9), shade(look.mid, .7), T * .7); });
      layer(x => { const Y = base - h * .08; for (let i = 0; i < Math.max(2, W / 260); i++) { const X = (i + .2 + r() * .5) * 260, L = 74 * u + r() * 44 * u, c = ['#c84a3d', '#e0a84f', '#4f94a0'][i % 3]; x.strokeStyle = shade(look.near, .8); x.lineWidth = 3; x.beginPath(); x.moveTo(X, Y - 14); x.lineTo(X, Y - L * 1.35); x.moveTo(X, Y - L * 1.2); x.lineTo(X + L * .42, Y - 22 * u); x.moveTo(X, Y - L * .95); x.lineTo(X - L * .36, Y - 22 * u); x.stroke(); part(x, poly(X - L * .5, Y - 26 * u, X + L * .55, Y - 28 * u, X + L * .4, Y + 4, X - L * .38, Y + 4), c, T * .8); part(x, poly(X - L * .3, Y - 44 * u, X - L * .02, Y - 44 * u, X, Y - 26 * u, X - L * .32, Y - 26 * u), '#e8e4da', T * .8); } x.fillStyle = look.ground[2]; x.fillRect(0, Y - 3, W, 400); for (let i = 0; i < W / 26; i++) { x.fillStyle = 'rgba(160,215,220,.16)'; x.fillRect(r() * W, Y + 3 + r() * (H - Y), 14 + r() * 26, 1.6); } if (p > .15) { for (let i = 0; i < W / 42; i++) { x.fillStyle = SNOW; x.globalAlpha = Math.min(1, p * 1.2); x.beginPath(); x.ellipse(r() * W, Y + 9 + r() * (H - Y - 6), (12 + r() * 26) * p, 3 + r() * 2.5, 0, 0, 7); x.fill(); } x.globalAlpha = 1; } });
    } else if (id === 'kessel') {
      layer(x => { for (let i = 0; i < W / 230 + 1; i++) { const X = i * 230 + r() * 90 - 40, w = 190 + r() * 130, t = h * (.95 + r() * .35), y = base - h * .3, q = poly(X - w, y + 60, X - w * .35, y - t * .55, X, y - t, X + w * .3, y - t * .62, X + w, y + 60); part(x, q, shade(look.far, .85 + r() * .2), 14 + T * 3); } });
      layer(x => { const Y = base - h * .22, top = Y - 92 * u, sp = 58 * u, q = new Path2D(); q.rect(-10, top, W + 20, 96 * u); for (let X = -r() * sp; X < W + sp; X += sp) { q.moveTo(X + sp * .14, Y + 5); q.lineTo(X + sp * .14, top + 14 * u + sp * .36); q.arc(X + sp * .5, top + 14 * u + sp * .36, sp * .36, Math.PI, 0); q.lineTo(X + sp * .86, Y + 5); q.closePath(); } x.fillStyle = shade(look.mid, 1.12); x.fill(q, 'evenodd'); part(x, poly(-5, top - 5, W + 5, top - 5, W + 5, top + 4, -5, top + 4), shade(look.mid, .8), T * .5);
        let X = W * .5 - 150 * u; for (let i = 0; i < 4; i++) { const w = i ? 66 * u : 58 * u; part(x, poly(X, top - 31 * u, X + w, top - 31 * u, X + w, top - 7, X, top - 7), i ? '#a83f45' : '#262650', T * .6); x.fillStyle = look.lamp; for (let j = 0; j < (i ? 4 : 1); j++) x.fillRect(X + w * (.12 + j * .21), top - 24 * u, w * .13, 8 * u); if (!i) { x.fillStyle = '#262650'; x.fillRect(X + 9 * u, top - 43 * u, 9 * u, 14 * u); smoke.push({ x: X + 13 * u, y: top - 44 * u }); } X += w + 4; } });
      layer(x => { const Y = base - h * .1; row(x, Y, 86 * u, 120, look.near, T * 1.2, { k: ['gable'], gapP: .8 }, .8); for (let i = 0; i < W / 75; i++) pine(x, r() * W, Y + 5, 66 * u + r() * 70 * u, '#23305f', T); hill(x, Y - 2, h * .05, 3, look.ground[2], T * 1.9, W, bot); folk(x, Y); });
    } else if (id === 'merrion') {
      layer(x => row(x, base - h * .2, 58 * u, 3, look.far, T * .5, { k: ['flat'], tall: 2.5, gapP: .03 }, 0));
      layer(x => { const Y = base - h * .16, X = W * .5 + Math.min(230, W * .2); row(x, Y, 66 * u, 6, look.mid, T * .8, { k: ['flat', 'flat', 'gable'], tall: 1.75, gapP: .06 }, .3); house(x, r, X, Y, 124 * u, 88 * u, 'dome', shade(look.mid, 1.35), T * 1.2); x.fillStyle = look.lamp; x.fillRect(X + 61 * u, Y - 172 * u, 2.5, 24 * u); for (let i = 0; i < W / 330; i++) { const q = 60 + i * 330 + r() * 120, y = Y - 150 * u; x.strokeStyle = shade(look.mid, .6); x.lineWidth = 2.5; for (const o of [-11, 0, 11]) { x.beginPath(); x.moveTo(q + o * u, y); x.lineTo(q + o * 1.2 * u, y + 60 * u); x.stroke(); } x.fillStyle = shade(look.mid, .75); x.fillRect(q - 14 * u, y - 26 * u, 28 * u, 28 * u); part(x, poly(q - 17 * u, y - 25 * u, q, y - 42 * u, q + 17 * u, y - 25 * u), shade(look.mid, .6), T * .8); } });
      layer(x => { const Y = base - h * .1; for (let i = 0; i < W / 170; i++) { const X = 40 + i * 170 + r() * 40; x.strokeStyle = shade(look.near, .8); x.lineWidth = 4 * u; x.beginPath(); x.moveTo(X, Y); x.lineTo(X, Y - 78 * u); x.stroke(); const g2 = x.createRadialGradient(X, Y - 84 * u, 2, X, Y - 84 * u, 44 * u); g2.addColorStop(0, 'rgba(255,219,134,.55)'); g2.addColorStop(1, 'rgba(255,219,134,0)'); x.fillStyle = g2; x.fillRect(X - 50 * u, Y - 134 * u, 100 * u, 100 * u); x.fillStyle = look.lamp; x.beginPath(); x.arc(X, Y - 84 * u, 7 * u, 0, 7); x.fill(); part(x, poly(X - 10 * u, Y - 90 * u, X, Y - 99 * u, X + 10 * u, Y - 90 * u), look.near, T * .4); }
        const X = W * .5 - Math.min(330, W * .3), w = 150 * u; part(x, poly(X, Y - 58 * u, X + w, Y - 58 * u, X + w, Y - 8, X, Y - 8), '#c0433c', T); x.fillStyle = look.lamp; for (let i = 0; i < 6; i++) x.fillRect(X + w * (.05 + i * .157), Y - 46 * u, w * .11, 18 * u); x.fillStyle = '#11132c'; for (const o of [.2, .8]) { x.beginPath(); x.arc(X + w * o, Y - 6, 7 * u, 0, 7); x.fill(); } hill(x, Y - 2, 2, 3, look.ground[2], T * 1.6, W, bot); folk(x, Y); });
    } else {
      layer(x => { hill(x, base - h * .48, h * .13, 5, look.far, T * 1.1, W, bot); x.fillStyle = 'rgba(255,214,150,.5)'; x.fillRect(0, base - h * .36, W, 60); });
      layer(x => { const Y = base - h * .24; row(x, Y, 56 * u, 2, '#dba489', T * .8, { k: ['flat', 'flat', 'dome'], tall: 1.1, gapP: .08 }, 0); const X = W * .5 + Math.min(240, W * .22), w = 38 * u; x.fillStyle = '#e8b896'; x.fillRect(X, Y - 160 * u, w, 162 * u); panes(x, r, X, Y - 158 * u, w, 60 * u, 1, 1, true); const q = new Path2D(); q.moveTo(X - 3, Y - 159 * u); q.arc(X + w / 2, Y - 159 * u, w / 2 + 3, Math.PI, 0); q.closePath(); part(x, q, look.roof[1], T); hill(x, Y - 3, 3, 2, look.ground[1], T, W, bot); });
      layer(x => { const Y = base - h * .1; for (let i = 0; i < W / 130; i++) palm(x, r() * W, Y + 4, 96 * u + r() * 60 * u, i % 2 ? '#3a2350' : '#4a2a58', T, r); for (let i = 0; i < W / 240; i++) { const X = r() * W, s = 24 * u; const q = new Path2D(); q.arc(X, Y - 42 * u, s, 0, 7); x.fillStyle = '#3a2350'; x.fillRect(X - 2.5, Y - 30 * u, 5, 34 * u); part(x, q, '#3f4a52', T); x.fillStyle = '#ffd24a'; for (let j = 0; j < 5; j++) { x.beginPath(); x.ellipse(X + (r() - .5) * s * 1.4, Y - 40 * u + (r() - .3) * s, 3.6 * u, 2.7 * u, .6, 0, 7); x.fill(); } } hill(x, Y - 2, h * .02, 1, look.ground[2], T * 1.7, W, bot); folk(x, Y); });
    }
    function folk(x, Y) {
      const c = ['#e5483a', '#f0b04a', '#58a6a6', '#d9759a', '#7d8df0', '#e5483a', '#f0b04a', '#58a6a6'], wide = W > 700, a = wide ? 300 : 8, z = wide ? W - 640 : W - 16, n = Math.round(p * (wide ? 9 : 5));
      for (let i = 0; i < 9; i++) { const X = a + z * r(), s = (24 + r() * 11) * u; if (i < n) { person(x, X, Y + 7, s, c[i % 8]); if (i % 3 === 0) person(x, X + s * .5, Y + 8, s * .68, c[(i + 3) % 8]); } }
      if (p > .45) snowman(x, a + z * .3, Y + 9, 40 * u); if (p > .7) snowman(x, a + z * .78, Y + 9, 50 * u); if (p > .9) snowman(x, a + z * .55, Y + 10, 32 * u);
    }
  }
  function born(f, top) { f.z = .22 + Math.random() ** 1.6 * .78; f.x = Math.random() * (W + 80) - 40; f.y = top === 2 ? -30 - Math.random() * slot.y * .7 : top ? -30 - Math.random() * 60 : Math.random() * slot.y; f.r = Math.random() * 6.28; f.w = (Math.random() - .5) * 1.4; f.p = Math.random() * 6.28; f.k = .6 + Math.random() * 1.4; f.vx = 0; f.s = sprites.length ? sprites[Math.floor(Math.random() * sprites.length)] : null; f.land = slot.y + slot.h * (f.z < .45 ? .55 : f.z < .75 ? .8 : 1.02); return f; }
  let puff = 0;
  function frame(dt, t) {
    if (!W) return; if (painted < 0 || Math.abs(p - painted) > .012 || (p === 1 && painted !== 1)) paint();
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.drawImage(back, 0, 0, W, H);
    wind += (Math.sin(t * .13) * 12 + Math.sin(t * .041) * 16 - wind) * dt * .4; mouse.vx *= Math.exp(-dt * 4);
    const y0 = slot.y - 180, lh = slot.h + 180;
    const full = !flakes.length && want > 24; while (flakes.length < want && sprites.length) flakes.push(born({}, full ? 0 : 2)); if (flakes.length > want) flakes.length = want;
    const draw = (lo, hi) => { for (const f of flakes) { if (f.z < lo || f.z >= hi || !f.s) continue; const s = 5 + f.z * f.z * 27, c = Math.cos(f.p) * .72 + .28; cx.setTransform(dpr * Math.cos(f.r) * c, dpr * Math.sin(f.r) * c, -dpr * Math.sin(f.r), dpr * Math.cos(f.r), f.x * dpr, f.y * dpr); cx.globalAlpha = Math.min(1, (f.land - f.y) / 26, .45 + f.z * .55); if (cx.globalAlpha > 0) cx.drawImage(f.s, -s / 2, -s / 2, s, s); } cx.globalAlpha = 1; cx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    for (const f of flakes) { f.y += dt * (18 + 52 * f.z) * (calm ? .5 : 1); const d = Math.hypot(f.x - mouse.x, f.y - mouse.y); if (d < 130) f.vx += mouse.vx * (1 - d / 130) * dt * 7; f.vx *= Math.exp(-dt * 1.1); f.x += dt * (wind * f.z + Math.sin(t * f.k + f.p) * 9 + f.vx); f.r += f.w * dt; f.p += f.k * dt * .8; if (f.y > f.land || f.x < -90 || f.x > W + 90) born(f, true); }
    draw(0, .45); if (layers[0]) cx.drawImage(layers[0], 0, y0, W, lh); if (layers[1]) cx.drawImage(layers[1], 0, y0, W, lh);
    draw(.45, .75); if (layers[2]) cx.drawImage(layers[2], 0, y0, W, lh);
    cx.fillStyle = '#e9ecff'; for (let i = 0; i < smoke.length && i < 14; i++) { const s = smoke[i]; for (let j = 0; j < 4; j++) { const a = ((t * .16 + j / 4 + i * .37) % 1); cx.globalAlpha = .16 * (1 - a); cx.beginPath(); cx.arc(s.x + a * (wind * .8 + 8), s.y - a * 46, 3 + a * 9, 0, 7); cx.fill(); } } cx.globalAlpha = 1;
    draw(.75, 2);
  }
  function resize() { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; const r = document.getElementById('townslot').getBoundingClientRect(); slot = { y: r.top, h: r.height }; painted = -1; }
  return {
    init(c) { cv = c; cx = c.getContext('2d'); calm = matchMedia('(prefers-reduced-motion: reduce)').matches; resize(); addEventListener('pointermove', e => { mouse.vx += (e.clientX - mouse.x) * (mouse.x < -900 ? 0 : 1) * .9; mouse.vx = E.clamp(mouse.vx, -500, 500); mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true }); },
    resize, frame, set(t, pr) { if (t !== town) { town = t; painted = -1; flakes = []; } p = pr; },
    snow(s, n) { sprites = s; want = Math.round(n * (W < 700 ? .5 : 1) * (calm ? .4 : 1)); for (const f of flakes) if (!s.includes(f.s)) f.stale = 1; for (const f of flakes) if (f.stale && f.y > slot.y * .9) f.s = s[0] || null; },
    get size() { return { W, H, slot }; }, get look() { return look || LOOK.hollin; },
  };
})();
