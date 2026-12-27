// 방울을 얻는 곳(01의 13절, 02의 13절). 방울의 효과는 sim/player/build.ts와 훅에 있다.
import type { BossId, PoiId, RattleId } from '../shared/ids.ts'

/** 못골의 첫 시렁은 제단에 딸려 있어 제 POI가 없다. 제단의 ID를 시렁의 ID로 쓴다 */
export const FIRST_RACK: PoiId = 'poi.pondAltar'
/** 달굼·담금·뜨임에서 하나씩, 늘 이 셋이다 */
export const FIRST_RACK_RATTLES = [
  'rattle.downbeat',
  'rattle.twiceQuench',
  'rattle.spreadingTemper',
] as const satisfies RattleId[]

/** 굴의 시렁. 방울을 고르면 그 굴의 POI가 끝난다 */
export const PIT_RACKS: readonly PoiId[] = [
  'poi.nearPit',
  'poi.charPit',
  'poi.slagPit',
  'poi.ridgePit',
]
/** 시렁에 놓이는 9종. 도편수의 방울 셋은 시렁에 없다 */
export const RACK_RATTLES = [
  'rattle.counterRing',
  'rattle.downbeat',
  'rattle.emberIron',
  'rattle.farChain',
  'rattle.firstCry',
  'rattle.oldTemperStone',
  'rattle.reverseQuench',
  'rattle.spreadingTemper',
  'rattle.twiceQuench',
] as const satisfies RattleId[]
export const RACK_CHOICES = 3

/** 도편수를 꺾으면 쐐기와 함께 손에 들어오는 방울 */
export const FOREMAN_RATTLES: Readonly<Partial<Record<BossId, RattleId>>> = {
  'boss.charMother': 'rattle.ashWindPouch',
  'boss.cauldronKeeper': 'rattle.boilingLug',
  'boss.greatBellows': 'rattle.bellowsLung',
}

/** 끓는 솥귀의 헛김 폭발(02의 13절). 거리는 m, 힘은 W의 배수다 */
export const BOILING_LUG = { radius: 4, power: 3 } as const

/** 풀무 허파(02의 13절). 열기는 0.1 단위, 거리는 몸 가장자리까지의 m, 끄는 빠르기는 m/s다 */
export const BELLOWS_LUNG = { heat: 100, reach: 2, pull: 2, hurtMore: 0.25 } as const

/** 재바람 주머니(02의 13절). 열기는 0.1 단위, 거리는 몸 가장자리까지의 m다. `staggerTicks`는 문서에 없는 값이다 */
export const ASH_WIND_POUCH = { heatFrom: 500, heatCost: 100, reach: 4, staggerTicks: 24 } as const

/** 맞울림과 첫울음과 거꾸로 담금(02의 13절). 거리는 m, 힘은 W의 배수, 시간은 세계 틱이다 */
export const COUNTER_RING = { radius: 3, power: 1.5 } as const
export const FIRST_CRY = { radius: 12, ticks: 60 } as const
export const REVERSE_QUENCH = { ticks: 360 } as const
