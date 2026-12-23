/* 게임 규칙 엔진. 화면(DOM/WebGL)을 전혀 모르는 순수 로직이라 Node에서도 그대로 돌아간다. */
(function (root) {
  'use strict';
  const HS = (root.HS = root.HS || {});

  const BOX_SIZE = 3; // 상자 하나에 들어가는 나사 수
  const ACTIVE_BOXES = 2; // 동시에 열려 있는 상자 수
  const BASE_SLOTS = 5; // 임시 구멍 기본 개수
  const MAX_SLOTS = 7;

  /*
   * level = {
   *   parts:  [{ deps:[partIdx] }]                      deps가 모두 사라져야 떨어질 수 있음
   *   screws: [{ part, color, blockers:[partIdx], ice, key }]
   *           blockers가 남아 있으면 가려진 나사, ice = 녹는 데 필요한 풀기 횟수,
   *           key = 먼저 풀어야 하는 열쇠 나사 번호(-1이면 없음)
   *   queue:  [color]                                   상자가 나오는 순서
   * }
   */
  class Game {
    constructor(level) {
      this.level = level;
      this.partScrews = level.parts.map(() => []);
      level.screws.forEach((s, i) => this.partScrews[s.part].push(i));
      this.removed = level.screws.map(() => false);
      this.gone = level.parts.map(() => false);
      this.removedCount = 0;
      this.nextBox = 0;
      this.boxes = [];
      for (let i = 0; i < ACTIVE_BOXES; i++) this.boxes.push(this._drawBox());
      this.slots = new Array(BASE_SLOTS).fill(-1);
      this.status = 'playing'; // playing | stuck | won
    }

    _drawBox() {
      if (this.nextBox >= this.level.queue.length) return null;
      const id = this.nextBox++;
      return { id, color: this.level.queue[id], count: 0 };
    }

    snapshot() {
      return {
        removed: this.removed.slice(),
        gone: this.gone.slice(),
        removedCount: this.removedCount,
        nextBox: this.nextBox,
        boxes: this.boxes.map((b) => b && { ...b }),
        slots: this.slots.slice(),
        status: this.status,
      };
    }

    restore(s) {
      this.removed = s.removed.slice();
      this.gone = s.gone.slice();
      this.removedCount = s.removedCount;
      this.nextBox = s.nextBox;
      this.boxes = s.boxes.map((b) => b && { ...b });
      this.slots = s.slots.slice();
      this.status = s.status;
    }

    /** 나사를 왜 못 푸는지. 풀 수 있으면 null */
    obstacle(i) {
      const s = this.level.screws[i];
      if (this.removed[i]) return { type: 'removed' };
      const part = s.blockers.find((p) => !this.gone[p]);
      if (part !== undefined) return { type: 'covered', part };
      if (this.iceLeft(i) > 0) return { type: 'ice' };
      if (s.key >= 0 && !this.removed[s.key]) return { type: 'locked', key: s.key };
      return null;
    }

    iceLeft(i) {
      return Math.max(0, this.level.screws[i].ice - this.removedCount);
    }

    /** 물음표 나사는 같은 부품의 다른 나사가 모두 풀릴 때까지 색을 숨긴다. */
    colorHidden(i) {
      const s = this.level.screws[i];
      return !!s.mystery && this.partScrews[s.part].some((k) => k !== i && !this.removed[k]);
    }

    available() {
      const out = [];
      for (let i = 0; i < this.removed.length; i++) if (!this.removed[i] && !this.obstacle(i)) out.push(i);
      return out;
    }

    boxFor(color) {
      return this.boxes.findIndex((b) => b && b.color === color && b.count < BOX_SIZE);
    }

    nextColor() {
      return this.nextBox < this.level.queue.length ? this.level.queue[this.nextBox] : -1;
    }

    /** 나사 하나를 푼다. 화면이 재생할 이벤트 목록을 돌려주고, 못 푸는 경우 null */
    unscrew(i) {
      if (this.status !== 'playing' || this.obstacle(i)) return null;
      const color = this.level.screws[i].color;
      const pos = this.boxFor(color);
      const slot = this.slots.indexOf(-1);
      if (pos < 0 && slot < 0) return null;
      const ev = [];
      this._take(i, ev);
      if (pos >= 0) this._putInBox(i, pos, -1, ev);
      else {
        this.slots[slot] = i;
        ev.push({ type: 'toSlot', screw: i, slot });
      }
      this._dropParts(ev);
      this._updateStatus();
      return ev;
    }

    addSlot() {
      if (this.slots.length >= MAX_SLOTS) return false;
      this.slots.push(-1);
      this._updateStatus();
      return true;
    }

    /** 자석: 가장 많이 찬 상자를, 가려진 나사까지 끌어와서 완성한다. */
    magnet() {
      if (this.status === 'won') return null;
      let pos = -1;
      this.boxes.forEach((b, k) => {
        if (b && (pos < 0 || b.count > this.boxes[pos].count)) pos = k;
      });
      if (pos < 0) return null;
      const box = this.boxes[pos];
      const reach = [];
      const hidden = [];
      this.level.screws.forEach((s, i) => {
        if (!this.removed[i] && s.color === box.color) (this.obstacle(i) ? hidden : reach).push(i);
      });
      const ev = [];
      reach.concat(hidden).slice(0, BOX_SIZE - box.count).forEach((i) => {
        this._take(i, ev);
        this._putInBox(i, pos, -1, ev);
      });
      this._dropParts(ev);
      this._updateStatus();
      return ev;
    }

    _take(i, ev) {
      this.removed[i] = true;
      this.removedCount++;
      ev.push({ type: 'unscrew', screw: i });
    }

    _putInBox(i, pos, fromSlot, ev) {
      const box = this.boxes[pos];
      ev.push({ type: 'toBox', screw: i, box: box.id, pos, index: box.count, fromSlot });
      box.count++;
      if (box.count < BOX_SIZE) return;
      const next = this._drawBox();
      this.boxes[pos] = next;
      ev.push({ type: 'boxDone', box: box.id, pos, next: next && { ...next } });
      if (!next) return;
      // 새 상자와 같은 색 나사가 임시 구멍에 있으면 자동으로 옮긴다.
      for (let k = 0; k < this.slots.length; k++) {
        const s = this.slots[k];
        if (s < 0 || this.level.screws[s].color !== next.color) continue;
        const target = this.boxFor(next.color);
        if (target < 0) break;
        this.slots[k] = -1;
        this._putInBox(s, target, k, ev);
      }
    }

    _dropParts(ev) {
      let changed = true;
      while (changed) {
        changed = false;
        for (let p = 0; p < this.gone.length; p++) {
          if (this.gone[p]) continue;
          if (this.partScrews[p].some((i) => !this.removed[i])) continue;
          if (this.level.parts[p].deps.some((d) => !this.gone[d])) continue;
          this.gone[p] = true;
          ev.push({ type: 'partGone', part: p });
          changed = true;
        }
      }
    }

    _updateStatus() {
      if (this.removedCount === this.removed.length) this.status = 'won';
      else if (this.slots.includes(-1)) this.status = 'playing';
      else this.status = this.available().some((i) => this.boxFor(this.level.screws[i].color) >= 0) ? 'playing' : 'stuck';
    }
  }

  Object.assign(HS, { Game, BOX_SIZE, ACTIVE_BOXES, BASE_SLOTS, MAX_SLOTS });
  if (typeof module !== 'undefined') module.exports = HS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
