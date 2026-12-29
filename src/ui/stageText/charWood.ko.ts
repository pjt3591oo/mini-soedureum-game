// 숯막 숲 스테이지의 글. 지점마다 `poi.<이름>`, main이면 `goal.<이름>`, 비문이면 `plate.<이름>.kind`와 줄을 적는다.
import type { StringEntry } from '../../data/strings.ko.ts'

export const CHAR_WOOD_TEXT = {
  'stage.charWood': { text: '숯막 숲' },
  'village.charWood': { text: '숯막 마을' },

  'poi.kilnTownBell': { text: '숯막 마을 종' },
  'poi.slopeCamp': { text: '벌채꾼 야영지' },
  'poi.haulBell': { text: '숯길 종' },
  'poi.emptyKilnCamp': { text: '버려진 가마터' },
  'poi.giantBell': { text: '거목 골짜기 종' },
  'poi.rootCamp': { text: '뿌리 구덩이' },
  'poi.poolVat': { text: '재 웅덩이 담금통' },
  'poi.poolCamp': { text: '재 웅덩이 야영지' },
  'poi.lostPlate': { text: '막다른 길 비문' },
  'poi.giantPlate': { text: '거목 비문' },

  // 옛 숲의 지점. 지도의 글(map/mapStrings.ko.ts)과 같은 이름이다
  'poi.kilnCamp': { text: '숯가마 야영지' },
  'poi.eavesVat': { text: '숯쟁이 담금통' },
  'poi.charAltar': { text: '숯마당 모루 제단' },
  'poi.logCamp': { text: '장작 야영지' },
  'poi.charMotherYard': { text: '숯어미 터' },

  'goal.kilnTownBell': { text: '숯막 마을의 종을 울린다' },
  'goal.slopeCamp': { text: '벌채꾼 야영지의 상자를 연다' },
  'goal.haulBell': { text: '숯길 종을 울린다' },

  'plate.lostPlate.kind': { text: '가마지기의 기록' },
  'plate.lostPlate.1': { text: '가마 넷에 불을 넣음. 사흘 뒤에 열기로 함.' },
  'plate.lostPlate.2': { text: '사흘째 열지 못함. 안에서 두드리는 소리가 남.' },
  'plate.lostPlate.3': { text: '닷새째 넷 다 식음. 숯은 없고 문이 안에서 부서져 있음.' },
  'plate.lostPlate.4': { text: '남은 사람은 남쪽 마을로 감. 불은 거기서만 지킴.' },
  'plate.giantPlate.kind': { text: '벌채 장부' },
  'plate.giantPlate.1': { text: '큰 나무는 베지 않기로 약속함. 숲의 기둥이라 함.' },
  'plate.giantPlate.2': { text: '주조당에서 숯 삼백 섬을 더 찾음. 큰 나무에 표시를 함.' },
  'plate.giantPlate.3': { text: '도끼 열둘이 부러짐. 뿌리 밑에 불을 놓음.' },
  'plate.giantPlate.4': { text: '넘어가는 데 하루가 걸림. 그 밤부터 숲이 걸어 다님.' },
} as const satisfies Record<string, StringEntry>
