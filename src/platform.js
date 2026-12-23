/*
 * 저장과 진동처럼 실행 환경에 따라 달라지는 기능은 모두 여기로 모은다.
 * Electron으로 감쌀 때는 preload에서 window.hoduHost = { load(), save(json) }를 제공하면
 * 브라우저 저장소 대신 그쪽(예: Steam 클라우드에 올라가는 파일)을 쓴다.
 */
(function (root) {
  'use strict';
  const HS = (root.HS = root.HS || {});
  const KEY = 'hodu-screws-save-v1';
  const fresh = () => ({ stars: {}, tips: {}, sound: true, symbols: false, lang: null });

  HS.platform = {
    load() {
      try {
        const raw = root.hoduHost ? root.hoduHost.load() : root.localStorage.getItem(KEY);
        return Object.assign(fresh(), JSON.parse(raw || '{}'));
      } catch (e) { return fresh(); }
    },
    save(data) {
      try {
        const raw = JSON.stringify(data);
        if (root.hoduHost) root.hoduHost.save(raw); else root.localStorage.setItem(KEY, raw);
      } catch (e) { /* 저장이 막힌 환경에서도 게임은 계속된다 */ }
    },
    vibrate(ms) { try { if (root.navigator.vibrate) root.navigator.vibrate(ms); } catch (e) { /* 미지원 */ } },
  };
})(globalThis);
