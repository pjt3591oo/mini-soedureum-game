// 스테이지를 넓히며 더한 지점의 이름(`poi.` 뒤). 저장이 아는 이름이라 배치에 놓는 것은 모두 여기에 있어야 한다.
// 이름은 여섯 스테이지를 통틀어 하나뿐이다.
import { CHAR_WOOD_POIS } from './charWoodPois.ts'
import { COLD_RIDGE_POIS } from './coldRidgePois.ts'
import { GREAT_FOUNDRY_POIS } from './greatFoundryPois.ts'
import { POND_POIS_MORE } from './pondPois.ts'
import { SLAG_FLAT_POIS } from './slagFlatPois.ts'
import { SUNKEN_STREET_POIS } from './sunkenStreetPois.ts'

const ALL = [
  POND_POIS_MORE,
  CHAR_WOOD_POIS,
  SLAG_FLAT_POIS,
  COLD_RIDGE_POIS,
  SUNKEN_STREET_POIS,
  GREAT_FOUNDRY_POIS,
]
export const MORE_POIS = {
  /** 길가의 곁종. 마을의 곁종은 `STAGES`에 있다 */
  bells: ALL.flatMap(({ bells }) => bells),
  /** 상자가 있는 야영지 */
  camps: ALL.flatMap(({ camps }) => camps),
  others: ALL.flatMap(({ others }) => others),
}
