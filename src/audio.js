/* 효과음은 파일 없이 WebAudio로 만든다. */
(function (root) {
  'use strict';
  const HS = (root.HS = root.HS || {});
  let ctx = null;
  const audio = {
    enabled: true,
    unlock() { // 첫 터치 안에서 불러야 소리가 난다
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!ctx && AC) ctx = new AC();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    tone(freq, at, dur, type, vol, slide) {
      if (!ctx || !audio.enabled) return;
      const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
    },
    unscrew() { for (let i = 0; i < 4; i++) audio.tone(900 + i * 160, i * 0.045, 0.035, 'square', 0.035); },
    land() { audio.tone(1500, 0, 0.09, 'triangle', 0.12, 900); },
    slot() { audio.tone(420, 0, 0.1, 'triangle', 0.14, 260); },
    blocked() { audio.tone(170, 0, 0.13, 'sawtooth', 0.06, 110); },
    fall() { audio.tone(300, 0, 0.25, 'sine', 0.1, 80); },
    box() { [659, 880, 1175].forEach((f, i) => audio.tone(f, i * 0.06, 0.18, 'triangle', 0.11)); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => audio.tone(f, i * 0.1, 0.35, 'triangle', 0.13)); },
    fail() { [392, 330, 262].forEach((f, i) => audio.tone(f, i * 0.16, 0.3, 'triangle', 0.12)); },
  };
  HS.audio = audio;
})(globalThis);
