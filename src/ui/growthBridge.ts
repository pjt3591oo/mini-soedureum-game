// 넓힌 성장의 계기에 쓰는 시그널(spec/growth.md의 7.4절). 화면에 보이는 단으로 나눠, 바뀔 때만 다시 그린다.
import { batch, signal } from '@preact/signals'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { SetStoreData } from '../shared/growth.ts'
import type {
  AilmentId,
  EffectId,
  FoeEffectId,
  SetId,
  SkillBranch,
  UsableGoodId,
} from '../shared/growthIds.ts'
import { BRANCH_RANK } from '../shared/growthLimits.ts'
import type { EnemyId, SkillId } from '../shared/ids.ts'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import type { ShownEffect } from './effectIcon.tsx'
import { FOE_SHOWN } from './foeEffects.ts'
import { opened, pointsOn, tabsOf } from './openTabs.ts'
import { skillNumbers } from './tidy/skillFacts.ts'

/** 채움을 이만큼의 단으로 나눈다 */
const STEPS = 20
/** 끝나기 전에 옅어지는 때를 놓치지 않게 0.5초 단위로 적는다 */
const LEFT_STEP = 30

/** `id|남은 틱|비율|겹|해로움`. 끝이 없으면 남은 틱이 `-`이다 */
const packEffect = ({ id, left, left01, stacks, harmful }: ShownEffect) =>
  [
    id,
    left === null ? '-' : Math.ceil(left / LEFT_STEP) * LEFT_STEP,
    Math.ceil(left01 * STEPS) / STEPS,
    stacks,
    harmful ? 1 : 0,
  ].join('|')
export const readEffects = (packed: string): ShownEffect[] =>
  packed === ''
    ? []
    : packed.split(',').map((each) => {
        const [id, left, left01, stacks, harmful] = each.split('|')
        return {
          ...{ id: id as EffectId, left: left === '-' ? null : Number(left) },
          ...{ left01: Number(left01), stacks: Number(stacks), harmful: harmful === '1' },
        }
      })

/** 뜨임 → 이로운 것 → 해로운 것 */
const orderOf = ({ id, harmful }: Pick<ShownEffect, 'id' | 'harmful'>) =>
  harmful ? 2 : id.startsWith('temper.') ? 0 : 1

export interface QuickSlot {
  good: UsableGoodId
  count: number
}

/** 안내 줄에 잠깐 뜨는 것 */
export type GrowthLine =
  | { kind: 'ailment'; id: AilmentId }
  | { kind: 'denied'; reason: Extract<SimEvent, { type: 'goodDenied' }>['reason'] }
  | { kind: 'ranked'; skill: SkillId; rank: number }
const LINE_SECONDS = { ailment: 6, denied: 1.5, ranked: 3 } as const
/** 갈래를 고를 수 있게 된 알림은 읽을 새를 준다 */
const BRANCH_SECONDS = 7

export function createGrowthBridge() {
  const hud = {
    /** 회차의 상태 줄을 쓴다. 아니면 옛 뜨임 줄이다 */
    on: signal(false),
    effects: signal(''),
    /** 벌이 모으고 있는 것. `벌:지금:가장 많이`를 쉼표로 잇는다 */
    stores: signal(''),
    /** 방벽이 최대 생명에서 차지하는 비율 */
    barrier01: signal(0),
    /** 빠른 칸 넷. `물건:수`를 쉼표로 잇고 빈 칸은 비운다. 아직 열리지 않았으면 null이다 */
    quick: signal<string | null>(null),
    goodCooldown01: signal(0),
    /** 스킬 칸 넷. `스킬:단계:갈래:재사용(초)`를 쉼표로 잇고 빈 칸은 비운다 */
    skills: signal(''),
    /** 거저 잇는 스킬. `스킬:남은 비율:차례`이고 없으면 비운다 */
    again: signal(''),
    /** `적|상태:겹,상태:겹`. 없으면 빈 문자열이다 */
    foe: signal(''),
    /** 그 적의 `enemies` 칸. 없으면 -1이다 */
    foeAt: signal(-1),
    /** 쓸 점수의 합 */
    points: signal(0),
    /** 쓸 점수나 고를 것이 있는 탭. 쉼표로 잇는다 */
    pointTabs: signal(''),
    line: signal<GrowthLine | null>(null),
  }
  const known = new Set<EffectId>()
  let lineUntil = 0

  return {
    hud,
    publish(view: SimView, events: readonly SimEvent[]) {
      const { run, player } = view
      const growth = run?.growth
      const now = view.time.tick / TICKS_PER_SEC
      const tell = (line: GrowthLine) => {
        hud.line.value = line
        const isOpen = line.kind === 'ranked' && line.rank === BRANCH_RANK
        lineUntil = now + (isOpen ? BRANCH_SECONDS : LINE_SECONDS[line.kind])
      }
      batch(() => {
        hud.on.value = growth !== undefined
        if (!run || !growth) return
        hud.effects.value = growth.effects
          .toSorted((a, b) => orderOf(a) - orderOf(b))
          .map(packEffect)
          .join(',')
        hud.stores.value = (growth.setStores ?? [])
          .map(({ set, now, most }) => `${set}:${now}:${most}`)
          .join(',')
        const barrier = growth.effects.find(({ id }) => id === 'boon.barrier')?.amount ?? 0
        hud.barrier01.value = Math.min(Math.ceil((barrier / player.healthMax) * 100) / 100, 1)
        hud.quick.value = opened(run).quick
          ? growth.quick.map((id) => (id ? `${id}:${growth.goods[id] ?? 0}` : '')).join(',')
          : null
        hud.goodCooldown01.value = Math.ceil(growth.goodCooldown01 * STEPS) / STEPS
        const cooldown = growth.sheet.find(({ id }) => id === 'sheet.cooldown')?.value ?? 0
        hud.skills.value = player.skills
          .map(({ id }) =>
            id
              ? [
                  id,
                  growth.ranks[id] ?? 1,
                  growth.branches[id] ?? '',
                  skillNumbers(id, growth.ranks[id] ?? 1, { power: 0, skillPower: 0, cooldown })
                    .cooldown,
                ].join(':')
              : '',
          )
          .join(',')
        const { again } = player
        hud.again.value = again
          ? `${again.skill}:${Math.ceil((again.left / again.total) * STEPS) / STEPS}:${again.turn}`
          : ''
        hud.foe.value = foeOf(view)
        hud.foeAt.value = hud.foe.value === '' ? -1 : (growth.foe?.target.index ?? -1)
        hud.points.value = tabsOf(run).reduce((sum, tab) => sum + pointsOn(tab, run), 0)
        hud.pointTabs.value = tabsOf(run)
          .filter((tab) => pointsOn(tab, run) > 0)
          .join(',')
        for (const event of events) {
          if (event.type === 'effectStarted' && event.id.startsWith('ailment.')) {
            if (!known.has(event.id)) tell({ kind: 'ailment', id: event.id as AilmentId })
            known.add(event.id)
          } else if (event.type === 'goodDenied') tell({ kind: 'denied', reason: event.reason })
          else if (event.type === 'skillRanked') {
            tell({ kind: 'ranked', skill: event.skill, rank: event.rank })
          }
        }
        if (now >= lineUntil) hud.line.value = null
      })
    },
  }
}
export type GrowthHud = ReturnType<typeof createGrowthBridge>['hud']

function foeOf({ run, enemies }: SimView): string {
  const foe = run?.growth?.foe
  const enemy = foe && enemies[foe.target.index]
  if (!foe || !enemy?.alive) return ''
  const shown = foe.effects.filter(({ id }) => FOE_SHOWN.includes(id))
  if (shown.length === 0) return ''
  return `${enemy.id}|${shown.map(({ id, stacks }) => `${id}:${stacks}`).join(',')}`
}
export function readFoe(packed: string): {
  enemy: EnemyId
  effects: { id: FoeEffectId; stacks: number }[]
} | null {
  if (packed === '') return null
  const [enemy, effects] = packed.split('|')
  return {
    enemy: enemy as EnemyId,
    effects: effects.split(',').map((each) => {
      const [id, stacks] = each.split(':')
      return { id: id as FoeEffectId, stacks: Number(stacks) }
    }),
  }
}
export const readStores = (packed: string): SetStoreData[] =>
  packed === ''
    ? []
    : packed.split(',').map((each) => {
        const [set, now, most] = each.split(':')
        return { set: set as SetId, now: Number(now), most: Number(most) }
      })
export interface SkillSlot {
  id: SkillId
  rank: number
  branch: SkillBranch | null
  /** 초 */
  cooldown: number
}
export const readSkills = (packed: string): (SkillSlot | null)[] =>
  packed.split(',').map((each) => {
    if (each === '') return null
    const [id, rank, branch, cooldown] = each.split(':')
    return {
      ...{ id: id as SkillId, rank: Number(rank), cooldown: Number(cooldown) },
      branch: branch === '' ? null : (branch as SkillBranch),
    }
  })
export function readAgain(packed: string): { skill: SkillId; share: number; turn: number } | null {
  if (packed === '') return null
  const [skill, share, turn] = packed.split(':')
  return { skill: skill as SkillId, share: Number(share), turn: Number(turn) }
}
export const readQuick = (packed: string): (QuickSlot | null)[] =>
  packed.split(',').map((each) => {
    if (each === '') return null
    const [good, count] = each.split(':')
    return { good: good as UsableGoodId, count: Number(count) }
  })
