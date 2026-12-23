/* 게임 진행: 입력을 규칙 엔진에 넘기고, 돌아온 이벤트를 화면에서 차례대로 재생한다. */
(function (root) {
  'use strict';
  const HS = root.HS, t = HS.t;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const TOTAL = HS.LEVELS.length;
  const CHARGES = { undo: 5, slot: 2, magnet: 1 }; // 한 판에 쓸 수 있는 도구 수
  const OPEN_AHEAD = 3; // 막혀도 다른 판을 해 볼 수 있게 앞으로 몇 판 더 열어 둔다
  const save = HS.platform.load();
  HS.audio.enabled = save.sound;
  HS.lang = save.lang || (/^ko/i.test(root.navigator.language || 'ko') ? 'ko' : 'en');

  let view, game, level, stage = 0;
  let history = [], charges = {}, toolsUsed = 0;
  let run = 0; // 새 판, 되돌리기 때마다 바뀌는 번호. 예전 애니메이션의 뒷일을 무시하는 데 쓴다
  let motion = []; // 나사별로 진행 중인 움직임
  let boxUI = {}; // 상자 번호 → { el, ready, arrivals }
  let busy = [];
  let inFlight = 0; // 아직 재생 중인 움직임 수
  // 빠르게 연달아 풀면 밀린 움직임도 그만큼 빨리 재생한다
  const pace = (ms) => ms * (inFlight > 9 ? 0.3 : inFlight > 5 ? 0.6 : 1);

  const persist = () => HS.platform.save(save);
  const cleared = (n) => !!save.stars[n];
  const isOpen = (n) => {
    let first = 1;
    while (first <= TOTAL && cleared(first)) first++;
    return n <= first + OPEN_AHEAD - 1 || cleared(n);
  };
  const currentStage = () => { for (let n = 1; n <= TOTAL; n++) if (!cleared(n)) return n; return TOTAL; };

  // ---------- 작은 화면 조각 ----------
  function screwEl(i) {
    const c = HS.COLORS[level.screws[i].color], e = el('div', 'screw');
    e.style.setProperty('--c', c.hex);
    if (save.symbols) e.dataset.symbol = c.symbol;
    return e;
  }

  function boxEl(color) {
    const e = el('div', 'box'), c = HS.COLORS[color];
    e.style.setProperty('--c', c.hex);
    for (let k = 0; k < HS.BOX_SIZE; k++) e.append(el('div', 'hole', save.symbols ? c.symbol : ''));
    return e;
  }

  const fill = (hole, i) => { hole.replaceChildren(screwEl(i)); hole.dataset.screw = i; };
  const empty = (hole) => { hole.replaceChildren(); delete hole.dataset.screw; };

  let toastTimer = 0;
  function toast(msg, ms) {
    $('toast').textContent = msg;
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), ms || 2200);
  }

  /** 상태 그대로 상자와 구멍을 다시 그린다 */
  function renderTray() {
    boxUI = {};
    document.querySelectorAll('.dock').forEach((dock, pos) => {
      dock.replaceChildren();
      const b = game.boxes[pos];
      if (!b) return;
      const e = boxEl(b.color);
      dock.append(e);
      boxUI[b.id] = { el: e, ready: Promise.resolve(), arrivals: [] };
      // 이 상자에 이미 들어간 나사는 모두 같은 색이므로 아무 나사로나 그리면 된다
      const same = level.screws.findIndex((s) => s.color === b.color);
      for (let k = 0; k < b.count; k++) fill(e.children[k], same);
    });
    $('slots').replaceChildren(...game.slots.map((s) => { const h = el('div', 'hole'); if (s >= 0) fill(h, s); return h; }));
    renderInfo();
  }

  function renderInfo() {
    $('stageName').textContent = t('stage', stage);
    $('leftCount').textContent = t('left', game.removed.length - game.removedCount);
    const next = game.nextColor(), chip = $('next');
    chip.style.visibility = next < 0 ? 'hidden' : '';
    chip.firstElementChild.textContent = t('nextBox');
    if (next >= 0) {
      chip.lastElementChild.style.setProperty('--c', HS.COLORS[next].hex);
      chip.lastElementChild.textContent = save.symbols ? HS.COLORS[next].symbol : '';
    }
    $('slots').classList.toggle('tight', game.slots.filter((s) => s < 0).length <= 1);
    [['btnUndo', 'undo', !history.length], ['btnSlot', 'slot', game.slots.length >= HS.MAX_SLOTS], ['btnMagnet', 'magnet', false]].forEach(([id, key, off]) => {
      const b = $(id);
      b.querySelector('span').textContent = t(key);
      b.querySelector('b').textContent = charges[key];
      b.disabled = off || !charges[key] || game.status === 'won';
    });
  }

  // ---------- 이벤트 재생 ----------
  /** 나사 그림을 from(화면 좌표)에서 구멍까지 날린다 */
  async function fly(i, from, hole) {
    const e = screwEl(i), to = hole.getBoundingClientRect();
    $('fx').append(e);
    const w = e.offsetWidth || 1;
    const at = (x, y, s) => `translate(${x - w / 2}px, ${y - w / 2}px) scale(${s})`;
    const x1 = to.left + to.width / 2, y1 = to.top + to.height / 2;
    const anim = e.animate([
      { transform: at(from.x, from.y, from.size / w) },
      { transform: at((from.x + x1) / 2, Math.min(from.y, y1) * 0.35 + ((from.y + y1) / 2) * 0.65, 1.25), offset: 0.55 },
      { transform: at(x1, y1, to.width / w) },
    ], { duration: pace(330), easing: 'ease-in-out', fill: 'forwards' });
    try { await anim.finished; } catch (err) { /* 취소됨 */ }
    e.remove();
  }

  function play(events) {
    const me = run, live = () => me === run;
    const track = (p) => {
      busy.push(p); inFlight++;
      p.finally(() => { inFlight--; });
      return p;
    };
    const lifted = {}; // 이번에 푼 나사 → 다 빠졌을 때의 위치

    events.forEach((ev) => {
      if (ev.type === 'unscrew') {
        motion[ev.screw] = lifted[ev.screw] = view.unscrew(ev.screw);
      } else if (ev.type === 'toSlot') {
        const hole = $('slots').children[ev.slot], before = motion[ev.screw];
        motion[ev.screw] = track((async () => {
          const from = await before;
          if (!live()) return null;
          await fly(ev.screw, from, hole);
          if (!live()) return null;
          fill(hole, ev.screw); HS.audio.slot();
          const r = hole.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width, hole };
        })());
      } else if (ev.type === 'toBox') {
        const ui = boxUI[ev.box], before = motion[ev.screw];
        const p = track((async () => {
          const from = await before;
          await ui.ready;
          if (!live()) return;
          if (from.hole && from.hole.dataset.screw === String(ev.screw)) empty(from.hole);
          const hole = ui.el.children[ev.index];
          await fly(ev.screw, from, hole);
          if (!live()) return;
          fill(hole, ev.screw); HS.audio.land();
        })());
        motion[ev.screw] = p;
        ui.arrivals.push(p);
      } else if (ev.type === 'boxDone') {
        const ui = boxUI[ev.box], dock = document.querySelectorAll('.dock')[ev.pos];
        const arrivals = ui.arrivals.slice();
        const next = ev.next && { el: boxEl(ev.next.color), arrivals: [] };
        const swap = track((async () => {
          await ui.ready; await Promise.all(arrivals);
          if (!live()) return;
          ui.el.classList.add('shut'); HS.audio.box(); HS.platform.vibrate(20);
          await ui.el.animate([{ transform: 'none' }, { transform: 'none', offset: 0.45 }, { transform: 'translateY(-160%)', opacity: 0.2 }], { duration: pace(380), easing: 'ease-in' }).finished;
          if (!live()) return;
          dock.replaceChildren();
          if (!next) return;
          dock.append(next.el);
          await next.el.animate([{ transform: 'translateX(50px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: pace(170), easing: 'ease-out' }).finished;
        })());
        if (next) { next.ready = swap; boxUI[ev.next.id] = next; }
      } else if (ev.type === 'partGone') {
        const wait = level.screws.map((s, i) => (s.part === ev.part ? lifted[i] : null)).filter(Boolean);
        track((async () => {
          await Promise.all(wait);
          if (!live()) return;
          HS.audio.fall();
          await view.drop(ev.part);
        })());
      }
    });
    view.refresh(game);
    renderInfo();
    if (game.status !== 'playing') finish(me);
  }

  /** 움직임이 모두 끝난 뒤 결과 창을 띄운다 */
  async function finish(me) {
    let n = -1;
    while (n !== busy.length) { n = busy.length; await Promise.all(busy); }
    if (me !== run || game.status === 'playing') return;
    if (game.status === 'won') showWin(); else showStuck();
  }

  // ---------- 행동 ----------
  function tap(i) {
    if (game.status !== 'playing') return;
    const why = game.obstacle(i);
    if (why) {
      if (why.type === 'removed') return;
      view.shake(i); HS.audio.blocked();
      if (why.type === 'covered') { view.flash(why.part); toast(t('covered')); }
      if (why.type === 'ice') toast(t('ice', game.iceLeft(i)));
      if (why.type === 'locked') { view.shake(why.key); toast(t('locked', level.screws[i].lockNo)); }
      return;
    }
    const before = game.snapshot();
    const events = game.unscrew(i);
    if (!events) { view.shake(i); HS.audio.blocked(); toast(t('noRoom')); return; }
    history.push({ state: before, magnet: 0 });
    HS.audio.unscrew(); HS.platform.vibrate(8);
    play(events);
    if (stage === 1 && game.removedCount === 2) toast(t('tip2'), 4500);
  }

  function useUndo() {
    if (!history.length || !charges.undo || game.status === 'won') return;
    const last = history.pop(), size = game.slots.length;
    run++; busy = []; motion = [];
    $('fx').replaceChildren();
    game.restore(last.state);
    while (game.slots.length < size) game.addSlot(); // 추가한 구멍은 되돌려도 남는다
    charges.undo--; charges.magnet += last.magnet; toolsUsed++;
    game.slots.forEach((s) => { if (s >= 0) motion[s] = null; });
    closeModal();
    renderTray();
    linkSlots();
    view.sync(game);
    if (game.status !== 'playing') finish(run); // 막힌 상태로 되돌아왔으면 다시 알려준다
  }

  /** 임시 구멍에 앉아 있는 나사의 출발 위치를 등록한다 */
  function linkSlots() {
    game.slots.forEach((s, k) => {
      if (s < 0) return;
      const hole = $('slots').children[k], r = hole.getBoundingClientRect();
      motion[s] = Promise.resolve({ x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width, hole });
    });
  }

  function useSlot() {
    if (!charges.slot || game.status === 'won') return;
    if (!game.addSlot()) { toast(t('slotMax')); return; }
    charges.slot--; toolsUsed++;
    $('slots').append(el('div', 'hole'));
    HS.audio.land();
    closeModal(); renderInfo();
  }

  function useMagnet() {
    if (!charges.magnet || game.status === 'won') return;
    const before = game.snapshot(), events = game.magnet();
    if (!events) return;
    history.push({ state: before, magnet: 1 });
    charges.magnet--; toolsUsed++;
    HS.audio.unscrew();
    closeModal(); play(events);
  }

  // ---------- 창 ----------
  function openModal(...nodes) {
    const card = document.querySelector('.card');
    card.replaceChildren(...nodes);
    $('modal').hidden = false;
    const b = card.querySelector('button');
    if (b) b.focus({ preventScroll: true });
  }
  function closeModal() { $('modal').hidden = true; }
  const button = (cls, label, act) => { const b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', act); return b; };

  function starNodes(n) {
    const s = el('div', 'stars', '★'.repeat(n));
    if (n < 3) s.append(el('i', '', '★'.repeat(3 - n)));
    return s;
  }

  function showWin() {
    const stars = toolsUsed === 0 ? 3 : toolsUsed <= 2 ? 2 : 1;
    save.stars[stage] = Math.max(save.stars[stage] || 0, stars);
    persist();
    HS.audio.win(); HS.platform.vibrate([30, 40, 60]); confetti();
    const last = stage === TOTAL;
    const nodes = [starNodes(stars), el('h2', '', last ? t('wonAll') : t('won'))];
    if (stars < 3) nodes.push(el('p', '', t('newBest')));
    if (!last) nodes.push(button('primary', t('next'), () => start(stage + 1)));
    nodes.push(button('plain', t('retry'), () => start(stage)), button('plain', t('stages'), showMenu));
    openModal(...nodes);
  }

  function showStuck() {
    HS.audio.fail();
    const nodes = [el('h2', '', t('stuck')), el('p', '', t('stuckHelp'))];
    if (charges.slot && game.slots.length < HS.MAX_SLOTS) nodes.push(button('primary', t('useSlot', charges.slot), useSlot));
    if (charges.magnet) nodes.push(button('plain', t('useMagnet', charges.magnet), useMagnet));
    if (charges.undo && history.length) nodes.push(button('plain', t('useUndo', charges.undo), useUndo));
    nodes.push(button(nodes.length === 2 ? 'primary' : 'plain', t('retry'), () => start(stage)));
    openModal(...nodes);
  }

  function showSettings() {
    const row = (label, value, act) => { const b = button('row', label, act); b.append(el('span', '', value)); return b; };
    const flag = (v) => t(v ? 'on' : 'off');
    const redo = () => { persist(); applyLanguage(); showSettings(); };
    openModal(
      el('h2', '', t('settings')),
      row(t('sound'), flag(save.sound), () => { save.sound = HS.audio.enabled = !save.sound; redo(); }),
      row(t('symbols'), flag(save.symbols), () => { save.symbols = !save.symbols; redo(); redrawSymbols(); }),
      row(t('language'), HS.lang === 'ko' ? '한국어' : 'English', () => { save.lang = HS.lang = HS.lang === 'ko' ? 'en' : 'ko'; redo(); }),
      button('primary', t('close'), () => { closeModal(); if (game && !$('game').hidden && game.status !== 'playing') finish(run); }),
    );
  }

  function redrawSymbols() {
    if (view) view.symbols = save.symbols;
    if (!game || $('game').hidden) return;
    run++; busy = []; motion = [];
    $('fx').replaceChildren();
    renderTray(); linkSlots(); view.sync(game);
  }

  function confetti() {
    if (root.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let k = 0; k < 50; k++) {
      const e = el('s');
      e.style.background = HS.COLORS[k % 9].hex;
      e.style.left = 50 + (Math.random() - 0.5) * 30 + '%'; e.style.top = '45%';
      $('fx').append(e);
      const x = (Math.random() - 0.5) * innerWidth * 1.1, y = -innerHeight * (0.15 + Math.random() * 0.4);
      e.animate([{ transform: 'none' }, { transform: `translate(${x * 0.7}px, ${y}px) rotate(${x}deg)`, offset: 0.35, easing: 'ease-in' }, { transform: `translate(${x}px, ${innerHeight * 0.7}px) rotate(${x * 4}deg)` }],
        { duration: 1500 + Math.random() * 900, easing: 'ease-out' }).finished.then(() => e.remove(), () => e.remove());
    }
  }

  // ---------- 화면 전환 ----------
  function measure() {
    if ($('game').hidden) return;
    const wide = root.matchMedia('(min-aspect-ratio: 5/4) and (max-height: 560px)').matches;
    view.layout(wide ? { top: 10, bottom: 10 } : {
      top: $('tray').getBoundingClientRect().bottom + 14,
      bottom: innerHeight - $('tools').getBoundingClientRect().top + 14,
    });
  }

  function start(n) {
    stage = n; run++; busy = []; motion = []; history = []; toolsUsed = 0;
    charges = { ...CHARGES };
    level = HS.generate(HS.LEVELS[n - 1]);
    game = new HS.Game(level);
    $('fx').replaceChildren();
    closeModal();
    $('menu').hidden = true; $('game').hidden = false;
    $('toast').classList.remove('show');
    renderTray();
    view.load(level, game);
    measure();
    const tip = { 1: 'tip1', 3: 'tip3', 21: 'tip21', 36: 'tip36', 51: 'tip51' }[n];
    if (tip) toast(t(tip), 5000);
  }

  function showMenu() {
    run++; closeModal();
    $('fx').replaceChildren();
    $('game').hidden = true; $('menu').hidden = false;
    const now = currentStage();
    let total = 0;
    $('btnPlay').textContent = t('play', now);
    $('grid').replaceChildren(...HS.LEVELS.map((_, k) => {
      const n = k + 1, s = save.stars[n] || 0;
      total += s;
      const b = button(n === now ? 'now' : '', String(n), () => start(n));
      b.disabled = !isOpen(n);
      b.append(el('small', '', '★'.repeat(s)));
      return b;
    }));
    $('starTotal').textContent = `★ ${total} / ${TOTAL * 3}`;
  }

  function applyLanguage() {
    document.documentElement.lang = HS.lang;
    document.title = $('title').textContent = t('title');
    $('tagline').textContent = t('tagline');
    [['btnBack', 'stages'], ['btnRetry', 'retry'], ['btnSettings', 'settings'], ['btnMenuSettings', 'settings']].forEach(([id, key]) => { $(id).title = t(key); $(id).setAttribute('aria-label', t(key)); });
    if (!$('menu').hidden) showMenu();
    if (game && !$('game').hidden) renderInfo();
  }

  // ---------- 입력 ----------
  function bindInput() {
    const c = $('view'), pts = new Map();
    let moved = 0, movedAt = 0, pinch = 0, multi = false;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { moved = 0; multi = false; view.held = true; view.spinX = view.spinY = 0; } else { multi = true; pinch = 0; }
    });
    c.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) view.setZoom((view.zoom * d) / pinch);
        pinch = d;
        return;
      }
      moved += Math.hypot(dx, dy);
      if (moved < 8 || multi) return;
      c.classList.add('dragging');
      view.spinX = dx * 0.009; view.spinY = dy * 0.009;
      view.turn(view.spinX, view.spinY);
      movedAt = e.timeStamp;
    });
    const up = (e) => {
      if (!pts.delete(e.pointerId) || pts.size) return;
      if (e.timeStamp - movedAt > 60) view.spinX = view.spinY = 0; // 멈췄다가 떼면 더 돌지 않는다
      view.held = false; c.classList.remove('dragging'); view.dirty();
      if (e.type === 'pointerup' && moved < 8 && !multi) {
        const i = view.pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? 10 : 26);
        if (i >= 0) tap(i);
      }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); view.setZoom(view.zoom * Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    root.addEventListener('keydown', (e) => {
      if (!$('modal').hidden || $('game').hidden) return;
      const spin = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key];
      if (spin) { e.preventDefault(); view.turn(...spin); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const act = { KeyZ: useUndo, KeyX: useSlot, KeyC: useMagnet, KeyR: () => start(stage), Escape: showMenu }[e.code];
      if (act) act();
    });
    root.addEventListener('pointerdown', () => HS.audio.unlock());
    root.addEventListener('resize', measure);

    $('btnBack').onclick = showMenu;
    $('btnRetry').onclick = () => start(stage);
    $('btnSettings').onclick = $('btnMenuSettings').onclick = showSettings;
    $('btnUndo').onclick = useUndo; $('btnSlot').onclick = useSlot; $('btnMagnet').onclick = useMagnet;
    $('btnPlay').onclick = () => start(currentStage());
  }

  // ---------- 시작 ----------
  try {
    view = new HS.View($('view'));
  } catch (e) {
    openModal(el('p', '', t('noWebgl')));
    return;
  }
  view.symbols = save.symbols;
  bindInput();
  $('menu').hidden = false;
  applyLanguage();
  // 확인용: index.html?stage=42 로 열면 그 스테이지로 바로 간다
  const jump = parseInt(new URLSearchParams(root.location.search).get('stage'), 10);
  if (jump >= 1 && jump <= TOTAL) start(jump);

  HS.platform.installWeb();

  /** 휴대폰의 뒤로 가기. 처리했으면 true, 앱을 닫아도 되면 false */
  function back() {
    if (!$('game').hidden) {
      if (!$('modal').hidden && game.status === 'playing') closeModal(); else showMenu();
      return true;
    }
    if ($('modal').hidden) return false;
    closeModal();
    return true;
  }

  HS.app = { back, start, tap, get game() { return game; }, get level() { return level; }, get view() { return view; }, get inFlight() { return inFlight; } };
})(globalThis);
