// 쐐기 의식(01의 14.4절). 받침에 F로 끼우고, 두드려 달군 뒤 백열에서 강공격으로 박는다. 식은 쇠문과 같은 문법이다.
// 끼우고 박지 않은 쐐기는 든 것이다. 저장에는 꺾은 도편수와 박은 수만 남으므로, 불러오면 다시 손에 있다.
import { HOT_GATE, WEDGE } from '../../data/places.ts'
import { bandAtLeast } from '../../data/player.ts'
import { stageOfBoss } from '../../data/stages.ts'
import type { WorldLayout } from '../../data/world/worldDef.ts'
import type { ForemanId } from '../../shared/ids.ts'
import type { Shape, Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { wearRattle } from '../player/build.ts'
import { rattleRings, SKILL_SLOTS } from '../save/catalog.ts'
import { clearStage } from '../stage/stage.ts'
import { setProgressGates, setSootStage } from '../world/doors.ts'
import { overlapsShape } from '../world/shapes.ts'
import { HEAT_OF } from './gates.ts'
import { requestSave } from './rewards.ts'
import type { RunState, WedgeState } from './run.ts'

export const NO_WEDGE: Readonly<WedgeState> = { seated: false, heat: 0, left: 0 }

/** 꺾은 도편수의 쐐기를 아직 박지 않았는가. 받침에 끼운 것도 든 것으로 친다 */
export const isHolding = (beaten: readonly unknown[], wedgesDriven: number): boolean =>
  beaten.length > wedgesDriven

/**
 * 박지 않은 쐐기가 누구의 것인가. 들지 않았으면 null이다. 하나만 꺾었으면 그의 것이고, 둘째부터는 꺾을 때
 * `wedgeFrom`에 적는다. 적히지 않은 저장은 놀이에서 나오지 않는다
 */
export function wedgeOwner(
  beaten: readonly ForemanId[],
  { wedgesDriven, wedgeFrom }: Readonly<Pick<RunState, 'wedgesDriven' | 'wedgeFrom'>>,
): ForemanId | null {
  if (!isHolding(beaten, wedgesDriven)) return null
  return wedgeFrom ?? beaten[beaten.length - 1]
}

/** 든 쐐기의 받침. 쐐기의 주인이 사는 스테이지의 출구에만 있다. 받침이 여럿이면 박은 차례대로 채운다 */
export function nextSocket(
  layout: WorldLayout,
  beaten: readonly ForemanId[],
  run: Readonly<Pick<RunState, 'wedgesDriven' | 'wedgeFrom'>>,
): Vec2 | undefined {
  const owner = wedgeOwner(beaten, run)
  if (!owner || !layout.pois.some(({ boss }) => boss === owner)) return undefined
  const sockets = layout.heatables.filter(({ kind }) => kind === 'wedge')
  return sockets[Math.min(run.wedgesDriven, sockets.length - 1)]?.at
}

/** 6단계. 다음 받침에 끼운다 */
export function seatWedge(ctx: SimContext, run: RunState, { x, z }: Readonly<Vec2>): void {
  run.wedge = { ...NO_WEDGE, seated: true }
  ctx.emit({ type: 'wedgeSeated', index: run.wedgesDriven, x, z })
  requestSave(ctx, run, 'wedge')
}

/** 8단계. 휘두름이 끼운 쐐기에 닿았으면 true다. 박히는지는 이 타격의 열기를 더하기 전의 열색으로 정한다 */
export function strikeWedge(
  ctx: SimContext,
  shape: Shape,
  facing: number,
  heavy: boolean,
): boolean {
  const { player, run } = ctx.state
  const { land } = ctx.world
  if (!run?.wedge.seated || !land) return false
  const at = nextSocket(land.layout, ctx.state.land?.beaten ?? [], run)
  if (!at || !overlapsShape(shape, player.x, player.z, facing, at.x, at.z, WEDGE.radius))
    return false
  const heat = HEAT_OF[player.band]
  run.wedge.heat = Math.max(run.wedge.heat, heat) as 1 | 2 | 3
  run.wedge.left = HOT_GATE.coolTicks
  ctx.emit({ type: 'wedgeStruck', index: run.wedgesDriven, heat, heavy, facing, ...at })
  if (heavy && bandAtLeast(player.band, 'white')) driveWedge(ctx, run, at)
  return true
}

/** 그을음 단이 내려가고 둑이 걷히고 방울 고리가 는다. 저장한다 */
function driveWedge(ctx: SimContext, run: RunState, at: Readonly<Vec2>): void {
  const { state, world } = ctx
  if (!state.land || !world.land) return
  const index = run.wedgesDriven
  const owner = wedgeOwner(state.land.beaten, run)
  run.wedgesDriven = (index + 1) as 1 | 2 | 3
  delete run.wedgeFrom
  run.wedge = { ...NO_WEDGE }
  const sootStage = (3 - run.wedgesDriven) as 0 | 1 | 2
  setSootStage(ctx, sootStage)
  setProgressGates(ctx, false)
  fillRing(ctx, run)
  openFourth(ctx)
  ctx.emit({ type: 'wedgeDriven', index, sootStage, ...at })
  if (owner) ctx.emit({ type: 'regionFinished', boss: owner, index, ...at })
  if (owner === 'boss.charMother') ctx.emit({ type: 'forestFinished', ...at })
  if (run.wedgesDriven === 3) ctx.emit({ type: 'allWedgesDriven', ...at })
  if (owner) clearStage(ctx, run, stageOfBoss(owner), at)
  requestSave(ctx, run, 'wedge')
}

/** 첫 쐐기가 넷째 스킬 칸을 연다(spec/growth.md의 5.1절) */
function openFourth({ state: { player } }: SimContext): void {
  if (player.skills.length > SKILL_SLOTS) return
  player.skills = [...player.skills, { id: null, cooldownLeft: 0, cooldownTicks: 0 }]
}

/** 새로 열린 고리가 비어 있으면 가지고도 달지 못한 방울을 단다. 다른 것은 곁종에서 고른다 */
function fillRing({ state: { player } }: SimContext, run: RunState): void {
  const ring = rattleRings(run.wedgesDriven) - 1
  const spare = run.rattles.find((id) => !player.rings.includes(id))
  if (player.rings[ring] === null && spare) wearRattle(player, ring, spare, run)
}

/** 14단계. 달군 쐐기가 한 단씩 식는다 */
export function coolWedge({ state: { run } }: SimContext): void {
  if (!run || run.wedge.heat === 0 || --run.wedge.left > 0) return
  run.wedge.heat = (run.wedge.heat - 1) as 0 | 1 | 2
  run.wedge.left = run.wedge.heat > 0 ? HOT_GATE.coolTicks : 0
}
