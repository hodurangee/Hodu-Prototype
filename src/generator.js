/*
 * 스테이지 생성기. (모형, 난수 시드, 난이도 값)이 같으면 언제나 같은 스테이지가 나온다.
 * 먼저 "푸는 순서"를 시뮬레이션하면서 그 순서대로 나사 색을 정하기 때문에
 * 만들어진 스테이지에는 반드시 정답(level.solution)이 하나 이상 있다.
 */
(function (root) {
  'use strict';
  if (typeof require !== 'undefined' && typeof module !== 'undefined') { require('./rules.js'); require('./models.js'); }
  const HS = (root.HS = root.HS || {});

  const PLATE_T = 0.18; // 판 두께
  const SCREW_R = 0.23; // 나사 머리 반지름
  const EPS = 0.02;

  // axis: 법선 축, u/v: 면 위의 두 축
  const FACES = {
    F: { axis: 2, sign: 1, u: 0, v: 1 }, B: { axis: 2, sign: -1, u: 0, v: 1 },
    R: { axis: 0, sign: 1, u: 2, v: 1 }, L: { axis: 0, sign: -1, u: 2, v: 1 },
    T: { axis: 1, sign: 1, u: 0, v: 2 },
  };
  const CYL_FACES = { cylX: 'LR', cylY: 'T', cylZ: 'FB' };
  const PLATE_COLORS = ['#f5efe4', '#d8e6ee', '#f1dcd3', '#dde9d3', '#e6deef', '#f0e2bd', '#cfd6df', '#e3c7a6'];

  function rng(seed) {
    let a = seed >>> 0;
    const next = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.int = (n) => Math.floor(next() * n);
    next.pick = (arr) => arr[next.int(arr.length)];
    next.shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) { const j = next.int(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
      return arr;
    };
    return next;
  }

  const overlaps = (a, b, slack) => {
    for (let k = 0; k < 3; k++) if (Math.abs(a.c[k] - b.c[k]) >= (a.s[k] + b.s[k]) / 2 - slack) return false;
    return true;
  };

  /** 나사가 빠져나오는 길(머리 크기의 긴 통로) */
  function sweep(screw) {
    const f = FACES[screw.face];
    const c = screw.p.slice();
    const s = [SCREW_R * 2, SCREW_R * 2, SCREW_R * 2];
    c[f.axis] += f.sign * 50;
    s[f.axis] = 100 - EPS;
    return { c, s };
  }

  /** 면을 최소 크기 이상의 직사각형 여러 개로 나눈다. */
  function tile(rect, min, rand, out) {
    const [u0, v0, u1, v1] = rect;
    const w = u1 - u0, h = v1 - v0;
    const canU = w >= min * 2, canV = h >= min * 2;
    if ((!canU && !canV) || (w * h < 5 && rand() < 0.25)) { out.push(rect); return out; }
    const alongU = canU && (!canV || rand() < w / (w + h));
    const t = 0.38 + rand() * 0.24;
    if (alongU) {
      const m = Math.min(u1 - min, Math.max(u0 + min, u0 + w * t));
      tile([u0, v0, m, v1], min, rand, out); tile([m, v0, u1, v1], min, rand, out);
    } else {
      const m = Math.min(v1 - min, Math.max(v0 + min, v0 + h * t));
      tile([u0, v0, u1, m], min, rand, out); tile([u0, m, u1, v1], min, rand, out);
    }
    return out;
  }

  /** 부품의 한 면에서 나사를 놓을 수 있는 자리들 (면 중심 기준 u, v) */
  function spots(w, h, round) {
    const m = SCREW_R + 0.12;
    if (round) {
      const r = w / 2 - m - 0.02;
      if (r < 0.32) return [[0, 0]];
      const k = r * 0.7071;
      return [[-k, k], [k, -k], [k, k], [-k, -k]];
    }
    const a = w / 2 - m, b = h / 2 - m;
    if (a < -0.1 || b < -0.1) return []; // 나사 머리보다 좁은 면
    const wide = a >= 0.32, tall = b >= 0.32;
    if (!wide && !tall) return [[0, 0]];
    if (!tall) return a > 0.75 ? [[-a, 0], [a, 0], [0, 0]] : [[-a, 0], [a, 0]];
    if (!wide) return b > 0.75 ? [[0, b], [0, -b], [0, 0]] : [[0, b], [0, -b]];
    const out = [[-a, b], [a, -b], [a, b], [-a, -b]];
    if (a > 0.8) out.push([0, b], [0, -b]);
    if (b > 0.8) out.push([-a, 0], [a, 0]);
    return out;
  }

  function facePoint(part, face, u, v) {
    const f = FACES[face];
    const p = part.c.slice();
    p[f.axis] += f.sign * part.s[f.axis] / 2;
    p[f.u] += u; p[f.v] += v;
    return p;
  }

  /** 모형의 몸체에 판을 겹겹이 붙이고 나사를 박는다. */
  function buildParts(model, target, layers, rand) {
    const parts = model.parts.map((m) => ({
      c: m.c, s: m.s, color: m.color, shape: m.shape, deco: m.deco, layer: 0, face: null, deps: [], bare: m.bare,
    }));
    const cores = parts.slice();
    const solids = cores.concat(model.parts.flatMap((m) => m.deco)); // 움직일 수 없는 장애물로 취급
    const screws = [];
    // behindCore = true면 다른 몸체 뒤에 숨는 자리도 허용 (장식 뒤는 언제나 불가)
    const clear = (screw, own, behindCore) => {
      const path = sweep(screw);
      return !solids.some((o) => o !== own && !(behindCore && cores.includes(o)) && overlaps(path, o, EPS));
    };
    const addScrews = (idx, face, want, behindCore) => {
      const part = parts[idx], f = FACES[face];
      const flip = rand() < 0.5 ? -1 : 1;
      const list = spots(part.s[f.u], part.s[f.v], part.shape !== 'box');
      const ok = list.map(([u, v]) => ({ part: idx, face, p: facePoint(part, face, u * flip, v) })).filter((s) => clear(s, part, behindCore));
      // 앞의 두 자리는 대각선이라 두 개만 박아도 안정적으로 보인다.
      const chosen = ok.slice(0, want);
      chosen.forEach((s) => screws.push(s));
      return chosen.length;
    };
    const faceList = (m) => [...(CYL_FACES[m.shape] || 'FBLRT')].filter((f) => !m.bare.includes(f));

    // 1) 몸체마다 나사 1~2개
    cores.forEach((core, i) => {
      let need = target >= cores.length * 4 ? 2 : 1;
      for (const face of rand.shuffle(faceList(core))) {
        if (need <= 0) break;
        need -= addScrews(i, face, need);
      }
      if (screws.some((s) => s.part === i)) return;
      if (!faceList(core).some((face) => addScrews(i, face, 1, true))) throw new Error(model.id + ': 나사를 박을 면이 없는 몸체 ' + i);
    });

    // 2) 층을 하나씩 올리며 판을 붙인다
    for (let layer = 1; layer <= layers && screws.length < target; layer++) {
      const jobs = [];
      cores.forEach((core, i) => faceList(core).forEach((face) => jobs.push([i, face])));
      rand.shuffle(jobs);
      for (const [ci, face] of jobs) {
        if (screws.length >= target) break;
        const core = cores[ci], f = FACES[face], round = core.shape !== 'box';
        const inset = 0.06 + (layer - 1) * 0.28;
        const hu = core.s[f.u] / 2 - inset, hv = core.s[f.v] / 2 - inset;
        if (hu < 0.33 || hv < 0.33) continue;
        const rects = round ? [[-hu, -hv, hu, hv]] : rand.shuffle(tile([-hu, -hv, hu, hv], 1.05 + rand() * 0.5, rand, []));
        for (const r of rects) {
          if (screws.length >= target) break;
          if (layer > 1 && rand() < 0.2) continue;
          const c = core.c.slice(), s = [0, 0, 0];
          c[f.axis] += f.sign * (core.s[f.axis] / 2 + PLATE_T * (layer - 0.5));
          s[f.axis] = PLATE_T;
          c[f.u] += (r[0] + r[2]) / 2; c[f.v] += (r[1] + r[3]) / 2;
          s[f.u] = r[2] - r[0] - 0.05; s[f.v] = r[3] - r[1] - 0.05;
          const plate = { c, s, color: rand.pick(PLATE_COLORS), shape: core.shape, deco: [], layer, face, deps: [] };
          if (solids.some((o) => overlaps(plate, o, EPS)) || parts.some((o) => overlaps(plate, o, EPS))) continue;
          // 바로 아래층에 받쳐 주는 판이 있어야 한다 (공중에 뜬 판 방지)
          const under = { c: c.slice(), s: s.slice() };
          under.c[f.axis] -= f.sign * PLATE_T;
          const below = parts.filter((o) => o.layer === layer - 1 && (o.face === face || o === core) && overlaps(under, o, EPS));
          if (layer > 1 && !below.length) continue;
          const idx = parts.length;
          parts.push(plate);
          const area = s[f.u] * s[f.v];
          const want = Math.min(area < 1 ? 1 + rand.int(2) : 2 + rand.int(area > 3 ? 3 : 2), Math.max(1, target - screws.length));
          if (!addScrews(idx, face, want)) { parts.pop(); continue; }
          below.forEach((o) => o.deps.push(idx));
          if (!core.deps.includes(idx)) core.deps.push(idx);
        }
      }
    }

    // 3) 나사 수를 3의 배수로 맞춘다 (나사가 2개 이상인 부품에서만 뺀다)
    while (screws.length % HS.BOX_SIZE) {
      const count = {};
      screws.forEach((s) => (count[s.part] = (count[s.part] || 0) + 1));
      const k = screws.map((s, i) => (count[s.part] > 1 ? i : -1)).filter((i) => i >= 0);
      if (!k.length) return null;
      screws.splice(k[k.length - 1], 1);
    }
    screws.forEach((s) => {
      const path = sweep(s);
      s.blockers = [];
      parts.forEach((o, i) => { if (i !== s.part && overlaps(path, o, EPS)) s.blockers.push(i); });
      s.color = -1; s.ice = 0; s.key = -1; s.mystery = false;
    });
    return { parts, screws };
  }

  /** 상자 순서를 정하고, 실제로 풀어 가면서 색을 칠한다. 임시 구멍은 peak개까지만 쓴다. */
  function paint(level, spec, rand) {
    const boxes = level.screws.length / HS.BOX_SIZE;
    const palette = rand.shuffle([...Array(HS.COLOR_COUNT).keys()]).slice(0, Math.min(spec.colors, boxes));
    const queue = [];
    while (queue.length < boxes) {
      const bag = rand.shuffle(palette.slice());
      if (queue.length && bag[0] === queue[queue.length - 1]) bag.reverse();
      queue.push(...bag);
    }
    level.queue = queue.slice(0, boxes);
    const left = new Array(HS.COLOR_COUNT).fill(0); // 아직 색칠하지 않은 나사 수
    level.queue.forEach((c) => (left[c] += HS.BOX_SIZE));

    const g = new HS.Game(level);
    level.solution = [];
    while (g.status !== 'won') {
      const open = g.available();
      if (!open.length) return false; // 서로 가리는 배치
      const active = g.boxes.filter(Boolean).map((b) => b.color);
      const used = g.slots.filter((s) => s >= 0).length;
      let color = -1;
      if (used < spec.peak && rand() < spec.chaos) {
        const ahead = level.queue.slice(g.nextBox, g.nextBox + spec.reach).filter((c) => !active.includes(c) && left[c] > 0);
        if (ahead.length) color = rand.pick(ahead);
      }
      if (color < 0) color = rand.pick(active.filter((c) => left[c] > 0));
      const i = rand.pick(open);
      level.screws[i].color = color;
      left[color]--;
      if (!g.unscrew(i) || g.status === 'stuck') return false;
      level.solution.push(i);
    }
    return true;
  }

  /** 얼음/자물쇠/물음표 나사. 정답 순서를 어기지 않는 자리에만 넣는다. */
  function addGimmicks(level, spec, rand) {
    const order = level.solution, n = order.length;
    const free = new Set(order);
    const take = (from, to) => {
      const c = order.slice(Math.floor(n * from), Math.floor(n * to)).filter((i) => free.has(i));
      if (!c.length) return -1;
      const i = rand.pick(c); free.delete(i); return i;
    };
    for (let k = 0; k < spec.ice; k++) {
      const i = take(0.15, 0.9);
      if (i >= 0) level.screws[i].ice = Math.max(3, Math.floor(order.indexOf(i) * (0.5 + rand() * 0.5)));
      if (i >= 0 && level.screws[i].ice > order.indexOf(i)) level.screws[i].ice = 0;
    }
    level.locks = 0;
    for (let k = 0; k < spec.locks; k++) {
      const key = take(0.05, 0.5), lock = take(0.55, 0.95);
      if (key < 0 || lock < 0) continue;
      level.screws[lock].key = key;
      level.screws[lock].lockNo = level.screws[key].keyNo = ++level.locks;
    }
    for (let k = 0; k < spec.mystery; k++) {
      const i = take(0.1, 1);
      if (i >= 0) level.screws[i].mystery = true;
    }
  }

  /** spec = { model, seed, screws, layers, colors, chaos, peak, reach, ice, locks, mystery } */
  function generate(spec) {
    const model = HS.MODELS[spec.model];
    const rand = rng(spec.seed);
    const built = buildParts(model, spec.screws, spec.layers, rand);
    if (!built) return null;
    const level = { model: spec.model, ...built };
    if (!paint(level, spec, rand)) return null;
    addGimmicks(level, spec, rand);
    return level;
  }

  Object.assign(HS, { generate, rng, FACES, PLATE_T, SCREW_R, COLOR_COUNT: 10 });
  if (typeof module !== 'undefined') module.exports = HS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
