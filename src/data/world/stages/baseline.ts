// 처음의 골짜기 하나에서 스테이지 하나의 몫만 남긴다. 스테이지마다 제 땅과 길을 갖추면 쓰지 않는다.
import type { PoiId, RegionId } from '../../../shared/ids.ts'
import { toRadians } from '../../../shared/math.ts'
import type { StageId } from '../../../shared/stages.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { STAGES } from '../../stages.ts'
import { VALLEY_LAYOUT } from '../valleyLayout.ts'
import { VALLEY_TERRAINS } from '../valleyTerrain.ts'
import type { PoiDef, RegionDef } from '../worldDef.ts'
import {
  exitUse,
  type FolkSpot,
  type StageMap,
  type StageVillage,
  villageUses,
} from './stageMap.ts'

/** 옛 골짜기에서 (x, z)가 든 지역. 원이 먼저다 */
export function oldRegionAt({ x, z }: Readonly<Vec2>): RegionId | null {
  const holds = ({ area }: RegionDef) => {
    if ('circle' in area) return Math.hypot(x - area.circle.x, z - area.circle.z) <= area.radius
    let inside = false
    const { polygon } = area
    polygon.forEach((a, i) => {
      const b = polygon[(i + 1) % polygon.length]
      if (a.z > z !== b.z > z && x < a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z)) inside = !inside
    })
    return inside
  }
  return [...VALLEY_LAYOUT.regions].reverse().find(holds)?.id ?? null
}

interface Plan {
  start: Vec2
  /** 새 마을의 곁종이 설 때까지 마을로 치는 자리 */
  bell: PoiId
  at: Vec2
  exit: Vec2 | null
  /** 지역이 다르지만 이 스테이지에 두는 지점 */
  also?: readonly PoiId[]
  village?: Partial<StageVillage>
}
const CAMERA = toRadians(135)

export function baseline(
  id: StageId,
  { start, bell, at, exit, also = [], village: own }: Plan,
): StageMap {
  const { region } = STAGES[id]
  const { pois, usables = [], handPacks = [], districts, gates, heatables } = VALLEY_LAYOUT
  const folk: FolkSpot[] = []
  const village: StageVillage = {
    ...{ bell, at, near: 15, far: 34, folk, paths: [] },
    board: { x: at.x + 4, z: at.z - 6, facing: toRadians(45), radius: 1 },
    ...own,
  }
  const kept: PoiDef[] = pois.filter((poi) => poi.region === region || also.includes(poi.id))
  // 새 지점이 놓일 때까지 마을의 곁종과 끝 보스의 터를 여기 세운다
  if (!kept.some((each) => each.id === bell)) {
    kept.push({
      ...{ id: bell, kind: 'sideBell', region, district: null, at: { x: at.x + 6, z: at.z } },
      ...{ facing: CAMERA, template: 'baseline', main: true },
    })
  }
  const { boss, yard } = STAGES[id]
  const deep = VALLEY_LAYOUT.deepYards?.find((each) => each.boss === boss)
  if (deep && id === 'stage.pond')
    kept.push({ ...deep, id: yard, template: 'baseline', main: true })
  const has = (poi: PoiId | undefined) => kept.some((each) => each.id === poi)
  const isHere = (spot: Readonly<Vec2>) => oldRegionAt(spot) === region
  const place = exit && { ...exit, facing: CAMERA, radius: 1.6 }
  return {
    id,
    layout: {
      ...VALLEY_LAYOUT,
      start,
      pois: kept,
      templates: {
        ...VALLEY_LAYOUT.templates,
        baseline: { radius: 8, structures: [], spawns: [] },
      },
      gates: gates.filter(({ kind, yard }) =>
        kind === 'yardGate' ? has(yard) : kind === 'coldGate' ? id === 'stage.pond' : true,
      ),
      districts: districts.filter((each) => has(each.bell)),
      heatables: heatables.filter(({ kind, at: spot }) => kind === 'wedge' || isHere(spot)),
      handPacks: handPacks.filter((each) => (each.poi ? has(each.poi) : isHere(each.at))),
      deepYards: VALLEY_LAYOUT.deepYards?.filter(
        (each) => each.region === region && each.boss !== STAGES[id].boss,
      ),
      usables: [
        ...(usables.some((each) => each.poi === bell && each.kind === 'bell')
          ? []
          : [{ kind: 'bell' as const, poi: bell, x: at.x + 6, z: at.z, radius: 1 }]),
        ...usables.filter(({ kind, poi }) => kind !== 'npc' && kind !== 'board' && has(poi)),
        ...villageUses(village),
        ...(place ? [exitUse(bell, place)] : []),
      ],
    },
    terrains: VALLEY_TERRAINS,
    village,
    exit: place,
  }
}
