// 못골 스테이지의 글. 지점마다 `poi.<이름>`, main이면 `goal.<이름>`, 비문이면 `plate.<이름>.kind`와 줄을 적는다.
import type { StringEntry } from '../../data/strings.ko.ts'

export const POND_TEXT = {
  'stage.pond': { text: '못골' },
  'village.pond': { text: '물목 마을' },

  'poi.paddyBell': { text: '논두렁 종' },
  'poi.raceVat': { text: '물길 담금통' },
  'poi.raceCamp': { text: '물방앗간 야영지' },
  'poi.millBell': { text: '방아골 종' },
  'poi.wheelYard': { text: '굴림바퀴의 터' },
  'poi.washCamp': { text: '무너진 빨래터' },
  'poi.weirCamp': { text: '수문지기 야영지' },
  'poi.reedPlate': { text: '갈대밭 비문' },
  'poi.dikePlate': { text: '둑 끝 비문' },

  'goal.paddyBell': { text: '논두렁 종을 울린다' },
  'goal.raceVat': { text: '물길의 담금통에 담근다' },
  'goal.raceCamp': { text: '물방앗간 야영지의 상자를 연다' },
  'goal.millBell': { text: '방아골 종을 울린다' },
  'goal.wheelYard': { text: '굴림바퀴를 멈춘다' },

  'plate.reedPlate.kind': { text: '뱃사공의 셈' },
  'plate.reedPlate.1': { text: '논이 잠긴 날 짐 여든 짝. 삯은 받지 않았다.' },
  'plate.reedPlate.2': { text: '이튿날 사람 마흔하나. 물목에 내려 주었다.' },
  'plate.reedPlate.3': { text: '사흘째 빈 배. 갈대 사이에서 쇠 끄는 소리가 났다.' },
  'plate.reedPlate.4': { text: '배는 여기 둔다. 노는 묻어 두었다.' },
  'plate.dikePlate.kind': { text: '수문지기의 기록' },
  'plate.dikePlate.1': { text: '큰 바퀴가 물 없이 돈다. 막대를 질렀으나 부러졌다.' },
  'plate.dikePlate.2': { text: '바퀴가 굴대를 벗고 나왔다. 담에 부딪히면 튕겨 돌아온다.' },
  'plate.dikePlate.3': { text: '세 번 부딪히면 넘어져 헛돈다. 그때는 다가가도 된다.' },
  'plate.dikePlate.4': { text: '터 뒤의 문을 잠갔다. 바퀴가 멈춰야 연다.' },
} as const satisfies Record<string, StringEntry>
