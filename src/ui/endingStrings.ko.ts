// 안뜰과 엔딩에 나오는 글(01의 15.2·17.2절). 짧은 평서형이고 느낌표를 쓰지 않는다.
import type { StringEntry } from '../data/strings.ko.ts'

export const ENDING_STRINGS = {
  'boss.bell': { text: '종의 열기' },

  'fallen.act': { text: '종판을 달구던 데서부터 다시 싸운다' },

  'goal.frameCamp': { text: '안뜰 거푸집 야영지의 상자를 연다' },
  'goal.bellVat': { text: '먼동종 앞에 가기 전에 담금통에 담근다' },
  'goal.greatBell': { text: '먼동종 앞에서 종의 혀와 맞선다' },

  'ending.quench': { text: '종의 금에 담근다' },
  'ending.strike': { text: '식은 쇠로 친다' },
  'ending.title': { text: '먼동종이 울렸다' },
  'ending.together': { text: '함께 운 곁종' },
  'ending.count': { text: '{0}/{1}' },
  'ending.best': { text: '지금까지의 최고' },
  'ending.again': { text: '이어 하면 종의 혀와 싸우기 전으로 돌아간다' },
  'ending.left': { text: '울리지 않은 종을 마저 울리고 다시 칠 수 있다' },
  'ending.failed': { text: '엔딩을 본 기록을 저장하지 못했다. 브라우저의 저장 공간을 확인한다' },
  'ending.stopped': {
    text: '다른 탭에서 저장해 이 탭은 저장을 멈췄다. 엔딩을 본 기록이 남지 않는다',
  },
  'ending.off': { text: '이 회차는 저장하지 않아 엔딩을 본 기록이 남지 않는다' },
  'ending.record': { text: '먼동종을 울렸다 · 함께 운 곁종 {0}/{1}' },
} as const satisfies Record<string, StringEntry>
