// 가라앉은 거리의 입구와 보상(02의 19절, 03의 18절). 값은 모두 [가설]이다. 확률은 %, 거리는 m다.
import type { PoiId } from '../shared/ids.ts'
import type { Vec2 } from '../shared/types.ts'
import { moduleAt, type Structure } from './world/structures.ts'

/** 꺾은 도편수가 이만큼이면 열린다. 그 뒤로 닫히지 않는다 */
export const STREET_OPENS_AT = 2

/** 대주조당 바깥 띠의 남쪽, 안쪽 둘레길 곁. 앞면이 카메라를 본다 */
const MOUTH = { x: 480, z: 621, facing: Math.PI / 4 } as const
export const streetMouth = (): Structure => moduleAt('streetMouth', MOUTH, MOUTH.facing)
/** 쓰는 자리의 반경 */
export const STREET_REACH = 1.6
/** 입구 앞. 쓰는 자리이자 나왔을 때 서는 자리다 */
export const STREET_GATE: Vec2 = {
  x: MOUTH.x - 3.1 * Math.sin(MOUTH.facing),
  z: MOUTH.z + 3.1 * Math.cos(MOUTH.facing),
}

export const STREET_BELL: PoiId = 'poi.streetBell'
export const STREET_PLATE: PoiId = 'poi.streetPlate'
export const STREET_YARD: PoiId = 'poi.ringerYard'
/** 골짜기의 입구와 안의 계단이 F에 내놓는 이름 */
export const STREET_STAIR: PoiId = 'poi.streetStair'

/**
 * 거리의 적과 상자는 있는 뽑기에 이름쇠와 벌을 한 번씩 더 굴린다. `chance`는 그 추가 뽑기를 하는 확률이다.
 * 뽑기 자체의 확률과 바닥은 03의 이름쇠와 벌 표를 따른다
 */
export const STREET_LOOT = {
  common: { chance: 35 },
  elite: { chance: 100 },
  chest: { chance: 100 },
} as const
