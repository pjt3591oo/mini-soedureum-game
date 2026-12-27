// 비문 넷의 글(02의 16.1절)과 선택 자리의 이름. 줄마다 키가 하나다. `pondStrings.ko.ts`가 펼쳐 담는다.
import type { StringEntry } from '../data/strings.ko.ts'

export const PLATE_STRINGS = {
  'poi.washPlate': { text: '빨래터 비문' },
  'poi.ledgerPlate': { text: '숯막 비문' },
  'poi.inspectPlate': { text: '검수장 비문' },
  'poi.watchPlate': { text: '풀무지기 비문' },
  'poi.westPassAltar': { text: '서쪽 고개 모루 제단' },
  'poi.eastPassAltar': { text: '동쪽 고개 모루 제단' },
  'poi.nearPit': { text: '둘레길 굴' },
  'poi.charPit': { text: '재 덮인 굴' },
  'poi.slagPit': { text: '찌끼 굴' },
  'poi.ridgePit': { text: '얼음 굴' },

  'plate.streetPlate.kind': { text: '종지기의 일지' },
  'plate.streetPlate.1': {
    text: '쇳물이 장터까지 왔다. 종을 쳤다. 서른두 집이 계단으로 올라갔다.',
  },
  'plate.streetPlate.2': { text: '쇳물이 수로에서 멎었다. 종을 쳤다. 일곱 집이 더 올라갔다.' },
  'plate.streetPlate.3': { text: '골목에 등이 셋 켜져 있다. 아직 사람이 있다.' },
  'plate.streetPlate.4': { text: '계단은 막혔다. 종은 칠 수 있다.' },
  'plate.washPlate.kind': { text: '작업 일지' },
  'plate.washPlate.1': { text: '자정 넘어 못물이 끓었다. 빨래가 먼저 떠내려갔다.' },
  'plate.washPlate.2': { text: '둑을 텄다. 불길은 여기서 멎었고 마을은 가라앉았다.' },
  'plate.washPlate.3': { text: '등잔 기름 창고는 높은 데 있어 젖지 않았다. 통 하나가 남아 있다.' },
  'plate.washPlate.4': { text: '내일 빨랫줄을 다시 맬 것.' },
  'plate.ledgerPlate.kind': { text: '납품 장부' },
  'plate.ledgerPlate.1': { text: '첫째 날 숯 마흔 섬. 불이 약하다고 돌려보냄.' },
  'plate.ledgerPlate.2': { text: '둘째 날 숯 예순 섬. 불이 세다고 돌려보냄.' },
  'plate.ledgerPlate.3': {
    text: '셋째 날 어미가 직접 재를 날려 불을 눌렀다. 여덟을 세면 한 번씩.',
  },
  'plate.ledgerPlate.4': { text: '그 뒤로 숯을 받지 않는다. 북쪽 구덩이에 쌓아 둠.' },
  'plate.inspectPlate.kind': { text: '검수 표시' },
  'plate.inspectPlate.1': { text: '셋째 솥. 기포 많음. 퇴짜.' },
  'plate.inspectPlate.2': { text: '넷째 솥. 찌끼 덜 걷음. 퇴짜.' },
  'plate.inspectPlate.3': {
    text: '다섯째 솥. 바닥에 기름이 흘렀음. 불 가까이 두지 말라고 두 번 말함.',
  },
  'plate.inspectPlate.4': { text: '여섯째 솥. 검수 못 함. 솥을 진 사람이 내려놓지 않음.' },
  'plate.watchPlate.kind': { text: '교대표와 낙서' },
  'plate.watchPlate.1': { text: '저녁 번 둘. 밤 번 둘. 새벽 번은 비워 둠.' },
  'plate.watchPlate.2': { text: '여덟을 불고 넷을 쉰다. 쉴 때 들어가 주름을 닦을 것.' },
  'plate.watchPlate.3': { text: '모루 뒤는 바람이 없다. 도시락은 거기서.' },
  /** 아래에 못으로 긁은 글씨 */
  'plate.watchPlate.scratch': { text: '새벽 번 아직 안 옴.' },
  'plate.close': { text: '닫기' },
} as const satisfies Record<string, StringEntry>
