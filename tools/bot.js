/* 난이도 측정용 봇: 사람이 보통 하는 방식(맞는 색 먼저, 없으면 다음 상자 색, 그것도 없으면 아무거나)으로 둔다. */
'use strict';
const HS = require('../src/generator.js');

function play(level, rand) {
  const g = new HS.Game(level);
  while (g.status === 'playing') {
    const open = g.available();
    const color = (i) => level.screws[i].color;
    let c = open.filter((i) => g.boxFor(color(i)) >= 0);
    if (!c.length) c = open.filter((i) => color(i) === g.nextColor());
    if (!c.length) {
      const held = g.slots.filter((s) => s >= 0).map(color);
      c = open.filter((i) => held.includes(color(i)));
    }
    if (!c.length) c = open;
    g.unscrew(rand.pick(c));
  }
  return g.status === 'won';
}

/** 봇이 실패하는 비율 0~1 */
exports.failRate = (level, games, seed) => {
  const rand = HS.rng(seed);
  let lost = 0;
  for (let k = 0; k < games; k++) if (!play(level, rand)) lost++;
  return lost / games;
};
