/* index.html 하나로 합친 파일을 만든다:  node tools/build-single.js [출력 경로] */
'use strict';
const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(base, 'dist/hodu-screws.html'));
const read = (f) => fs.readFileSync(path.join(base, f), 'utf8');
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/, (_, f) => `<style>\n${read(f)}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${read(f).replace(/<\/script/gi, '<\\/script')}</script>`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(out, Math.round(html.length / 1024) + ' KB');
