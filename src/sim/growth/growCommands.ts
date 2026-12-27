// 넓힌 성장의 명령 가운데 능력치, 스킬, 문양, 지도의 가지(spec/growth.md의 9.1절). 거절하면 상태는 그대로다.

import { PASSIVE_IDS } from '../../data/passives.ts'
import type { MapMark, SkillSlotIndex } from '../../shared/growth.ts'
import {
  ATTRIBUTE_IDS,
  type AttributeId,
  type MapMarkKind,
  type PassiveId,
  SKILL_BRANCHES,
  type SkillBranch,
} from '../../shared/growthIds.ts'
import { attributeCapAt, BRANCH_RANK, boughtFrom, MARKS_MAX } from '../../shared/growthLimits.ts'
import type { EngravingId, SkillId } from '../../shared/ids.ts'
import type { RejectReason } from '../../shared/types.ts'
import { trimTempers } from '../combat/tempers.ts'
import type { SimContext } from '../context.ts'
import { doffSkill, rebuildRules, wearSkill } from '../player/build.ts'
import { requestSave } from '../pond/rewards.ts'
import { type RunState, refreshGear } from '../pond/run.ts'
import { atBell, canTidy, skillLockOf } from '../pond/use.ts'
import { ENGRAVING_TIERS, SKILL_IDS } from '../save/catalog.ts'
import { attributePointsLeft, spendSuggested } from './attributes.ts'
import { changeJob } from './changeJob.ts'
import type { GrowCommand } from './commands.ts'
import { engrave } from './level.ts'
import { nextRank, passiveLock, rankLock } from './skillPoints.ts'
import { noAttributes, passiveRank, rankOf } from './state.ts'
import { travel } from './travel.ts'

/** 다시 나누는 값. 레벨 4까지는 거저다 */
export const resetCost = (level: number): number => (level <= 4 ? 0 : 20 * level)

const MARK_KINDS: readonly MapMarkKind[] = ['cross', 'ring', 'square', 'wedge', 'star', 'flag']
/** 땅의 한 변(m). 끝 좌표는 땅 밖이라 저장도 받지 않는다 */
const LAND_SIZE = 1024

export function applyGrow(
  ctx: SimContext,
  run: RunState,
  command: GrowCommand,
): RejectReason | null {
  switch (command.type) {
    case 'spendAttribute':
      return spendAttribute(ctx, run, command.attribute, command.points)
    case 'spendSuggested':
      return spendAll(ctx, run)
    case 'resetAttributes':
      return resetAttributes(ctx, run)
    case 'rankSkill':
      return rankSkill(ctx, run, command.skill)
    case 'chooseBranch':
      return chooseBranch(ctx, run, command.skill, command.branch)
    case 'rankPassive':
      return rankPassive(ctx, run, command.passive)
    case 'resetSkills':
      return resetSkills(ctx, run)
    case 'unequipSkill':
      return unequipSkill(ctx, run, command.slot)
    case 'engrave':
      return engraveOne(ctx, run, command.engraving)
    case 'travel':
      return travel(ctx, run, command.bell)
    case 'changeJob':
      return changeJob(ctx, run, command.job)
    case 'placeMark':
      return placeMark(run, command.mark)
    case 'removeMark':
      if (!run.growth.marks[command.index]) return 'invalid'
      run.growth.marks = run.growth.marks.filter((_, i) => i !== command.index)
      return null
  }
}

// ── 능력치 ──

function setAttributes(ctx: SimContext, run: RunState, next: Record<AttributeId, number>): null {
  run.growth.attributes = next
  refreshGear(ctx.state.player, run)
  requestSave(ctx, run, 'skill')
  return null
}

function spendAttribute(
  ctx: SimContext,
  run: RunState,
  id: AttributeId,
  points: number,
): RejectReason | null {
  if (!ATTRIBUTE_IDS.includes(id) || !Number.isInteger(points) || points < 1) return 'invalid'
  if (!canTidy(ctx)) return 'foe'
  const { level } = ctx.state.player
  const { attributes } = run.growth
  if (points > attributePointsLeft(level, run.growth)) return 'points'
  if (attributes[id] + points > attributeCapAt(level)) return 'cap'
  return setAttributes(ctx, run, { ...attributes, [id]: attributes[id] + points })
}

function spendAll(ctx: SimContext, run: RunState): RejectReason | null {
  if (!canTidy(ctx)) return 'foe'
  const { level } = ctx.state.player
  if (attributePointsLeft(level, run.growth) <= 0) return 'points'
  return setAttributes(ctx, run, spendSuggested(level, run.growth.attributes))
}

/** 다시 나눌 수 있으면 값을 치르고 null이다 */
function payReset(ctx: SimContext, run: RunState): RejectReason | null {
  if (!canTidy(ctx)) return 'foe'
  if (!atBell(ctx)) return 'notAtBell'
  const cost = resetCost(ctx.state.player.level)
  if (run.scrap < cost) return 'materials'
  run.scrap -= cost
  return null
}

const resetAttributes = (ctx: SimContext, run: RunState): RejectReason | null =>
  payReset(ctx, run) ?? setAttributes(ctx, run, noAttributes())

// ── 스킬 ──

function rankSkill(ctx: SimContext, run: RunState, skill: SkillId): RejectReason | null {
  if (!SKILL_IDS.includes(skill)) return 'invalid'
  if (!canTidy(ctx)) return 'foe'
  const { player } = ctx.state
  const lock = rankLock(player.level, run, skill)
  if (lock) return lock
  const { x, z } = player
  if (run.skills.includes(skill)) {
    const rank = nextRank(run, skill)
    run.growth.ranks = { ...run.growth.ranks, [skill]: rank }
    ctx.emit({ type: 'skillRanked', skill, rank, x, z })
  } else {
    run.skills = [...run.skills, skill].sort()
    run.growth.ranks = { ...run.growth.ranks, [skill]: 1 }
    // 도편수와 싸우는 동안에는 익히기만 한다
    const empty = skillLockOf(ctx.state) ? -1 : player.skills.findIndex(({ id }) => id === null)
    if (empty >= 0) wearSkill(player, empty as SkillSlotIndex, skill)
    ctx.emit({ type: 'skillLearned', skill, equipped: empty >= 0, x, z })
  }
  requestSave(ctx, run, 'skill')
  return null
}

/** 거저 바꾼다. 2단계부터 고른다 */
function chooseBranch(
  ctx: SimContext,
  run: RunState,
  skill: SkillId,
  branch: SkillBranch,
): RejectReason | null {
  if (!SKILL_IDS.includes(skill) || !SKILL_BRANCHES.includes(branch)) return 'invalid'
  if (!canTidy(ctx)) return 'foe'
  if (!run.skills.includes(skill)) return 'unavailable'
  if (rankOf(run, skill) < BRANCH_RANK) return 'level'
  if (run.growth.branches[skill] === branch) return null
  run.growth.branches = { ...run.growth.branches, [skill]: branch }
  requestSave(ctx, run, 'skill')
  return null
}

function rankPassive(ctx: SimContext, run: RunState, passive: PassiveId): RejectReason | null {
  if (!PASSIVE_IDS.includes(passive)) return 'invalid'
  if (!canTidy(ctx)) return 'foe'
  const { player } = ctx.state
  const lock = passiveLock(player.level, run, passive)
  if (lock) return lock
  const rank = (passiveRank(run, passive) + 1) as 1 | 2 | 3
  run.growth.passives = { ...run.growth.passives, [passive]: rank }
  refreshPassives(ctx, run)
  requestSave(ctx, run, 'skill')
  return null
}

function refreshPassives({ state: { player } }: SimContext, run: RunState): void {
  refreshGear(player, run)
  rebuildRules(player, run)
}

/** 점수로 익힌 스킬은 잊고 칸에서도 빠진다. 제단의 스킬과 직업의 첫 고유 스킬은 1단계로 남는다 */
function resetSkills(ctx: SimContext, run: RunState): RejectReason | null {
  const denied = skillLockOf(ctx.state) ?? payReset(ctx, run)
  if (denied) return denied
  const { player } = ctx.state
  player.skills.forEach(({ id }, slot) => {
    if (id && boughtFrom(id) !== null) doffSkill(player, slot)
  })
  if (player.benched) {
    player.benched = player.benched.filter(({ id }) => !id || boughtFrom(id) === null)
    if (player.benched.length === 0) delete player.benched
  }
  run.skills = run.skills.filter((id) => boughtFrom(id) === null)
  Object.assign(run.growth, { ranks: {}, branches: {}, passives: {} })
  refreshPassives(ctx, run)
  requestSave(ctx, run, 'skill')
  return null
}

function unequipSkill(ctx: SimContext, run: RunState, slot: number): RejectReason | null {
  const { player } = ctx.state
  if (!player.skills[slot]) return 'invalid'
  // 도편수와의 싸움이 먼저다. 가까이 있어도 화면의 잠금 줄과 같은 까닭을 알린다
  const lock = skillLockOf(ctx.state)
  if (lock) return lock
  if (!canTidy(ctx)) return 'foe'
  if (player.skills[slot].id === null) return null
  doffSkill(player, slot)
  requestSave(ctx, run, 'skill')
  return null
}

function engraveOne(ctx: SimContext, run: RunState, id: EngravingId): RejectReason | null {
  const index = ENGRAVING_TIERS.findIndex(({ pair }) => pair.includes(id))
  if (index < 0) return 'invalid'
  if (!canTidy(ctx)) return 'foe'
  const { player } = ctx.state
  if (player.level < ENGRAVING_TIERS[index].level) return 'level'
  if (run.engravings[index] === id) return null
  const near = atBell(ctx)
  if (run.engravings[index] !== null && !near) return 'notAtBell'
  const next = engrave(player.level, run.engravings, id, near)
  if (!next) return 'unavailable'
  run.engravings = next
  rebuildRules(player, run)
  trimTempers(ctx)
  ctx.emit({ type: 'engraved', engraving: id, x: player.x, z: player.z })
  requestSave(ctx, run, 'skill')
  return null
}

// ── 지도 ──

/** 표식은 저장을 부르지 않는다. 다음 저장에 실린다 */
function placeMark(run: RunState, { kind, x, z }: MapMark): RejectReason | null {
  const isInside = (at: number) => Number.isInteger(at) && at >= 0 && at < LAND_SIZE
  if (!MARK_KINDS.includes(kind) || !isInside(x) || !isInside(z)) return 'invalid'
  if (run.growth.marks.length >= MARKS_MAX) return 'full'
  run.growth.marks = [...run.growth.marks, { kind, x: x + 0, z: z + 0 }]
  return null
}
