/* Sound. Paper is filtered noise; every flake is a music-box disc. */
const Snd = (() => {
  let ac, out, mus, sfx, noise, on = { sfx: true, mus: true };
  const SCALES = [[0, 2, 4, 7, 9, 12, 14], [0, 3, 5, 7, 10, 12, 15], [0, 2, 6, 7, 9, 12, 14], [0, 4, 7, 9, 11, 14, 16], [0, 2, 3, 7, 8, 12, 14]], BASE = [62, 57, 64, 60, 59];
  let town = 0; const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } build(ac);
  }
  function build(a) {
    ac = a; const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 4; out = ac.createGain(); out.gain.value = .8; out.connect(c).connect(ac.destination);
    sfx = ac.createGain(); sfx.connect(out); mus = ac.createGain(); mus.connect(out);
    const d = ac.createDelay(1), f = ac.createGain(), l = ac.createBiquadFilter(); d.delayTime.value = .31; f.gain.value = .34; l.type = 'lowpass'; l.frequency.value = 2200; mus.connect(d); d.connect(l).connect(f).connect(d); const w = ac.createGain(); w.gain.value = .3; l.connect(w).connect(out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const b = noise.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; vol();
  }
  function vol() { if (!ac) return; sfx.gain.value = on.sfx ? 1 : 0; mus.gain.value = on.mus ? 1 : 0; }
  function rasp(t, len, f, q, g, type = 'bandpass', f2) { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + len); b.Q.value = q; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .006); v.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b).connect(v).connect(sfx); s.start(t, Math.random() * .6, len + .05); }
  function pin(m, t, g, dst = mus) { if (!ac) return; const v = ac.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .003); v.gain.exponentialRampToValueAtTime(.0005, t + 1.5); v.connect(dst); for (const [r, k] of [[1, 1], [3.01, .22], [5.6, .07]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = hz(m) * r; a.gain.value = k; o.connect(a).connect(v); o.start(t); o.stop(t + 1.6); } }
  const now = () => ac ? ac.currentTime : 0;
  function disc(m, g = .1, beat = .13, when = 0) {   // forward, then mirrored, like the paper
    if (!ac || !m) return 0; const sc = SCALES[town], b = BASE[town] + 12, seq = m.concat(m.slice().reverse()), t = now() + .02 + when;
    let n = 0; for (let r = 0; r < 2; r++) seq.forEach((v, i) => { for (let k = 0; k < 7; k++) if (v >> k & 1) { pin(b + sc[k], t + (r * 16 + i) * beat, g * (k > 4 ? .75 : 1)); n++; } });
    if (n) pin(b - 12, t + 32 * beat, g); return 33 * beat;
  }
  return {
    wake, build, disc, set town(t) { town = t; }, on, vol, get ready() { return !!ac && ac.state === 'running'; },
    snip() { const t = now(); rasp(t, .05, 5200, 1.6, 1.3); rasp(t + .045, .06, 3100, 1.8, 1.6); }, blade() { rasp(now(), .035, 4300 + Math.random() * 1500, 2.5, .3); },
    punch() { const t = now(); rasp(t, .05, 900, 1.5, .8); rasp(t + .05, .04, 3600, 3, .3); }, fallen() { rasp(now(), .35, 1500, .8, .12, 'bandpass', 500); },
    rip() { const t = now(); for (let i = 0; i < 6; i++) rasp(t + i * .025, .06, 2000 + i * 350, 1.5, .28); },
    unfold(n) { const t = now(); for (let i = 0; i < Math.min(8, n); i++) rasp(t + i * .1, .13, 1700 + i * 160, .9, .3, 'bandpass', 3300); }, fold() { rasp(now(), .22, 2600, .9, .22, 'bandpass', 1100); },
    tick(i) { pin(BASE[town] + SCALES[town][Math.min(6, i)] + 12, now(), .13, sfx); }, land(x) { const t = now(), b = BASE[town], s = SCALES[town]; [0, 2, 3, 5].slice(0, 2 + x).forEach((k, i) => pin(b + s[k] + 12, t + i * .05, .12, sfx)); pin(b - 12, t, .16, sfx); },
    buy() { const t = now(); pin(BASE[town] + 12, t, .08, sfx); pin(BASE[town] + 19, t + .06, .08, sfx); }, gift() { const t = now(); [0, 4, 7, 12, 16].forEach((k, i) => pin(BASE[town] + 12 + k, t + i * .08, .1, sfx)); }, no() { rasp(now(), .1, 300, 1, .4); },
  };
})();
