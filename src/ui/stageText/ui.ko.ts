// 스테이지를 알리는 화면의 글. 큰 지도의 길, 들어설 때의 차례, 마무리 화면이 읽는다.
import type { StringEntry } from '../../data/strings.ko.ts'

export const STAGE_UI_TEXT = {
  'stageNo.1': { text: '첫째 땅' },
  'stageNo.2': { text: '둘째 땅' },
  'stageNo.3': { text: '셋째 땅' },
  'stageNo.4': { text: '넷째 땅' },
  'stageNo.5': { text: '다섯째 땅' },
  'stageNo.6': { text: '여섯째 땅' },

  'path.title': { text: '여섯 땅을 잇는 길' },
  'path.now': { text: '지금 있는 곳' },
  'path.cleared': { text: '지나온 곳' },
  'path.open': { text: '갈 수 있는 곳' },
  'path.locked': { text: '아직 잠겼다' },
  'path.lockedWhy': { text: '앞의 땅부터 지난다: {0}' },
  'path.bells': { text: '울린 곁종' },
  'path.fresh': { text: '울린 종이 없다. 어귀에 선다' },
  'path.toEntry': { text: '어귀로 간다' },
  'path.toBell': { text: '이 종으로 간다' },
  'path.back': { text: '이 땅의 곁종 목록' },

  'stageClear.title': { text: '{0} 지났다' },
  'stageClear.next': { text: '{0} 가는 문이 열렸다' },
  'stageClear.boss': { text: '꺾은 보스' },
  'stageClear.bells': { text: '이 땅의 곁종' },
  'stageClear.camps': { text: '연 상자' },
  'stageClear.skills': { text: '스킬 {0}개' },
  'stageClear.rattles': { text: '방울 {0}개' },
  'stageClear.go': { text: '다음 스테이지로' },
  'stageClear.stay': { text: '더 둘러본다' },
  'stageClear.later': { text: '출구나 지도에서 간다' },

  'records.stages': { text: '지난 땅' },
} as const satisfies Record<string, StringEntry>
