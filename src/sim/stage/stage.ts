// 스테이지의 진행(01의 14절). 깨면 출구가 열리고, 떠나면 app이 저장으로 다음 땅을 다시 연다.
import { isStageOpen, nextStage, STAGES } from '../../data/stages.ts'
import { STAGE_MAPS, stageOfPoi } from '../../data/world/stages/index.ts'
import type { ForemanId, PoiId } from '../../shared/ids.ts'
import { STAGE_IDS, type StageCommand, type StageId } from '../../shared/stages.ts'
import type { DeepReadonly, RejectReason, Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { takeGround } from '../delve/run.ts'
import { travelLock } from '../growth/travel.ts'
import { requestSave } from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import { wedgeOwner } from '../pond/wedge.ts'
import type { SaveData } from '../save/schema.ts'
import { inOrder, stageSaveOf } from '../save/stageCodec.ts'
import { EMPTY_TRAIL } from '../save/trail.ts'
import { setGate } from '../world/doors.ts'

type Run = DeepReadonly<Pick<RunState, 'stage' | 'echo'>>

/** `held`는 든 쐐기의 주인이다. 옛 지도에서 차례를 건너 꺾은 회차도 그의 받침에 갈 수 있어야 한다 */
export const canGo = ({ stage, echo }: Run, to: StageId, held?: ForemanId | null): boolean =>
  !!echo || isStageOpen(to, stage.cleared) || (!!held && STAGES[to].boss === held)
/** 첫 스테이지를 지났는가. 벼림, 굴, 들판의 사건이 이때 열린다 */
export const isPastPond = ({ stage }: DeepReadonly<Pick<RunState, 'stage'>>): boolean =>
  stage.cleared.includes('stage.pond')

/** 깬 것으로 적고 출구의 문을 연다. 이미 깼으면 아무 일도 없다 */
export function clearStage(
  ctx: SimContext,
  run: RunState,
  stage: StageId,
  { x, z }: Readonly<Vec2>,
): void {
  if (run.stage.cleared.includes(stage)) return
  run.stage.cleared = inOrder([...run.stage.cleared, stage])
  if (stage === run.stage.now) {
    // 가라앉은 거리의 안에서 깨면 딛는 땅은 거리이고 문은 바깥에 있다
    for (const { id, opens } of STAGE_MAPS[stage].layout.gates)
      if (opens.need === 'cleared') setGate(ctx, id, true)
  }
  ctx.emit({ type: 'stageCleared', stage, next: nextStage(stage), x, z })
  if (stage === 'stage.pond') ctx.emit({ type: 'pondFinished', x, z })
  requestSave(ctx, run, 'stage')
}

export const isStageCommand = (command: { type: string }): command is StageCommand =>
  command.type === 'goStage'

/** 땅은 그대로이고 저장만 옮긴다. 거절하지 않았으면 app이 곧 다시 연다 */
export function goStage(
  ctx: SimContext,
  run: RunState,
  { to, bell }: StageCommand,
): RejectReason | null {
  const { state } = ctx
  if (!STAGE_IDS.includes(to)) return 'invalid'
  if (state.player.health <= 0 || state.ending || run.leaving) return 'unavailable'
  if (to === run.stage.now || !canGo(run, to, wedgeOwner(state.land?.beaten ?? [], run)))
    return 'unavailable'
  if (bell !== undefined && (stageOfPoi(bell) !== to || !state.land?.rung.includes(bell)))
    return 'unavailable'
  const lock = travelLock(state, run)
  if (lock) return lock === 'foe' ? 'foe' : 'unavailable'
  takeGround(ctx, run)
  run.leaving = { to, bell: bell ?? null }
  const { x, z } = state.player
  ctx.emit({ type: 'stageLeft', from: run.stage.now, to, x, z })
  requestSave(ctx, run, 'stage')
  return null
}

/** `to`에 선 저장. 떠나는 곳의 자취와 정예를 접어 두고 가는 곳의 것을 편다. 맡지 않은 의뢰는 그 마을의 판에 두고 간다 */
export function moveSave(save: SaveData, to: StageId, bell: PoiId | null = null): SaveData {
  const { now, cleared, away } = stageSaveOf(save)
  if (now === to) return save
  const { [to]: back, ...others } = away
  const { village } = STAGES[to]
  const { rung } = save.bells
  const { street, quests } = save
  const { inside: _, ...outside } = street ?? {}
  return {
    ...save,
    trail: back?.trail ?? EMPTY_TRAIL,
    world: { ...save.world, deadElites: [...(back?.deadElites ?? [])] },
    bells: { rung, lastTouched: bell ?? (rung.includes(village) ? village : null) },
    stage: {
      ...{ now: to, cleared },
      away: {
        ...others,
        [now]: { trail: save.trail, deadElites: [...save.world.deadElites] },
      },
    },
    ...(quests && { quests: { ...quests, cells: quests.cells.filter(({ taken }) => taken) } }),
    ...(street && { street: outside as typeof street }),
  }
}
