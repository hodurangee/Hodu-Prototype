/*
 * 분해할 입체 모형 25종. 모두 직접 만든 디자인이다.
 * box(중심x, 바닥y, 중심z, 너비, 높이, 깊이, 색, 옵션)
 *   옵션 shape: 'box' | 'cylX' | 'cylY' | 'cylZ'   (원기둥은 축 방향의 평평한 면에만 판이 붙는다)
 *   옵션 bare : 판과 나사를 붙이지 않을 면. F앞 B뒤 L왼 R오른 T위
 *   옵션 deco : 부품과 함께 떨어지는 장식. ball / cube / cone
 */
(function (root) {
  'use strict';
  const HS = (root.HS = root.HS || {});

  const box = (x, y, z, w, h, d, color, opt) => ({
    c: [x, y + h / 2, z], s: [w, h, d], color, shape: 'box', bare: '', deco: [], ...(opt || {}),
  });
  const ball = (x, y, z, r, color) => ({ kind: 'ball', c: [x, y, z], s: [2 * r, 2 * r, 2 * r], color });
  const cube = (x, y, z, w, h, d, color) => ({ kind: 'cube', c: [x, y, z], s: [w, h, d], color });
  // sides 4 = 사각뿔 지붕, 큰 수 = 원뿔
  const cone = (x, y, z, r, h, color, sides) => ({ kind: 'cone', c: [x, y + h / 2, z], s: [2 * r, h, 2 * r], color, sides: sides || 20 });
  const eyes = (y, z, gap, r) => [
    ball(-gap, y, z, r, '#33302e'), ball(gap, y, z, r, '#33302e'),
  ];

  const W = '#f3ead9', WOOD = '#d9b48a', DARK = '#6b6f7c', SKY = '#b9d7ea', MINT = '#bfe0cd';
  const ROSE = '#efc3c0', SAND = '#ecd6a4', LILAC = '#d2c6e6', GREY = '#c6ccd6', CLAY = '#d99a7c', LEAF = '#a9cf9c';

  const models = [
    { id: 'crate', ko: '나무 상자', en: 'Crate', parts: [
      box(0, 0, 0, 3.4, 2.2, 3.4, WOOD), box(0, 2.2, 0, 2.6, 0.9, 2.6, SAND)] },
    { id: 'gift', ko: '선물 상자', en: 'Gift', parts: [
      box(0, 0, 0, 3.6, 2.4, 3.6, ROSE), box(0, 2.4, 0, 4, 0.9, 4, W),
      box(-0.8, 3.3, 0, 1.2, 1, 1.2, CLAY), box(0.8, 3.3, 0, 1.2, 1, 1.2, CLAY)] },
    { id: 'house', ko: '작은 집', en: 'Little house', parts: [
      box(0, 0, 0, 4, 2.6, 3.4, W), box(0, 2.6, 0, 4.6, 0.9, 4, CLAY),
      box(0, 3.5, 0, 3, 0.9, 2.8, CLAY), box(0, 4.4, 0, 1.4, 0.8, 1.6, CLAY),
      box(1.8, 3.5, 0.6, 0.55, 1.6, 0.9, GREY, { bare: 'LRFB' })] },
    { id: 'duck', ko: '오리', en: 'Duck', parts: [
      box(0, 0, 0, 2.8, 2, 4, SAND), box(0, 2, 0.8, 2.2, 2, 2.2, SAND, { bare: 'F', deco: eyes(3.4, 1.92, 0.6, 0.17) }),
      box(0, 2.25, 2.35, 1.4, 0.6, 0.9, CLAY, { bare: 'FLR' }), box(-1.75, 0.5, -0.3, 0.7, 1.2, 2.2, W),
      box(1.75, 0.5, -0.3, 0.7, 1.2, 2.2, W), box(0, 1.2, -2.4, 1.4, 1, 0.8, W)] },
    { id: 'car', ko: '자동차', en: 'Car', parts: [
      box(0, 0.6, 0, 2.6, 1.3, 5.2, SKY, { deco: [ball(-0.9, 1.2, 2.6, 0.2, '#fff3b8'), ball(0.9, 1.2, 2.6, 0.2, '#fff3b8')] }),
      box(0, 1.9, -0.4, 2.3, 1.3, 2.8, W),
      ...[[-1, 1.5], [1, 1.5], [-1, -1.5], [1, -1.5]].map(([s, z]) => box(s * 1.65, 0, z, 0.7, 1.5, 1.5, DARK, { shape: 'cylX' }))] },
    { id: 'robot', ko: '로봇', en: 'Robot', parts: [
      box(0, 1.6, 0, 2.6, 2.4, 1.8, MINT), box(0, 4, 0, 2, 1.5, 1.6, GREY, { bare: 'F', deco: [...eyes(4.85, 0.82, 0.5, 0.2), cube(0, 4.3, 0.82, 0.9, 0.12, 0.08, '#33302e')] }),
      box(-1.75, 1.9, 0, 0.9, 2, 1.2, SKY), box(1.75, 1.9, 0, 0.9, 2, 1.2, SKY),
      box(-0.7, 0, 0, 1, 1.6, 1.4, DARK), box(0.7, 0, 0, 1, 1.6, 1.4, DARK),
      box(0, 5.5, 0, 0.7, 0.6, 0.7, CLAY, { bare: 'FBLR' })] },
    { id: 'cake', ko: '케이크', en: 'Cake', parts: [
      box(0, 0, 0, 4.6, 1.5, 4.6, ROSE), box(0, 1.5, 0, 3.4, 1.3, 3.4, W), box(0, 2.8, 0, 2.2, 1.2, 2.2, ROSE, {
        deco: [cube(0, 4.35, 0, 0.22, 0.7, 0.22, '#8fb8de'), ball(0, 4.85, 0, 0.16, '#ffc75a')] })] },
    { id: 'rocket', ko: '로켓', en: 'Rocket', parts: [
      box(0, 0.6, 0, 2.2, 2.2, 2.2, W), box(0, 2.8, 0, 2, 1.8, 2, SKY), box(0, 4.6, 0, 1.6, 0.8, 1.6, CLAY, { bare: 'T', deco: [cone(0, 5.4, 0, 0.75, 1.3, CLAY)] }),
      box(-1.6, 0, 0, 1, 2, 1.2, CLAY), box(1.6, 0, 0, 1, 2, 1.2, CLAY), box(0, 0, 1.6, 1.2, 2, 1, CLAY), box(0, 0, -1.6, 1.2, 2, 1, CLAY)] },
    { id: 'tree', ko: '트리', en: 'Tree', parts: [
      box(0, 0, 0, 1.4, 1.3, 1.4, WOOD), box(0, 1.3, 0, 4.4, 1.2, 4.4, LEAF), box(0, 2.5, 0, 3.3, 1.2, 3.3, LEAF),
      box(0, 3.7, 0, 2.2, 1.1, 2.2, LEAF), box(0, 4.8, 0, 1.2, 0.8, 1.2, SAND, { bare: 'T', deco: [ball(0, 5.75, 0, 0.3, '#ffc75a')] })] },
    { id: 'cat', ko: '고양이', en: 'Cat', parts: [
      box(0, 0.9, -0.3, 2.2, 1.8, 3.8, CLAY), box(0, 2, 2, 2.4, 2, 1.6, SAND, { bare: 'F', deco: [...eyes(3.2, 2.82, 0.6, 0.18), ball(0, 2.75, 2.84, 0.12, '#e48b8b')] }),
      box(-0.8, 4, 2, 0.7, 0.7, 0.8, CLAY, { bare: 'LR' }), box(0.8, 4, 2, 0.7, 0.7, 0.8, CLAY, { bare: 'LR' }),
      box(-0.7, 0, 1, 0.8, 0.9, 0.9, W), box(0.7, 0, 1, 0.8, 0.9, 0.9, W), box(-0.7, 0, -1.6, 0.8, 0.9, 0.9, W), box(0.7, 0, -1.6, 0.8, 0.9, 0.9, W),
      box(0, 2.2, -2.55, 0.8, 2.2, 0.7, SAND)] },
    { id: 'train', ko: '기관차', en: 'Locomotive', parts: [
      box(0, 0.8, 0, 2.4, 0.9, 5.6, DARK), box(0, 1.7, 1, 2, 1.7, 3.2, MINT), box(0, 1.7, -1.7, 2.6, 2.6, 2, CLAY),
      box(0, 4.3, -1.7, 3, 0.7, 2.4, GREY), box(0, 3.4, 1.7, 1, 1.4, 1, DARK, { bare: 'B' }),
      ...[-1.8, 0, 1.8].flatMap((z) => [-1, 1].map((s) => box(s * 1.5, 0, z, 0.6, 1.4, 1.4, SAND, { shape: 'cylX' })))] },
    { id: 'snowman', ko: '눈사람', en: 'Snowman', parts: [
      box(0, 0, 0, 3.6, 2.2, 3.6, W), box(0, 2.2, 0, 2.7, 1.7, 2.7, W), box(0, 3.9, 0, 2, 1.5, 2, W, { bare: 'F', deco: [...eyes(4.9, 1.02, 0.45, 0.15), cube(0, 4.5, 1.2, 0.2, 0.2, 0.5, '#e8954f')] }),
      box(0, 5.4, 0, 2.5, 0.5, 2.5, DARK), box(0, 5.9, 0, 1.6, 1.1, 1.6, DARK), box(-1.95, 2.6, 0, 1.2, 0.7, 0.7, WOOD), box(1.95, 2.6, 0, 1.2, 0.7, 0.7, WOOD)] },
    { id: 'castle', ko: '성', en: 'Castle', parts: [
      box(0, 0, 0, 3.4, 2.4, 3.4, GREY), box(0, 2.4, 0, 2, 1.8, 2, LILAC),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(a * 2.2, 0, b * 2.2, 1.4, 3.4, 1.4, W, { bare: 'T', deco: [cone(a * 2.2, 3.4, b * 2.2, 0.85, 1.3, CLAY, 4)] }))] },
    { id: 'boat', ko: '배', en: 'Boat', parts: [
      box(0, 0, 0, 2.6, 1.4, 5.4, CLAY), box(0, 0.6, 3.1, 1.6, 1, 0.8, CLAY), box(0, 1.4, -0.5, 2.2, 1.4, 3, W), box(0, 2.8, -0.8, 1.6, 1.1, 1.8, SKY),
      box(0, 3.9, -0.8, 1.1, 1.4, 1.1, ROSE), box(0, 1.4, 1.9, 1, 0.8, 1, WOOD)] },
    { id: 'plane', ko: '비행기', en: 'Plane', parts: [
      box(0, 0.6, 0, 1.8, 1.8, 5.6, W), box(-2.3, 1, 0.3, 2.8, 0.7, 1.8, SKY), box(2.3, 1, 0.3, 2.8, 0.7, 1.8, SKY),
      box(0, 2.4, -2.2, 0.8, 1.5, 1.2, CLAY), box(0, 2.4, 0.9, 1.4, 0.8, 1.6, SKY), box(0, 0.8, 3.1, 1.3, 1.3, 0.6, CLAY, { shape: 'cylZ' }),
      box(-1.5, 1.3, -2.2, 1.2, 0.6, 1.1, SKY), box(1.5, 1.3, -2.2, 1.2, 0.6, 1.1, SKY)] },
    { id: 'penguin', ko: '펭귄', en: 'Penguin', parts: [
      box(0, 0.5, 0, 2.8, 2.6, 2.4, DARK), box(0, 0.8, 1.4, 2, 2, 0.4, W, { bare: 'LRT' }), box(0, 3.1, 0, 2.3, 1.7, 2.1, DARK, { bare: 'F', deco: [ball(-0.55, 4.1, 1.07, 0.2, '#fff'), ball(0.55, 4.1, 1.07, 0.2, '#fff'), ball(-0.55, 4.1, 1.22, 0.1, '#222'), ball(0.55, 4.1, 1.22, 0.1, '#222'), cube(0, 3.6, 1.25, 0.6, 0.25, 0.5, '#f0a24a')] }),
      box(-1.75, 1, 0, 0.7, 1.8, 1.4, SKY), box(1.75, 1, 0, 0.7, 1.8, 1.4, SKY), box(-0.75, 0, 0.6, 1.1, 0.5, 2, SAND, { bare: 'LR' }), box(0.75, 0, 0.6, 1.1, 0.5, 2, SAND, { bare: 'LR' })] },
    { id: 'mushroom', ko: '버섯', en: 'Mushroom', parts: [
      box(0, 0, 0, 2, 2.2, 2, W), box(0, 2.2, 0, 4.6, 1.3, 4.6, ROSE), box(0, 3.5, 0, 3.4, 1, 3.4, ROSE), box(0, 4.5, 0, 1.8, 0.7, 1.8, ROSE),
      box(-1.9, 0, 1.2, 1, 1, 1, SAND), box(1.9, 0, -1.2, 1, 1, 1, LEAF)] },
    { id: 'tractor', ko: '트랙터', en: 'Tractor', parts: [
      box(0, 1, 0.9, 1.8, 1.6, 3, LEAF), box(0, 1, -1.5, 2.2, 1.4, 1.8, LEAF), box(0, 2.4, -1.5, 2, 1.8, 1.8, W), box(0, 4.2, -1.5, 2.5, 0.6, 2.3, CLAY),
      box(-1.6, 0, -1.5, 0.9, 2.4, 2.4, DARK, { shape: 'cylX' }), box(1.6, 0, -1.5, 0.9, 2.4, 2.4, DARK, { shape: 'cylX' }),
      box(-1.3, 0, 1.6, 0.7, 1.5, 1.5, DARK, { shape: 'cylX' }), box(1.3, 0, 1.6, 0.7, 1.5, 1.5, DARK, { shape: 'cylX' }), box(0, 2.6, 1.6, 0.7, 1.2, 0.7, GREY, { bare: 'BLR' })] },
    { id: 'lighthouse', ko: '등대', en: 'Lighthouse', parts: [
      box(0, 0, 0, 4, 1, 4, GREY), box(0, 1, 0, 2.6, 1.7, 2.6, W), box(0, 2.7, 0, 2.2, 1.6, 2.2, CLAY), box(0, 4.3, 0, 1.8, 1.4, 1.8, W),
      box(0, 5.7, 0, 2.4, 0.5, 2.4, DARK), box(0, 6.2, 0, 1.4, 0.9, 1.4, SAND, { bare: 'T', deco: [cone(0, 7.1, 0, 0.9, 0.8, CLAY)] })] },
    { id: 'camera', ko: '카메라', en: 'Camera', parts: [
      box(0, 0, 0, 4.8, 3, 1.8, DARK), box(0, 0.4, 1.3, 2.3, 2.3, 0.8, GREY, { shape: 'cylZ' }), box(0, 0.7, 2, 1.7, 1.7, 0.6, SKY, { shape: 'cylZ' }),
      box(-0.2, 3, 0, 1.8, 0.8, 1.4, SAND), box(1.7, 3, 0, 0.9, 0.5, 0.9, CLAY, { shape: 'cylY' }), box(-1.8, 3, 0, 0.9, 0.5, 0.9, GREY, { shape: 'cylY' })] },
    { id: 'arcade', ko: '오락기', en: 'Arcade', parts: [
      box(0, 0, 0, 3, 2.2, 2.8, LILAC), box(0, 2.2, -0.5, 3, 2.4, 1.8, SKY), box(0, 4.6, -0.2, 3.2, 1.1, 2.4, CLAY), box(0, 2.2, 1, 2.6, 0.6, 1.1, DARK),
      box(-1.8, 1, -0.5, 0.6, 2.8, 1.6, SAND), box(1.8, 1, -0.5, 0.6, 2.8, 1.6, SAND)] },
    { id: 'windmill', ko: '풍차', en: 'Windmill', parts: [
      box(0, 0, 0, 3, 2, 3, WOOD), box(0, 2, 0, 2.4, 2, 2.4, W), box(0, 4, 0, 2.8, 0.8, 2.8, CLAY), box(0, 4.8, 0, 1.6, 0.8, 1.6, CLAY),
      box(0, 2.6, 1.6, 1, 1, 0.8, DARK), box(0, 3.75, 1.8, 0.8, 2, 0.4, SAND, { bare: 'LRT' }), box(0, 0.5, 1.8, 0.8, 2, 0.4, SAND, { bare: 'LRT' }),
      box(-1.6, 2.7, 1.8, 2, 0.8, 0.4, SAND, { bare: 'LRT' }), box(1.6, 2.7, 1.8, 2, 0.8, 0.4, SAND, { bare: 'LRT' })] },
    { id: 'dog', ko: '강아지 호두', en: 'Hodu the dog', parts: [
      box(0, 1, -0.4, 2.2, 1.8, 3.8, WOOD), box(0, 2.2, 1.9, 2.3, 2, 1.8, WOOD, { bare: 'F', deco: eyes(3.7, 2.82, 0.6, 0.18) }), box(0, 2.3, 3.1, 1.3, 1, 0.7, W, { bare: 'FLR', deco: [ball(0, 3.2, 3.5, 0.2, '#33302e')] }),
      box(-1.45, 2.5, 1.9, 0.6, 1.6, 1.1, CLAY), box(1.45, 2.5, 1.9, 0.6, 1.6, 1.1, CLAY),
      box(-0.7, 0, 0.9, 0.8, 1, 0.9, W), box(0.7, 0, 0.9, 0.8, 1, 0.9, W), box(-0.7, 0, -1.7, 0.8, 1, 0.9, W), box(0.7, 0, -1.7, 0.8, 1, 0.9, W), box(0, 2.3, -2.6, 0.7, 1.4, 0.7, CLAY)] },
    { id: 'clock', ko: '시계탑', en: 'Clock tower', parts: [
      box(0, 0, 0, 3.4, 1.4, 3.4, GREY), box(0, 1.4, 0, 2.4, 2.2, 2.4, SAND), box(0, 3.6, 0, 2.9, 2.1, 2.9, W, { bare: 'F', deco: [cube(0, 4.95, 1.5, 0.12, 0.8, 0.1, '#33302e'), cube(0.25, 4.6, 1.5, 0.6, 0.12, 0.1, '#33302e')] }),
      box(0, 5.7, 0, 3.3, 0.6, 3.3, CLAY), box(0, 6.3, 0, 1.8, 0.7, 1.8, CLAY, { bare: 'T', deco: [cone(0, 7, 0, 1, 1.1, CLAY, 4)] })] },
    { id: 'dino', ko: '공룡', en: 'Dino', parts: [
      box(0, 1.1, 0, 2.4, 2.2, 3, LEAF), box(0, 3.3, 1, 1.5, 1.4, 1.3, LEAF), box(0, 4.7, 1.4, 2, 1.5, 2.6, LEAF, { bare: 'F', deco: [ball(-1.02, 5.8, 1.9, 0.17, '#33302e'), ball(1.02, 5.8, 1.9, 0.17, '#33302e')] }),
      box(0, 1.2, -2.1, 1.7, 1.4, 1.2, LEAF), box(0, 1.2, -3.2, 1, 0.9, 1, MINT), box(-0.8, 0, 0.2, 0.9, 1.1, 1.6, MINT), box(0.8, 0, 0.2, 0.9, 1.1, 1.6, MINT),
      box(0, 3.3, -0.7, 0.7, 0.9, 0.8, CLAY, { bare: 'LR' }), box(0, 6.2, 1, 0.7, 0.7, 0.8, CLAY, { bare: 'LR' })] },
  ];

  HS.MODELS = models;
  if (typeof module !== 'undefined') module.exports = HS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
