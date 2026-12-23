# No two alike

**Play it: https://ale4224.github.io/no-two-alike/**

An incremental game about cutting paper snowflakes. Fold a sheet, cut shapes out of it, unfold it. The snow that falls on the town is made of the flakes you cut, and a flake that looks like an earlier one is worth very little.

- Five towns to turn white, each with its own rule. The bots finish the journey in 30 to 90 minutes, and it has an ending.
- Every flake is read from the paper itself: windows, points, cut edge, air, and one of 17 patterns.
- Every flake is also a music-box disc and plays its own tune.

It is one HTML file with no dependencies. Open `dist/index.html`.

## Working on it

```
node tools/build.js      # inline src/ into dist/index.html
tools/balance.sh         # five bots play the whole game side by side (a few seconds)
```

`src/engine.js` holds every rule and number and touches no DOM, so the bots play the real game. `src/scene.js` paints the towns, `src/ui.js` is the cutting bench and panels, `src/audio.js` makes the sound.
