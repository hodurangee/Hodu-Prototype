(function (root) {
  'use strict';
  const HS = (root.HS = root.HS || {});
  const text = {
    ko: {
      title: '호두 나사', tagline: '돌려 보고, 풀고, 색깔 상자에 담으세요', stage: '스테이지 {0}', play: '스테이지 {0} 시작',
      undo: '되돌리기', slot: '구멍 추가', magnet: '자석', retry: '다시 하기', stages: '스테이지 목록', next: '다음 스테이지',
      settings: '설정', sound: '효과음', symbols: '나사에 기호 표시', language: '언어', close: '닫기', on: '켜짐', off: '꺼짐',
      nextBox: '다음 상자', left: '남은 나사 {0}', won: '분해 완료!', wonAll: '100개 스테이지를 모두 풀었어요!',
      stuck: '더 놓을 자리가 없어요', stuckHelp: '임시 구멍이 꽉 찼고, 열린 상자에 맞는 나사도 보이지 않아요.',
      useSlot: '구멍 추가하고 계속 ({0})', useMagnet: '자석 쓰고 계속 ({0})', useUndo: '한 수 되돌리기 ({0})',
      covered: '위에 있는 부품을 먼저 떼어 내세요', ice: '얼음 나사: 다른 나사를 {0}개 더 풀면 녹아요', locked: '자물쇠 나사: 열쇠 {0}번 나사를 먼저 푸세요',
      noRoom: '임시 구멍이 꽉 찼어요. 상자와 같은 색만 풀 수 있어요', slotMax: '구멍은 더 늘릴 수 없어요', nothingToUndo: '되돌릴 수가 없어요',
      tip1: '나사를 눌러 풀어 보세요. 위쪽 상자와 같은 색부터!', tip2: '빈 곳을 끌면 모형이 돌아가요. 뒤쪽 나사도 찾아보세요',
      tip3: '맞는 상자가 없는 나사는 임시 구멍 5칸에 들어가요. 꽉 차면 끝!', tip21: '새 나사! 얼음 나사는 다른 나사를 숫자만큼 풀어야 녹아요',
      tip36: '새 나사! 자물쇠 나사는 같은 번호의 열쇠 나사를 먼저 풀어야 해요', tip51: '새 나사! 물음표 나사는 같은 판의 다른 나사를 다 풀면 색이 보여요',
      noWebgl: '이 브라우저에서는 3D 화면(WebGL)을 쓸 수 없어요. 최신 크롬, 엣지, 사파리로 열어 주세요.',
      newBest: '도구 없이 풀면 별 3개',
    },
    en: {
      title: 'Hodu Screws', tagline: 'Spin it, unscrew it, sort it by color', stage: 'Stage {0}', play: 'Play stage {0}',
      undo: 'Undo', slot: 'Add hole', magnet: 'Magnet', retry: 'Retry', stages: 'All stages', next: 'Next stage',
      settings: 'Settings', sound: 'Sound', symbols: 'Symbols on screws', language: 'Language', close: 'Close', on: 'On', off: 'Off',
      nextBox: 'Next box', left: '{0} screws left', won: 'All apart!', wonAll: 'You finished all 100 stages!',
      stuck: 'No room left', stuckHelp: 'Your spare holes are full and no reachable screw matches an open box.',
      useSlot: 'Add a hole and continue ({0})', useMagnet: 'Use magnet and continue ({0})', useUndo: 'Undo one move ({0})',
      covered: 'Remove the piece on top first', ice: 'Frozen: unscrew {0} more to thaw it', locked: 'Locked: unscrew key {0} first',
      noRoom: 'Spare holes are full. Only matching colors can go now', slotMax: 'No more holes can be added', nothingToUndo: 'Nothing to undo',
      tip1: 'Tap a screw to remove it. Start with the box colors above!', tip2: 'Drag to spin the model and find screws at the back',
      tip3: 'Screws with no matching box go to the 5 spare holes. Do not fill them up!', tip21: 'New! Frozen screws thaw after that many other screws come out',
      tip36: 'New! Locked screws open once the key with the same number is out', tip51: 'New! Mystery screws show their color when they are the last on their piece',
      noWebgl: 'This browser cannot show 3D (WebGL). Please use a recent Chrome, Edge or Safari.',
      newBest: 'Clear without tools for 3 stars',
    },
  };
  HS.lang = 'ko';
  HS.t = (key, ...args) => (text[HS.lang][key] || key).replace(/\{(\d)\}/g, (_, i) => args[i]);
})(globalThis);
