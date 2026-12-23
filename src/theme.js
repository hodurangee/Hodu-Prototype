/* 나사 색과 기호 (기호는 색 구분이 어려운 사람을 위한 표시) */
(function (root) {
  'use strict';
  const HS = (root.HS = root.HS || {});
  HS.COLORS = [
    { hex: '#e5383f', symbol: '♥' }, { hex: '#fb8a24', symbol: '▲' }, { hex: '#f9cf1f', symbol: '★' },
    { hex: '#35a853', symbol: '♣' }, { hex: '#46b8f2', symbol: '●' }, { hex: '#2f4fd0', symbol: '■' },
    { hex: '#8d45cc', symbol: '◆' }, { hex: '#f56fb4', symbol: '✚' }, { hex: '#8a5230', symbol: '▼' },
    { hex: '#34373f', symbol: '♠' },
  ];
  HS.UNKNOWN_COLOR = '#c9ccd3';
})(globalThis);
