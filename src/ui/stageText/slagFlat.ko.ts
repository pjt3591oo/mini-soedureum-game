// 찌끼벌 스테이지의 글. 지점마다 `poi.<이름>`, main이면 `goal.<이름>`, 비문이면 `plate.<이름>.kind`와 줄을 적는다.
import type { StringEntry } from '../../data/strings.ko.ts'

export const SLAG_FLAT_TEXT = {
  'stage.slagFlat': { text: '찌끼벌' },
  'village.slagFlat': { text: '더미 마을' },
  'poi.heapTownBell': { text: '더미 마을 종' },
  'goal.heapTownBell': { text: '더미 마을의 종을 울린다' },
  'poi.ladleFieldBell': { text: '엎은 바가지 종' },
  'goal.ladleFieldBell': { text: '수렁의 둑길을 건너 바가지 들판의 종을 울린다' },
  'poi.dripVat': { text: '새는 기름 통' },
  'goal.dripVat': { text: '굳은 쇳물 강가의 기름 통에 담근다' },
  'poi.pipeFieldBell': { text: '관 밭 종' },
  'poi.wharfCamp': { text: '무너진 하역장' },
  'poi.peakCamp': { text: '찌끼 산마루' },
  'poi.sumpCamp': { text: '기름 웅덩이' },
  'poi.pipeEndCamp': { text: '관 끝 야영지' },
  'poi.scavengerPlate': { text: '더미꾼의 셈판' },
  'plate.scavengerPlate.kind': { text: '더미꾼의 셈판' },
  'plate.scavengerPlate.1': { text: '못 한 줌에 물 한 동이. 손잡이 하나에 하룻밤.' },
  'plate.scavengerPlate.2': {
    text: '바가지 하나를 뒤집는 데 열둘이 붙었다. 그 밑에서 세 집이 산다.',
  },
  'plate.scavengerPlate.3': { text: '더운 찌끼는 건드리지 않는다. 아직 누가 쏟고 있다.' },
  'poi.riverPlate': { text: '쇳물 강 비문' },
  'plate.riverPlate.kind': { text: '쏟은 날의 기록' },
  'plate.riverPlate.1': { text: '솥이 넘쳐 북쪽 둑을 열었다. 쇳물이 이틀을 흘렀다.' },
  'plate.riverPlate.2': { text: '사흘째에 겉이 굳었다. 나흘째에 사람이 건넜다.' },
  'plate.riverPlate.3': { text: '솥을 진 이는 내려놓으라는 말을 듣지 못했다.' },
} as const satisfies Record<string, StringEntry>
