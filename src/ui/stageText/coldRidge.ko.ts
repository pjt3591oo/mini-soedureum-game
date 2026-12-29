// 식은 능선 스테이지의 글. 지점마다 `poi.<이름>`, main이면 `goal.<이름>`, 비문이면 `plate.<이름>.kind`와 줄을 적는다.
import type { StringEntry } from '../../data/strings.ko.ts'

export const COLD_RIDGE_TEXT = {
  'stage.coldRidge': { text: '식은 능선' },
  'village.coldRidge': { text: '바람막이 마을' },

  'poi.leeTownBell': { text: '바람막이 마을 종' },
  'poi.terraceCamp': { text: '언 계단밭 야영지' },
  'poi.galeBell': { text: '바람고개 종' },
  'poi.bridgeCamp': { text: '무너진 다리 야영지' },
  'poi.icicleBell': { text: '고드름 골짜기 종' },
  'poi.icicleCamp': { text: '골짜기 끝 야영지' },
  'poi.towerCamp': { text: '버려진 풀무 탑' },
  'poi.frostVat': { text: '언 샘 담금통' },
  'poi.galeVat': { text: '고개 너머 담금통' },
  'poi.saddleVat': { text: '서쪽 고개 담금통' },
  'poi.bridgePlate': { text: '다리 앞 비문' },
  'poi.towerPlate': { text: '풀무 탑 비문' },
  'poi.saddlePlate': { text: '동쪽 고개 비문' },
  // 옛 능선의 지점. 할 일은 pondStrings.ko.ts에 있다
  'poi.buttressCamp': { text: '버팀벽 야영지' },
  'poi.ridgeAltar': { text: '바람막이 제단' },
  'poi.ribCamp': { text: '갈비 야영지' },
  'poi.cinderVat': { text: '재받이 담금통' },
  'poi.bellowsYard': { text: '큰풀무의 터' },

  'goal.leeTownBell': { text: '바람막이 마을의 종을 울린다' },
  'goal.terraceCamp': { text: '언 계단밭 야영지의 상자를 연다' },
  'goal.galeBell': { text: '바람고개의 종을 울린다' },
  'goal.bridgeCamp': { text: '무너진 다리 야영지의 상자를 연다' },
  'goal.icicleBell': { text: '고드름 골짜기의 종을 울린다' },

  'plate.bridgePlate.kind': { text: '다리지기의 기록' },
  'plate.bridgePlate.1': { text: '가운데 돌이 한 뼘 내려앉았다. 짐수레는 돌려보냈다.' },
  'plate.bridgePlate.2': { text: '바람이 센 날은 허리에 줄을 묶고 건넌다.' },
  'plate.bridgePlate.3': { text: '난간이 떨어졌다. 떨어지는 소리는 듣지 못했다.' },
  'plate.bridgePlate.4': { text: '건널 사람은 건너라. 나는 골 아래로 돌아간다.' },
  'plate.towerPlate.kind': { text: '풀무꾼의 셈' },
  'plate.towerPlate.1': { text: '갈비 서른 대에 가죽 열두 장. 하루에 숯 여덟 섬.' },
  'plate.towerPlate.2': { text: '능선의 큰풀무가 바람을 다 끌어간다. 탑의 불이 꺼졌다.' },
  'plate.towerPlate.3': { text: '가죽은 뜯어 마을로 내렸다. 바람막이에 쓴다.' },
  'plate.towerPlate.4': { text: '남은 갈비는 두고 간다. 밤마다 저 혼자 삐걱거린다.' },
  'plate.saddlePlate.kind': { text: '고개지기의 기록' },
  'plate.saddlePlate.1': { text: '바람이 북서에서 온다. 담을 북쪽에 쌓았다.' },
  'plate.saddlePlate.2': { text: '큰풀무가 숨을 쉬면 고개의 눈이 다 날린다.' },
  'plate.saddlePlate.3': { text: '숨과 숨 사이에 건넌다. 스물까지 세면 다시 분다.' },
  'plate.saddlePlate.4': { text: '오늘은 열둘에 불었다.' },
} as const satisfies Record<string, StringEntry>
