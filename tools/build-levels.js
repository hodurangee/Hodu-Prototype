/* src/levels.js를 다시 만든다:  node tools/build-levels.js
 * 스테이지마다 후보를 여러 개 만들고 목표 난이도(봇 실패율)에 가장 가까운 것을 고른다. */
'use strict';
const fs = require('fs');
const path = require('path');
const HS = require('../src/generator.js');
const { failRate } = require('./bot.js');

const STAGES = 100, CANDIDATES = 90;
const lerp = (a, b, t) => a + (b - a) * t;

// 모형 순서: 25종을 네 바퀴. 첫 바퀴는 단순한 모형부터, 나머지는 섞는다.
function modelOrder() {
  const rand = HS.rng(20261223);
  const all = HS.MODELS.map((_, i) => i);
  const order = all.slice().sort((a, b) => HS.MODELS[a].parts.length - HS.MODELS[b].parts.length || a - b);
  while (order.length < STAGES) {
    const lap = rand.shuffle(all.slice());
    if (order.slice(-6).some((m) => lap.slice(0, 6).includes(m))) continue; // 같은 모형이 금방 다시 나오지 않게
    order.push(...lap);
  }
  // 마지막 스테이지는 성
  const castle = HS.MODELS.findIndex((m) => m.id === 'castle');
  const at = order.lastIndexOf(castle);
  [order[STAGES - 1], order[at]] = [order[at], order[STAGES - 1]];
  return order;
}

function goal(n) { // n = 1..100
  const t = (n - 1) / (STAGES - 1);
  const breather = n > 10 && n % 5 === 1; // 다섯 판마다 한 번은 쉬어 가기
  let fail = n <= 8 ? 0 : lerp(0.02, 0.8, Math.pow((n - 8) / (STAGES - 8), 0.9));
  if (breather) fail *= 0.5;
  return {
    fail,
    screws: Math.round(n <= 10 ? lerp(9, 24, (n - 1) / 9) : lerp(26, 100, t)),
    layers: n <= 5 ? 1 : n <= 25 ? 2 : n <= 60 ? 3 : 4,
    colors: Math.min(10, 3 + Math.floor((n - 1) / 6)),
    ice: n < 21 ? 0 : n === 21 ? 2 : 1 + Math.floor((n - 21) / 16),
    locks: n < 36 ? 0 : 1 + Math.floor((n - 36) / 25),
    mystery: n < 51 ? 0 : 3 + Math.floor((n - 51) / 7),
  };
}

const order = modelOrder();
const levels = [];
for (let n = 1; n <= STAGES; n++) {
  const g = goal(n);
  let best = null;
  for (let k = 0; k < CANDIDATES; k++) {
    const r = HS.rng(n * 1000 + k);
    const spec = {
      model: order[n - 1], seed: n * 1000 + k,
      screws: Math.max(9, Math.round((g.screws * (0.9 + r() * 0.2)) / 3) * 3),
      layers: g.layers, colors: Math.max(3, g.colors - r.int(3)),
      chaos: +(g.fail * (0.4 + r() * 0.8)).toFixed(2), peak: Math.min(4, 1 + r.int(4)), reach: 1 + r.int(5),
      ice: g.ice, locks: g.locks, mystery: g.mystery,
    };
    const level = HS.generate(spec);
    if (!level) continue;
    const quick = failRate(level, 60, 7);
    const size = level.screws.length;
    const score = Math.abs(quick - g.fail) + 0.5 * Math.max(0, 1 - size / g.screws);
    if (!best || score < best.score) best = { score, spec, level };
  }
  if (!best) throw new Error('스테이지 ' + n + ' 생성 실패');
  best.spec.fail = +failRate(best.level, 400, 11).toFixed(2);
  levels.push(best.spec);
  console.log(String(n).padStart(3), HS.MODELS[best.spec.model].id.padEnd(11), 'screws', best.level.screws.length, 'parts', best.level.parts.length,
    'colors', new Set(best.level.queue).size, 'fail', best.spec.fail, 'goal', g.fail.toFixed(2));
}

const out = `/* 자동 생성 파일. 고치지 말고 "node tools/build-levels.js"로 다시 만드세요.
 * fail = 난이도 측정용 봇의 실패율 */
(function (root) {
  'use strict';
  const HS = (root.HS = root.HS || {});
  HS.LEVELS = [
${levels.map((l) => '    ' + JSON.stringify(l).replace(/"(\w+)":/g, '$1: ').replace(/,/g, ', ').replace('{', '{ ').replace('}', ' }') + ',').join('\n')}
  ];
  if (typeof module !== 'undefined') module.exports = HS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
`;
fs.writeFileSync(path.join(__dirname, '../src/levels.js'), out);
