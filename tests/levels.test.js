/* node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const HS = require('../src/generator.js');
require('../src/levels.js');

const levels = HS.LEVELS.map((spec) => HS.generate(spec));

test('스테이지가 100개다', () => assert.equal(levels.length, 100));

test('모든 스테이지는 부스터 없이 정답 순서대로 클리어된다', () => {
  levels.forEach((level, n) => {
    const g = new HS.Game(level);
    level.solution.forEach((i, step) => assert.ok(g.unscrew(i), `스테이지 ${n + 1}, ${step}번째 나사`));
    assert.equal(g.status, 'won', `스테이지 ${n + 1}`);
    assert.ok(g.gone.every(Boolean), `스테이지 ${n + 1}: 남은 부품`);
    assert.ok(g.slots.every((s) => s < 0), `스테이지 ${n + 1}: 임시 구멍에 남은 나사`);
    assert.ok(g.boxes.every((b) => !b), `스테이지 ${n + 1}: 덜 찬 상자`);
  });
});

test('색마다 나사 수가 상자 수의 3배다', () => {
  levels.forEach((level, n) => {
    for (let c = 0; c < HS.COLOR_COUNT; c++) {
      const screws = level.screws.filter((s) => s.color === c).length;
      const boxes = level.queue.filter((q) => q === c).length;
      assert.equal(screws, boxes * 3, `스테이지 ${n + 1}, 색 ${c}`);
    }
  });
});

test('임시 구멍이 비어 있으면 언제나 풀 수 있는 나사가 있다', () => {
  const rand = HS.rng(5);
  levels.forEach((level, n) => {
    for (let k = 0; k < 20; k++) {
      const g = new HS.Game(level);
      while (g.status === 'playing') {
        const open = g.available();
        assert.ok(open.length, `스테이지 ${n + 1}: 막힘`);
        g.unscrew(rand.pick(open));
      }
    }
  });
});

test('겹쳐 보이는 나사나 판이 없다', () => {
  levels.forEach((level, n) => {
    level.screws.forEach((a, i) => level.screws.forEach((b, j) => {
      if (j <= i || a.face !== b.face) return;
      const d = Math.hypot(...a.p.map((v, k) => v - b.p[k]));
      assert.ok(d >= HS.PLATE_T * 0.9, `스테이지 ${n + 1}: 나사 ${i}, ${j}`);
    }));
  });
});

test('자석과 되돌리기를 섞어 써도 상태가 어긋나지 않는다', () => {
  const rand = HS.rng(9);
  levels.forEach((level, n) => {
    const g = new HS.Game(level);
    g.addSlot(); g.addSlot();
    assert.equal(g.addSlot(), false);
    for (let guard = 0; g.status !== 'won' && guard < 1000; guard++) {
      const before = JSON.stringify(g.snapshot());
      const snap = g.snapshot();
      if (g.status === 'stuck' || rand() < 0.2) g.magnet(); else g.unscrew(rand.pick(g.available()));
      if (rand() < 0.2) { g.restore(snap); assert.equal(JSON.stringify(g.snapshot()), before); }
    }
    assert.equal(g.status, 'won', `스테이지 ${n + 1}`);
    assert.ok(g.boxes.every((b) => !b) && g.gone.every(Boolean));
  });
});
