/* A bot with scissors. node tools/sim.js [secondsPerFlake] [candidates] [seed] [-v] */
const E = require('../src/engine.js');
const [spf = 22, cand = 3, seed = 1] = process.argv.slice(2).filter(a => a[0] !== '-').map(Number), V = process.argv.includes('-v');
let s = seed * 7919; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296, s / 4294967296);
const pick = a => a[Math.floor(rnd() * a.length)];
function randCut(n) {                    // roughly what people draw
  const h = Math.PI / n / 2, at = (r, a) => [r * Math.sin(a), r * Math.cos(a)], k = rnd(), q = pick([-1, 1]);
  const blob = (r, a, sz) => { const o = [], c = at(r, a); for (let i = 0; i < 10; i++) { const t = i / 10 * 6.283, z = sz * (.7 + rnd() * .5); o.push(c[0] + z * Math.cos(t) * .8, c[1] + z * Math.sin(t)); } return o; };
  if (k < .28) { const a = (rnd() * 2 - 1) * h * .8, w = h * (.15 + rnd() * .35), d = .15 + rnd() * .6; return [...at(1.1, a - w), ...at(1 - d, a), ...at(1.1, a + w)]; }
  if (k < .55) { const r = .3 + rnd() * .55, l = .05 + rnd() * .13, w = Math.min(h * .7, .12 + rnd() * .3); return [...at(r - l, q * h * 1.05), ...at(r, q * (h - w)), ...at(r + l, q * h * 1.05), ...at(r, q * h * 1.6)]; }
  if (k < .85) { const r = .35 + rnd() * .5; return blob(r, (rnd() * 2 - 1) * h * .55, Math.min(.03 + rnd() * .09, r * h * .6)); }
  if (k < .95) { const r = .08 + rnd() * .3; return [...at(r, -h * 1.1), ...at(r * (.6 + rnd() * .5), 0), ...at(r, h * 1.1), 0, -.1]; }
  const r = .5 + rnd() * .4; return [...at(r, -h * 1.1), ...at(r + .1, 0), ...at(r, h * 1.1), ...at(1.6, h * 1.3), ...at(1.6, -h * 1.3)];
}
function make(S, n, pp) { let m = E.sheet(n), c = 0; const N = E.maxSnips(S) + (rnd() < .1 ? -1 : 0), tr = E.tearAt(S, pp); for (let g = 0; g < N * 3 && c < N; g++) { const r = E.snip(n, m, randCut(n), tr); if (r && r.removed && r.lost < 1500) { m = r.m; c++; } } return E.judge(S, n, m, c, pp); }
const S = E.fresh(); let t = 0, next = 14; const log = [], order = ['light', 'spare', 'arm', 'rag', 'post', 'tall', 'spare', 'post', 'post', 'spare', 'tall', 'door', 'mitten']; const sims = [], kinds = {};
const fmt = x => x < 1e4 ? x.toFixed(1) : x.toExponential(1);
while (t < 6 * 3600) {
  E.step(S, 1, rnd); t++;
  if (t % 3 === 0) for (let g = 0; g < 12; g++) {   // buy whatever pays back soonest
    if (E.canFold(S) && S.snow >= E.FOLD[E.canFold(S)].cost) { E.buyFold(S); if (V) console.log('   fold', S.n, (S.townT / 60).toFixed(1)); continue; }
    const r0 = E.rate(S); let b = null;
    for (const id in E.SHOP) { const c = E.cost(S, id); if (c > S.snow) continue; S.lv[id] = E.lvl(S, id) + 1; let g1 = E.rate(S) - r0; S.lv[id]--; if (id === 'snip') g1 = r0 * .3; if (id === 'sky') g1 = r0 / (S.sky.length || 1) * .9; const v = g1 / c; if (!b || v > b[1]) b = [id, v]; }
    if (!b) break; E.buy(S, b[0]);
  }
  while (order.length && S.ribbons >= (E.perkCost(S, order[0]) || 99)) E.buyPerk(S, order.shift());
  if (t >= next) { let best = null, bv = -1; const pp = 'plain';
    for (let i = 0; i < cand; i++) { const n = rnd() < .75 ? S.folds[S.folds.length - 1] : pick(S.folds), f = make(S, n, pp); let v = E.worth(S, f); for (const w of S.wishes) if (E.WISH[w.k].t({ ...f }, w.a)) v *= 3; if (v > bv) { bv = v; best = f; } }
    E.hang(S, best); sims.push(best.sim); kinds[best.kind] = (kinds[best.kind] || 0) + 1; next = t + spf + E.maxSnips(S) * 2; }
  if (S.done) { log.push(`${E.TOWNS[S.town].name} ${(S.townT / 60).toFixed(1)}m (cuts ${S.stats.cuts}, ribbons ${S.stats.wishes}, snips ${E.maxSnips(S)}, sky ${S.sky.length}/${E.skyRoom(S)}, lv ${S.lv.win || 0}/${S.lv.pt || 0}/${S.lv.edge || 0}/${S.lv.stack || 0})`); if (!E.travel(S)) break; }
}
sims.sort((a, b) => a - b); const qn = p => sims[Math.floor(sims.length * p)].toFixed(2);
console.log(`spf ${spf} cand ${cand} seed ${seed}: ${(t / 60).toFixed(0)} min\n  ` + log.join('\n  ') + (S.done ? '' : `\n  STUCK in ${E.TOWNS[S.town].name} at ${fmt(S.total)}`) + `\n  sim q10 ${qn(.1)} q50 ${qn(.5)} q90 ${qn(.9)}  kinds ${JSON.stringify(kinds)}`);
