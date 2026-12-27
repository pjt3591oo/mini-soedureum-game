// 리그: 외형은 모두 createVisual을 거친다(05의 11.1절, T-21). 몸마다의 파트와 동작은 rigs/에 있다.

import type { RegionId } from '../../shared/ids.ts'
import type { ShapeId } from '../build/partMesh.ts'
import { SHAMBLER_REGIONS } from './regionLooks.ts'
import { anvilBack } from './rigs/anvilBack.ts'
import { ashUrn } from './rigs/ashUrn.ts'
import { bellTongue } from './rigs/bellTongue.ts'
import { castGuard } from './rigs/castGuard.ts'
import { cauldronKeeper } from './rigs/cauldronKeeper.ts'
import { charHound } from './rigs/charHound.ts'
import { charMother } from './rigs/charMother.ts'
import { crucibleRat } from './rigs/crucibleRat.ts'
import { eliteRoom } from './rigs/elites.ts'
import { frostBell } from './rigs/frostBell.ts'
import { gaffer } from './rigs/gaffer.ts'
import { galeKite } from './rigs/galeKite.ts'
import { gearRoom } from './rigs/gear.ts'
import { greatBellows } from './rigs/greatBellows.ts'
import { ironCart } from './rigs/ironCart.ts'
import { PLAYER_CHAINS, PLAYER_VISUALS } from './rigs/jobs.ts'
import { kindler } from './rigs/kindler.ts'
import { lampBearer } from './rigs/lampBearer.ts'
import { lidbearer } from './rigs/lidbearer.ts'
import { logThrower } from './rigs/logThrower.ts'
import { lump } from './rigs/lump.ts'
import { lunger } from './rigs/lunger.ts'
import { millWheel, wheelet } from './rigs/millWheel.ts'
import { mudHopper } from './rigs/mudHopper.ts'
import { needler } from './rigs/needler.ts'
import { oldRinger } from './rigs/oldRinger.ts'
import { scrapThief } from './rigs/scrapThief.ts'
import { shambler } from './rigs/shambler.ts'
import { PROP_ROOM } from './rigs/skillProps.ts'
import { slagCrab } from './rigs/slagCrab.ts'
import { sledger } from './rigs/sledger.ts'
import { smith } from './rigs/smith.ts'
import { sootSweep } from './rigs/sootSweep.ts'
import { sparker } from './rigs/sparker.ts'
import { spewer } from './rigs/spewer.ts'
import type { Visual } from './rigs/visual.ts'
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
  'enemy.crucibleRat': crucibleRat,
  'enemy.lampBearer': lampBearer,
  'enemy.wallHand': wallHand,
  'enemy.sootSweep': sootSweep,
  'boss.oldRinger': oldRinger,
}

/** 아직 리그가 없는 적은 비틀쇠로 본다 */
export const createVisual = (id: string): Visual => VISUALS[id] ?? shambler
export const RIG_IDS = Object.keys(VISUALS)
/** 지역마다의 비틀쇠. 혹만 그 지역의 조각으로 바꾼다 */
const REGION_SHAMBLERS = Object.fromEntries(
  Object.entries(SHAMBLER_REGIONS).map(([region, { hump }]) => [
    region,
    {
      ...shambler,
      parts: shambler.parts.map((part) =>
        part.shape === 'shamblerHump' ? { ...part, shape: hump } : part,
      ),
    },
  ]),
) as unknown as Record<RegionId, Visual>
export const visualIn = (id: string, region: RegionId | null): Visual =>
  id === 'enemy.shambler' && region ? REGION_SHAMBLERS[region] : createVisual(id)
/** 그 적이 가질 수 있는 모든 모습 */
export const visualsOf = (id: string): readonly Visual[] =>
  id === 'enemy.shambler' ? [shambler, ...Object.values(REGION_SHAMBLERS)] : [createVisual(id)]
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
/** 형상 하나에 필요한 칸. 보스는 한 번에 하나뿐이다 */
export const roomFor = (shape: ShapeId, enemies: number): number =>
  Math.max(
    eliteRoom(shape),
    ...RIG_IDS.filter((id) => id !== 'player').map(
      (id) => usesOf(shape, id) * (id.startsWith('boss.') ? 1 : enemies),
    ),
  )
export const createPose = (): Pose => new Float32Array(POSE_SIZE)
