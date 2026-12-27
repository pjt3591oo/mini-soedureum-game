// 점수로 익힌 스킬과 고개 제단의 스킬을 쓰는 손. 다른 봇에 덧씌운다. 점수, 문양, 빈 칸을 정하는 것도 여기 있다.
import { enemyOf } from '../../src/data/enemies.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import type { SkillSlotIndex } from '../../src/shared/growth.ts'
import type { LearnedSkillId, PassiveId, SkillBranch } from '../../src/shared/growthIds.ts'
import { BRANCH_RANK } from '../../src/shared/growthLimits.ts'
import type { SkillId } from '../../src/shared/ids.ts'
import { DEFAULT_JOB, isJobSkill, JOB_SKILLS, type JobSkillId } from '../../src/shared/jobs.ts'
import { distance } from '../../src/shared/math.ts'
import type { MenuCommand } from '../../src/shared/types.ts'
import type { SimView } from '../../src/sim/view.ts'
import type { Bot } from './bot.ts'

/** 익히는 차례 */
const LEARN: readonly LearnedSkillId[] = [
  'skill.pinNail',
  'skill.hammerRush',
  'skill.quenchSplash',
  'skill.slagThrow',
  'skill.emberCloak',
  'skill.addedTemper',
]
const PASSIVES: readonly PassiveId[] = [
  'passive.callus',
  'passive.keenEye',
  'passive.bottleCraft',
  'passive.evenBreath',
  'passive.sparkEye',
  'passive.longArm',
]
const PRESS_AGAIN = 45

/** 쉬는 동안 할 다음 정리 하나. 할 것이 없으면 null이다 */
export function growNext({ player, run }: SimView): MenuCommand | null {
  const growth = run?.growth
  if (!run || !growth || run.skillLock || player.health <= 0) return null
  if (growth.points.attribute > 0) return { type: 'spendSuggested' }
  if (growth.nextEngraving) return { type: 'engrave', engraving: growth.nextEngraving.pair[0] }
  const empty = player.skills.findIndex(({ id }) => id === null)
  if (empty >= 0) {
    const spare = run.skills.find((id) => player.skills.every((each) => each.id !== id))
    if (spare) return { type: 'equipSkill', slot: empty as SkillSlotIndex, skill: spare }
    // 넷째 칸이 열리기 전에는 하나만 익혀 제단의 스킬이 들 칸을 남긴다
    // 직업을 주지 않은 완주는 고유 스킬 없이 간다
    const [first, ...rest] = JOB_SKILLS[run.job ?? DEFAULT_JOB]
    const own = run.skills.includes(first) ? rest : []
    const isFull =
      run.wedgesDriven === 0 && [...own, ...LEARN].some((id) => run.skills.includes(id))
    const fresh = [...own, ...LEARN].find(
      (id) => !isFull && !run.skills.includes(id) && growth.canRank.includes(id),
    )
    if (fresh) return { type: 'rankSkill', skill: fresh }
  }
  const worn = player.skills.flatMap(({ id }) => (id ? [id] : []))
  const open = worn.find((id) => (growth.ranks[id] ?? 1) >= BRANCH_RANK && !growth.branches[id])
  if (open) return { type: 'chooseBranch', skill: open, branch: BRANCHES[open] }
  const next = worn.find((id) => growth.canRank.includes(id))
  if (next) return { type: 'rankSkill', skill: next }
  const passive = PASSIVES.find((id) => growth.canRank.includes(id))
  return passive ? { type: 'rankPassive', passive } : null
}

/** 봇이 고르는 갈래. 직업마다 셋이 섞인다 */
const BRANCHES: Readonly<Record<SkillId, SkillBranch>> = {
  'skill.ringIron': 'c',
  'skill.bellowsBreath': 'c',
  'skill.sparkCast': 'c',
  'skill.anvilStance': 'a',
  'skill.runnerHook': 'a',
  'skill.echoStake': 'c',
  'skill.hammerRush': 'c',
  'skill.pinNail': 'c',
  'skill.slagThrow': 'c',
  'skill.quenchSplash': 'c',
  'skill.emberCloak': 'c',
  'skill.addedTemper': 'b',
  'skill.leapSlam': 'a',
  'skill.steamBurst': 'c',
  'skill.fullForge': 'b',
  'skill.fireball': 'c',
  'skill.fireWall': 'b',
  'skill.emberRain': 'a',
  'skill.chainWhirl': 'c',
  'skill.weightPull': 'b',
  'skill.ironBind': 'a',
  'skill.edgeDash': 'a',
  'skill.bladeFan': 'c',
  'skill.edgeFlurry': 'b',
}

/** 고유 스킬을 쓰는 거리와, 그 안에 있어야 할 적의 수. 적이 그보다 적게 남았으면 남은 수다 */
const OWN: Readonly<Record<JobSkillId, readonly [reach: number, foes: number]>> = {
  'skill.leapSlam': [8, 1],
  'skill.steamBurst': [5, 2],
  'skill.fullForge': [4, 3],
  'skill.fireball': [10, 1],
  'skill.fireWall': [6, 2],
  'skill.emberRain': [8, 3],
  'skill.chainWhirl': [4.5, 2],
  'skill.weightPull': [8, 2],
  'skill.ironBind': [7, 3],
  'skill.edgeDash': [6, 1],
  'skill.bladeFan': [5, 2],
  'skill.edgeFlurry': [5, 2],
}

/** 가장 가까운 적까지의 틈(m)과, 둘레 4.5 m 안의 적의 수로 쓸 때를 정한다 */
function isTime(id: SkillId, gap: number, around: number, { player }: SimView): boolean {
  switch (id) {
    case 'skill.pinNail':
      return gap <= 2.8
    case 'skill.hammerRush':
      return gap >= 1.5 && gap <= 4.5
    case 'skill.slagThrow':
      return gap <= 7
    case 'skill.quenchSplash':
      return around >= 2
    case 'skill.emberCloak':
      return gap <= 2
    case 'skill.addedTemper':
      return around > 0 && player.tempers.some(({ left01 }) => left01 < 0.6)
    case 'skill.runnerHook':
      return gap >= 3.5 && gap <= 10
    case 'skill.echoStake':
      return gap <= 3
    default:
      return false
  }
}

/** 때가 맞으면 새 스킬을 누른다. 나머지는 `bot`이 한다 */
export function withLearned(bot: Bot): Bot {
  let pressedAt = -PRESS_AGAIN
  return (view) => {
    const commands = bot(view)
    const { player, enemies, time } = view
    if (time.tick - pressedAt < PRESS_AGAIN) return commands
    const isFree = player.motion === 'idle' || player.motion === 'run'
    // 고유 스킬은 약공격의 뒤끝에 이어 누른다. 쉬지 않고 휘두르는 직업도 쓸 틈이 있다
    if (!isFree && !player.motion.startsWith('light')) return commands
    if (commands.some(({ type }) => type === 'skill' || type === 'roll' || type === 'use')) {
      return commands
    }
    const foes = enemies.filter(
      ({ alive, health01, id }) => alive && health01 > 0 && id !== 'enemy.sootMoths',
    )
    const gapTo = (foe: (typeof foes)[number]) => distance(foe, player) - enemyOf(foe.id).radius
    const [foe] = foes.sort((a, b) => gapTo(a) - gapTo(b))
    if (!foe) return commands
    const around = foes.filter((each) => gapTo(each) <= 4.5).length
    const isOwnTime = (id: JobSkillId) => {
      const [reach, need] = OWN[id]
      const near = foes.filter((each) => gapTo(each) <= reach).length
      return near >= Math.min(need, foes.length)
    }
    const slot = player.skills.findIndex(
      ({ id, cooldownLeft }) =>
        id &&
        cooldownLeft === 0 &&
        (isJobSkill(id) ? isOwnTime(id) : isFree && isTime(id, gapTo(foe), around, view)),
    )
    if (slot < 0) return commands
    pressedAt = time.tick
    const at = (value: number) => Math.round(value * AIM_STEPS_PER_METER)
    return [
      ...commands.filter(({ type }) => type !== 'aim'),
      { type: 'aim', x: at(foe.x), z: at(foe.z) },
      { type: 'skill', slot: slot as SkillSlotIndex },
    ]
  }
}
