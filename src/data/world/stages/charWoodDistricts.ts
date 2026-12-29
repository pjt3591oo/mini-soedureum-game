// 숯막 숲의 구역. 청크마다 가장 가까운 곁종이 불을 켠다.
import type { PoiId } from '../../../shared/ids.ts'
import type { Vec2 } from '../../../shared/types.ts'
import type { DistrictDef } from '../worldDef.ts'

const BELLS: readonly (readonly [id: DistrictDef['id'], bell: PoiId, x: number, z: number])[] = [
  ['district.kilnTown', 'poi.kilnTownBell', 806, 822],
  ['district.haul', 'poi.haulBell', 612, 662],
  ['district.giant', 'poi.giantBell', 646, 338],
  ['district.stoke', 'poi.stokeBell', 303, 497],
  ['district.ash', 'poi.ashBell', 278, 742],
]
/** 한 변의 청크 수와 청크의 길이(m) */
const [ROW, SPAN] = [16, 64]

const ownerOf = (column: number, row: number): DistrictDef['id'] => {
  const away = BELLS.map(([, , x, z]) =>
    Math.hypot((column + 0.5) * SPAN - x, (row + 0.5) * SPAN - z),
  )
  return BELLS[away.indexOf(Math.min(...away))][0]
}

export const districtOf = ({ x, z }: Readonly<Vec2>): DistrictDef['id'] =>
  ownerOf(Math.floor(x / SPAN), Math.floor(z / SPAN))

export const CHAR_WOOD_DISTRICTS: readonly DistrictDef[] = BELLS.map(([id, bell]) => ({
  ...{ id, bell },
  chunks: Array.from({ length: ROW * ROW }, (_, i) => i).filter(
    (i) => ownerOf(i % ROW, Math.floor(i / ROW)) === id,
  ),
}))
