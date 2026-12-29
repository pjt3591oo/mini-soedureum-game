// 이 스테이지에 새로 놓은 지점의 이름(`poi.` 뒤)
import type { MorePois } from './stageMap.ts'

export const GREAT_FOUNDRY_POIS: MorePois = {
  bells: ['foundryHallBell', 'foundryParadeBell', 'foundryCraneBell'],
  camps: ['foundryHallCamp', 'foundrySiegeCamp', 'foundryCraneCamp', 'foundryChannelCamp'],
  others: ['foundryRowVat', 'foundryRowPlate', 'foundryAvenuePlate'],
}
