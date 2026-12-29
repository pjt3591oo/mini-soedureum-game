// 리그: 외형은 모두 createVisual을 거친다(05의 11.1절, T-21). 몸마다의 파트와 동작은 rigs/에 있다.

import type { RegionId } from '../../shared/ids.ts'
import type { ShapeId } from '../build/partMesh.ts'
import { REGION_PIECES, REGION_WEARS, SHAMBLER_REGIONS } from './regionLooks.ts'
import { anvilBack } from './rigs/anvilBack.ts'
import { ashUrn } from './rigs/ashUrn.ts'
import { bellTongue } from './rigs/bellTongue.ts'
import { branchHorn } from './rigs/branchHorn.ts'
import { castGuard } from './rigs/castGuard.ts'
import { cauldronKeeper } from './rigs/cauldronKeeper.ts'
import { charHound } from './rigs/charHound.ts'
import { charMother } from './rigs/charMother.ts'
import { craneHook } from './rigs/craneHook.ts'
import { crucibleRat } from './rigs/crucibleRat.ts'
import { eliteRoom } from './rigs/elites.ts'
import { frostBell } from './rigs/frostBell.ts'
import { gaffer } from './rigs/gaffer.ts'
import { galeKite } from './rigs/galeKite.ts'
import { gearRoom } from './rigs/gear.ts'
import { greatBellows } from './rigs/greatBellows.ts'
import { icicleBack } from './rigs/icicleBack.ts'
import { ironCart } from './rigs/ironCart.ts'
import { PLAYER_CHAINS, PLAYER_VISUALS } from './rigs/jobs.ts'
import { kindler } from './rigs/kindler.ts'
import { lampBearer } from './rigs/lampBearer.ts'
import { lidbearer, lidbearers } from './rigs/lidbearer.ts'
import { logThrower } from './rigs/logThrower.ts'
import { lump } from './rigs/lump.ts'
import { lunger, lungers } from './rigs/lunger.ts'
import { millWheel, wheelet } from './rigs/millWheel.ts'
import { mireLurker } from './rigs/mireLurker.ts'
import { moldMaw } from './rigs/moldMaw.ts'
import { mudHopper } from './rigs/mudHopper.ts'
import { needler, needlers } from './rigs/needler.ts'
import { netCaster } from './rigs/netCaster.ts'
import { oilLeech } from './rigs/oilLeech.ts'
import { oldRinger } from './rigs/oldRinger.ts'
import { rimeStilt } from './rigs/rimeStilt.ts'
import { scrapThief } from './rigs/scrapThief.ts'
import { shambler, shamblers } from './rigs/shambler.ts'
import { PROP_ROOM } from './rigs/skillProps.ts'
import { slagCrab } from './rigs/slagCrab.ts'
import { slagRoller } from './rigs/slagRoller.ts'
import { sledger } from './rigs/sledger.ts'
import { smith } from './rigs/smith.ts'
import { sootSheet } from './rigs/sootSheet.ts'
import { sootSweep } from './rigs/sootSweep.ts'
import { sparker } from './rigs/sparker.ts'
import { spewer } from './rigs/spewer.ts'
import { stumpling } from './rigs/stumpling.ts'
import { part, type Visual } from './rigs/visual.ts'
import { wallHand } from './rigs/wallHand.ts'
import { POSE_SIZE, type Pose } from './skeleton.ts'

export { bodyOf, JOB_CLOTH, JOB_REACH, strikingEnd } from './rigs/jobs.ts'
export { type RigPart, SWELL, type Visual } from './rigs/visual.ts'

const VISUALS: Record<string, Visual> = {
  player: smith,
  'enemy.shambler': shambler,
  'enemy.lidbearer': lidbearer,
  'enemy.lunger': lunger,
  'boss.charMother': charMother,
  'enemy.needler': needler,
  'enemy.lump': lump,
  'boss.cauldronKeeper': cauldronKeeper,
  'boss.greatBellows': greatBellows,
  'boss.bellTongue': bellTongue,
  'enemy.sparker': sparker,
  'enemy.kindler': kindler,
  'enemy.ashUrn': ashUrn,
  'enemy.ironCart': ironCart,
  'enemy.scrapThief': scrapThief,
  'enemy.wheelet': wheelet,
  'boss.anvilBack': anvilBack,
  'boss.millWheel': millWheel,
  'enemy.mudHopper': mudHopper,
  'enemy.gaffer': gaffer,
  'enemy.charHound': charHound,
  'enemy.logThrower': logThrower,
  'enemy.slagCrab': slagCrab,
  'enemy.spewer': spewer,
  'enemy.frostBell': frostBell,
  'enemy.galeKite': galeKite,
  'enemy.castGuard': castGuard,
  'enemy.sledger': sledger,
  'enemy.mireLurker': mireLurker,
  'enemy.stumpling': stumpling,
  'enemy.oilLeech': oilLeech,
  'enemy.icicleBack': icicleBack,
  'enemy.craneHook': craneHook,
  'enemy.netCaster': netCaster,
  'enemy.branchHorn': branchHorn,
  'enemy.slagRoller': slagRoller,
  'enemy.rimeStilt': rimeStilt,
  'enemy.moldMaw': moldMaw,
  'enemy.crucibleRat': crucibleRat,
  'enemy.lampBearer': lampBearer,
  'enemy.wallHand': wallHand,
  'enemy.sootSweep': sootSweep,
  'enemy.sootSheet': sootSheet,
  'boss.oldRinger': oldRinger,
}

/** 아직 리그가 없는 적은 비틀쇠로 본다 */
export const createVisual = (id: string): Visual => VISUALS[id] ?? shambler
export const RIG_IDS = Object.keys(VISUALS)
type ByRegion = Readonly<Record<RegionId, Visual>>
const inRegions = (dress: (region: RegionId) => Visual): ByRegion =>
  Object.fromEntries(
    (Object.keys(SHAMBLER_REGIONS) as RegionId[]).map((region) => [region, dress(region)]),
  ) as unknown as ByRegion
/** 떼로 나오는 네 종의 모습. 첫째가 표준이고, 개체마다 `lookOf`(regionLooks.ts)로 고른다 */
export const LOOKS: Readonly<Record<string, readonly Visual[]>> = {
  'enemy.shambler': shamblers,
  'enemy.lidbearer': lidbearers,
  'enemy.lunger': lungers,
  'enemy.needler': needlers,
}
const looksOf = (id: string): readonly Visual[] => LOOKS[id] ?? [createVisual(id)]
/** 지역마다의 모습. 비틀쇠는 혹을 그 지역의 조각으로 바꾸고, 네 종은 그 지역의 것이 엉겨 붙는다 */
const REGIONAL: Readonly<Record<string, readonly ByRegion[]>> = {
  'enemy.shambler': looksOf('enemy.shambler').map((look) =>
    inRegions((region) => ({
      ...look,
      parts: look.parts.map((each) =>
        each.shape === 'shamblerHump' ? { ...each, shape: SHAMBLER_REGIONS[region].hump } : each,
      ),
    })),
  ),
  ...Object.fromEntries(
    Object.entries(REGION_WEARS).map(([id, { drops, at }]) => [
      id,
      looksOf(id).map((look) =>
        inRegions((region) => {
          const kept = drops ? look.parts.filter((each) => !drops(each)) : look.parts
          const worn = at.map(({ bone, ...rest }) =>
            part(REGION_PIECES[region], bone, 'none', true, rest),
          )
          return { ...look, parts: [...kept, ...worn] }
        }),
      ),
    ]),
  ),
}
/** `look`번째 모습. 모습이 하나인 적은 번호를 보지 않는다 */
export function visualIn(id: string, region: RegionId | null, look = 0): Visual {
  const looks = looksOf(id)
  const at = look % looks.length
  return (region && REGIONAL[id]?.[at][region]) || looks[at]
}
/** 그 적이 가질 수 있는 모든 모습 */
export const visualsOf = (id: string): readonly Visual[] => [
  ...looksOf(id),
  ...(REGIONAL[id] ?? []).flatMap((each) => Object.values(each)),
]
const mostIn = (visuals: readonly Visual[], shape: ShapeId): number =>
  Math.max(...visuals.map(({ parts }) => parts.filter((part) => part.shape === shape).length))
/** 한 개체가 그 형상을 쓰는 수. 플레이어는 직업, 메머리, 멘 쐐기, 끼운 장비, 스킬이 놓은 물건에 따라 달라 가장 많은 것으로 센다 */
export const usesOf = (shape: ShapeId, rig: string): number =>
  rig === 'player'
    ? Math.max(
        PROP_ROOM[shape] ?? 0,
        gearRoom(shape),
        mostIn(PLAYER_VISUALS, shape) + mostIn(PLAYER_CHAINS, shape),
      )
    : mostIn(visualsOf(rig), shape)
/** 플레이어의 상체를 이루는 형상인가 */
export const isPlayerUpper = (shape: ShapeId): boolean =>
  PLAYER_VISUALS.some(({ parts }) => parts.some((part) => part.shape === shape && part.isUpper))
/** 다리에 걸쳐 휘는 옷자락인가 */
export const isDraped = (shape: ShapeId): boolean =>
  shape === 'gearApron' ||
  PLAYER_VISUALS.some(({ parts }) => parts.some((part) => part.shape === shape && part.drapes))
/** 형상 하나에 필요한 칸. 보스는 한 번에 하나뿐이다 */
export const roomFor = (shape: ShapeId, enemies: number): number =>
  Math.max(
    eliteRoom(shape),
    ...RIG_IDS.filter((id) => id !== 'player').map(
      (id) => usesOf(shape, id) * (id.startsWith('boss.') ? 1 : enemies),
    ),
  )
export const createPose = (): Pose => new Float32Array(POSE_SIZE)
