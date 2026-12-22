/* Inlines src/ into dist/index.html, a single file that runs anywhere. */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), r = f => fs.readFileSync(path.join(root, 'src', f), 'utf8');
const icon = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-16 -16 32 32"><rect x="-16" y="-16" width="32" height="32" rx="6" fill="#171a3c"/><g fill="#fff">' + [0, 60, 120, 180, 240, 300].map(a => `<path transform="rotate(${a})" d="M0 0 L2 -5 L5 -8 L2 -9 L0 -14 L-2 -9 L-5 -8 L-2 -5Z"/>`).join('') + '</g></svg>');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>No two alike</title>
<meta name="description" content="An incremental game about cutting paper snowflakes. Fold, snip, unfold, and the snow that falls on the town is made of the flakes you cut.">
<link rel="icon" href="${icon}">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Londrina+Solid&family=Nunito+Sans:wght@400;700&display=swap">
<style>[hidden]{display:none!important}
${r('style.css')}</style>
</head>
<body>
${r('body.html')}${['engine', 'scene', 'audio', 'ui'].map(f => `<script>\n${r(f + '.js')}</script>\n`).join('')}</body>
</html>
`);
console.log('built', fs.statSync(path.join(root, 'dist/index.html')).size, 'bytes');
