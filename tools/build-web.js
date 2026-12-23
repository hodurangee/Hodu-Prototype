/* 웹에 올리거나 앱에 넣을 파일만 모은다:  node tools/build-web.js  →  dist/web */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const base = path.join(__dirname, '..'), out = path.join(base, 'dist/web');

const list = (dir) => fs.readdirSync(path.join(base, dir)).sort().map((f) => dir + '/' + f);
const files = ['index.html', 'manifest.webmanifest', ...['css', 'src', 'vendor', 'icons'].flatMap(list)];
fs.rmSync(out, { recursive: true, force: true });
const hash = crypto.createHash('sha256');
files.forEach((f) => {
  const data = fs.readFileSync(path.join(base, f));
  hash.update(f).update(data);
  fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true });
  fs.writeFileSync(path.join(out, f), data);
});
const sw = fs.readFileSync(path.join(base, 'sw.js'), 'utf8')
  .replace("VERSION = 'dev'", `VERSION = '${hash.digest('hex').slice(0, 12)}'`)
  .replace('FILES = []', 'FILES = ' + JSON.stringify(['./', ...files]));
fs.writeFileSync(path.join(out, 'sw.js'), sw);
console.log(`dist/web: 파일 ${files.length + 1}개`);
