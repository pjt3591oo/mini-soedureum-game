// 진행에 따라 열리고 닫히는 것과 적 레벨(01의 14.2~14.5절). 월드 데이터만 보고 정한다.
import { tierLevels } from '../../data/echo.ts'
import { POND_LEVELS } from '../../data/levels.ts'
import type { GateDef, LevelRange, PoiDef, WorldLayout } from '../../data/world/worldDef.ts'
import type { BankId, BossId, PoiId } from '../../shared/ids.ts'
import type { Vec2 } from '../../shared/types.ts'
import { inCourtyard } from './packs.ts'

export interface Progress {
  /** 꺾은 도편수 */
  slain: readonly BossId[]
  /** 꺾고 얻은 쐐기를 아직 박지 않았다 */
  holding: boolean
  coldGateOpen: boolean
}

/** 3(짙음)에서 박은 쐐기마다 한 단 내려간다 */
export const sootStage = ({ slain, holding }: Progress): number =>
  3 - slain.length + (holding ? 1 : 0)

/** 그을음 단이 `stage`일 때 걷혀 있는가. 배치에 없는 둑은 늘 걷혀 있다 */
export function clearsAt(layout: WorldLayout, id: BankId, stage: number): boolean {
  const bank = layout.banks.find((each) => each.id === id)
  return !bank || stage <= bank.clearsAt
}

export const isBankOpen = (layout: WorldLayout, id: BankId, progress: Progress): boolean =>
  clearsAt(layout, id, sootStage(progress))

export function isGateOpen(layout: WorldLayout, gate: GateDef, progress: Progress): boolean {
  switch (gate.opens.need) {
    case 'heatable':
      return progress.coldGateOpen
    case 'sootStage':
      return sootStage(progress) <= gate.opens.at
    case 'noWedgeInHand': {
      const boss = layout.pois.find(({ id }) => id === gate.yard)?.boss
      return !progress.holding || (boss !== undefined && progress.slain.includes(boss))
    }
  }
}

/** 갈 수 있는 POI. 길잡이는 이 목록에 있는 것만 가리킨다. 식은 쇠문 앞에는 POI가 없다 */
export function openPois(layout: WorldLayout, progress: Progress): PoiDef[] {
  if (!progress.coldGateOpen) return []
  return layout.pois.filter((poi) => {
    if (poi.behind && !isBankOpen(layout, poi.behind, progress)) return false
    return layout.gates.every((gate) => gate.yard !== poi.id || isGateOpen(layout, gate, progress))
  })
}

export interface EnemyLevels {
  common: LevelRange
  elite: number
  foreman: number
}

/** 못골과 안뜰을 뺀 곳의 레벨(01의 14.3절). 되울림(`tier`)이면 땅 어디나 그 단계의 레벨이다 */
export function enemyLevels(slainCount: number, playerLevel: number, tier = 0): EnemyLevels {
  if (tier > 0) return tierLevels(tier)
  const base = Math.max(3 + 2 * slainCount, Math.min(playerLevel - 2, 9))
  return { common: [base, base + 1], elite: base + 1, foreman: base + 2 }
}

/** 못골 밖에 있지만 못골의 마지막 지점으로 센다(03의 5.2절) */
const LAST_OF_POND: PoiId = 'poi.gateBell'

/** 1회성 지점의 경험치를 셈하는 레벨과 상자의 아이템 레벨. 레벨이 고정된 못골은 정한 값이고, 밖은 그때의 적 레벨 기준이다 */
export function siteLevels(
  layout: WorldLayout,
  poi: PoiId,
  slainCount: number,
  playerLevel: number,
  tier = 0,
): { xp: number; chest: number } {
  if (tier > 0) return { xp: tierLevels(tier).common[0], chest: tierLevels(tier).chest }
  const { pois, regions, courtyard } = layout
  const place = pois.find(({ id }) => id === poi)
  const region = place?.region
  if (poi === LAST_OF_POND || regions.find(({ id }) => id === region)?.level) {
    return { xp: POND_LEVELS.sites, chest: POND_LEVELS.chest }
  }
  const [base] = enemyLevels(slainCount, playerLevel).common
  // 안뜰의 상자는 고정 범위의 가운데인 10이다(01의 14.3절)
  if (courtyard && place && inCourtyard(layout, place.at)) {
    return { xp: base, chest: Math.round((courtyard.level[0] + courtyard.level[1]) / 2) }
  }
  return { xp: base, chest: base }
}

/** 생성점의 레벨. 안뜰과 고정 레벨의 지역이 먼저다. 고정 범위의 정예는 가운데 값(못골 2, 안뜰 10)이다 */
export function levelsAt(
  layout: WorldLayout,
  spawn: Readonly<Vec2 & { region: number }>,
  slainCount: number,
  playerLevel: number,
  tier = 0,
): Pick<EnemyLevels, 'common' | 'elite'> {
  if (tier > 0) return tierLevels(tier)
  const { courtyard, regions } = layout
  const fixed =
    courtyard && inCourtyard(layout, spawn) ? courtyard.level : regions[spawn.region]?.level
  if (!fixed) return enemyLevels(slainCount, playerLevel)
  return { common: fixed, elite: Math.round((fixed[0] + fixed[1]) / 2) }
}
