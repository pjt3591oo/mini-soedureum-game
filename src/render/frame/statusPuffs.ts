// 몸에 걸린 것이 이어지는 동안의 입자와, 새 스킬이 터질 때의 입자(spec/growth.md의 4·5절). 넓게 밝히는 것은 없다.
// 해로운 상태는 몸에서 떨어지거나 새는 것으로, 이로운 것은 발밑의 결(vfx/skillMarks.ts)로 가른다.
import { CRACK } from '../../data/effects.ts'
import type { SkillId } from '../../shared/ids.ts'
import type { SimEvent } from '../../shared/types.ts'
import type { Actors } from '../actors/actors.ts'
import type { RenderView } from '../types.ts'
import { type Branch, branchIn, type SkillMarks } from '../vfx/skillMarks.ts'
import type { Puff } from './forestPuffs.ts'

type Kind = Puff['kind']
export type Burst = (
  kind: Kind,
  tick: number,
  x: number,
  y: number,
  z: number,
  radius: number,
  count: number,
  lifeTicks: number,
  size?: number,
) => void

/**
 * 몇 틱마다 무엇이 새는가. 겹이 많으면 그만큼 잦다. `up`은 땅에서의 높이(m), `moving`은 움직일 때만이다.
 * `size`는 28 m에서도 한 알씩 세어지게 키운 배율이다
 */
const LEAKS: Readonly<
  Record<
    string,
    {
      every: number
      kind: Kind
      up: number
      radius: number
      life: number
      size: number
      moving?: boolean
    }
  >
> = {
  'ailment.burn': { every: 12, kind: 'flame', up: 1.1, radius: 0.55, life: 34, size: 1.4 },
  'ailment.chill': { every: 24, kind: 'ash', up: 1.5, radius: 0.55, life: 70, size: 2.6 },
  'ailment.slow': {
    every: 12,
    kind: 'dust',
    up: 0.08,
    radius: 0.5,
    life: 34,
    size: 1.3,
    moving: true,
  },
  'ailment.cracked': { every: 28, kind: 'rustChip', up: 1.3, radius: 0.5, life: 34, size: 1.7 },
  'boon.emberCloak': { every: 7, kind: 'spark', up: 0.35, radius: 1.3, life: 34, size: 1.4 },
  'boon.whetstone': { every: 30, kind: 'spark', up: 1.3, radius: 0.4, life: 26, size: 1.6 },
}
/** 화상에는 연기가 함께 오른다 */
const SMOKE_EVERY = 34

/** 걸려 있는 동안 틱마다 부른다 */
export function leakStatuses(view: RenderView, y: number, burst: Burst): void {
  const { tick } = view.time
  const { x, z, motion } = view.player
  for (const { id, stacks } of view.run?.growth?.effects ?? []) {
    const leak = LEAKS[id]
    if (!leak || (leak.moving && motion !== 'run' && motion !== 'roll')) continue
    const every = Math.max(Math.round(leak.every / Math.max(stacks, 1)), 4)
    if (tick % every !== 0) continue
    // 한 알씩이라 몸통 둘레를 돌며 나온다. 몸 안에서 나면 가려진다
    const turn = 2.4 * Math.floor(tick / every)
    const [px, pz] = [x + leak.radius * Math.cos(turn), z + leak.radius * Math.sin(turn)]
    const count = leak.kind === 'rustChip' || leak.kind === 'ash' ? 3 : 1
    burst(leak.kind, tick, px, y + leak.up, pz, 0.3, count, leak.life, leak.size)
    if (id === 'boon.emberCloak' && branchIn(view.run, 'skill.emberCloak') === 2) {
      // 옮는 불씨는 둘레 밖으로도 튄다
      const [ox, oz] = [x + 2.2 * Math.cos(turn), z + 2.2 * Math.sin(turn)]
      burst('spark', tick, ox, y + 0.25, oz, 0.5, 2, 30, 1.4)
    }
    if (id === 'ailment.burn' && tick % SMOKE_EVERY < every) {
      burst('smoke', tick, x, y + 1.9, z, 0.25, 1, 54)
    }
  }
}

/** 이 사건의 연출을 다 했으면 true다 */
export function playGrowth(
  event: SimEvent,
  view: RenderView,
  parts: {
    marks: SkillMarks
    actors: Actors
    burst: Burst
    heightAt(x: number, z: number): number
  },
): boolean {
  const { marks, actors, burst, heightAt } = parts
  const { tick } = event
  switch (event.type) {
    case 'foeMarked': {
      const { target, stacks, x, z } = event
      // 깊은 못은 두 배로 남는다
      const isDeep = branchIn(view.run, 'skill.pinNail') === 1
      actors.nail(target, stacks, tick + CRACK.ticks * (isDeep ? 2 : 1))
      burst('rustChip', tick, x, heightAt(x, z) + 1.1, z, 0.8, 5, 34, 1.5)
      return true
    }
    case 'effectStarted': {
      const { id, x, z } = event
      const y = heightAt(x, z)
      if (id === 'ailment.burn') burst('flame', tick, x, y + 0.7, z, 0.45, 5, 28)
      else if (id === 'ailment.chill') burst('steam', tick, x, y + 0.9, z, 0.6, 3, 48)
      else if (id === 'ailment.cracked') burst('rustChip', tick, x, y + 1.1, z, 0.9, 6, 36, 1.6)
      else if (id === 'ailment.slow') burst('dust', tick, x, y + 0.1, z, 0.9, 7, 40)
      else if (id.startsWith('boon.') && id !== 'boon.emberCloak') {
        marks.ring('gather', tick, x, z, 1.3)
      }
      return true
    }
    case 'goodUsed': {
      const { x, z } = event
      burst('steam', tick, x, heightAt(x, z) + 1, z, 0.5, 3, 40)
      marks.ring('gather', tick, x, z, 1.3)
      return true
    }
    case 'uniqueFired': {
      const { x, z } = event
      const y = heightAt(x, z)
      marks.ring('echo', tick, x, z, 1.8)
      burst('spark', tick, x, y + 0.9, z, 0.9, 8, 30)
      return true
    }
    case 'travelled': {
      const { x, z } = event
      marks.ring('gather', tick, x, z, 2.2)
      burst('dust', tick, x, heightAt(x, z) + 0.1, z, 1.4, 12, 54)
      return true
    }
  }
  return false
}

/** 옛 스킬에서 갈래만 더하는 자국. 바람과 불똥은 부르는 쪽이 그대로 낸다 */
export function playBranch(
  { skill, shape, tick, x, z, facing }: Extract<SimEvent, { type: 'skillStruck' }>,
  branch: Branch,
  marks: SkillMarks | undefined,
  burst: Burst,
  heightAt: (x: number, z: number) => number,
): void {
  if (branch === 0) return
  if (skill === 'skill.ringIron' && shape.kind === 'circle') {
    marks?.ring('echo', tick, x, z, shape.radius, branch)
    return
  }
  if (shape.kind !== 'sector') return
  const isBreath = skill === 'skill.bellowsBreath'
  const radius = isBreath ? shape.radius : 4.2
  const half = (shape.degrees * Math.PI) / 360
  marks?.arc('fan', tick, { x, z, facing, radius, half }, branch)
  if (!isBreath) return
  const [ax, az] = [x + 2 * Math.cos(facing), z + 2 * Math.sin(facing)]
  const y = heightAt(ax, az)
  if (branch === 2) burst('flame', tick + 2, ax, y + 0.4, az, 1.3, 12, 36)
  else burst('dust', tick, ax, y + 0.12, az, 2.2, 14, 44, 1.3)
}

/** 바닥의 자국과 함께 튀는 것. 새 스킬이 아니면 false다 */
export function playLearned(
  { skill, shape, tick, x, z, facing }: Extract<SimEvent, { type: 'skillStruck' }>,
  view: RenderView,
  heated: boolean,
  burst: Burst,
  heightAt: (x: number, z: number) => number,
  branch: Branch = 0,
): boolean {
  const y = heightAt(x, z)
  const [c, s] = [Math.cos(facing), Math.sin(facing)]
  const { player } = view
  const ahead = (
    kind: Kind,
    away: number,
    up: number,
    radius: number,
    count: number,
    life: number,
    after = 0,
    size = 1,
  ) => {
    const [px, pz] = [x + away * c, z + away * s]
    burst(kind, tick + after, px, heightAt(px, pz) + up, pz, radius, count, life, size)
  }
  switch (skill as SkillId) {
    case 'skill.runnerHook':
      ahead('rustChip', 1, 1, 0.5, 4, 26)
      ahead('dust', 0, 0.1, 0.8, 5, 30)
      // 긴 사슬은 뻗는 동안 줄에서 녹이 떨어지고, 당겨 치기는 갈고리가 땅을 긁는다
      if (branch === 1) for (let i = 1; i < 5; i++) ahead('rustChip', 2.6 * i, 1, 0.4, 2, 28, i)
      if (branch === 2)
        for (let i = 1; i < 5; i++) ahead('dust', 1.6 * i, 0.1, 0.5, 3, 34, 12 - 2 * i)
      return true
    case 'skill.hammerRush':
      // 달리는 열 틱에 맞춰 뒤로 먼지가 인다
      {
        const long = shape.kind === 'lane' ? shape.length : 5
        for (let i = 0; i < 5; i++) ahead('dust', 0.4 + (i * long) / 5, 0.1, 0.8, 5, 38, 2 * i)
        // 되짚기는 멎은 발에서 먼지가 감긴다
        if (branch === 2) ahead('dust', long - 0.3, 0.1, 0.9, 8, 60, 11)
      }
      ahead('spark', 1.2, 0.5, 0.8, heated ? 14 : 6, 28, 2)
      ahead('spark', 3.2, 0.5, 0.8, heated ? 14 : 6, 28, 6)
      return true
    case 'skill.pinNail':
      ahead('spark', 1.6, 0.6, 0.7, heated ? 16 : 9, 26)
      ahead('rustChip', 2.8, 0.2, 0.8, 7, 34)
      ahead('dust', 2.6, 0.1, 0.9, 7, 34)
      if (branch === 1) {
        ahead('smoke', 3.1, 0.2, 0.2, 3, 80, 10, 0.7)
        ahead('rustChip', 3.1, 0.1, 0.5, 6, 40, 0, 1.6)
      } else if (branch === 2)
        for (const away of [1.3, 2.2, 3.1]) ahead('spark', away, 0.2, 0.4, 4, 28)
      return true
    case 'skill.slagThrow': {
      // 손에서 떨어진 자리까지 쇳방울이 포물선으로 이어진다
      for (let i = 1; i < 6; i++) {
        const t = i / 6
        const [px, pz] = [player.x + (x - player.x) * t, player.z + (z - player.z) * t]
        burst('spark', tick, px, heightAt(px, pz) + 1.4 * (1 - t) + 5 * t * (1 - t), pz, 0.3, 3, 24)
      }
      burst('spark', tick, x, y + 0.25, z, heated ? 2.4 : 1.7, heated ? 26 : 16, 38)
      burst('flame', tick, x, y + 0.2, z, heated ? 2.2 : 1.5, heated ? 16 : 10, 40)
      burst('smoke', tick + 4, x, y + 0.5, z, 1.2, 6, 60)
      if (branch === 1) burst('spark', tick + 4, x, y + 0.15, z, 3.2, 16, 40)
      if (branch === 2) {
        burst('rustChip', tick, x, y + 0.3, z, 1.2, 9, 44, 2.2)
        for (let i = 1; i < 6; i++) burst('smoke', tick + 40 * i, x, y + 0.2, z, 1, 2, 70, 1.2)
      }
      return true
    }
    case 'skill.quenchSplash':
      burst('steam', tick, x, y + 0.15, z, 4.6, heated ? 26 : 16, 58)
      if (branch === 1) burst('ash', tick, x, y + 0.9, z, 3.6, 34, 80, 2)
      if (branch === 2) burst('steam', tick + 6, x, y + 0.9, z, 0.6, 5, 60)
      return true
    case 'skill.emberCloak':
      burst('spark', tick, x, y + 0.3, z, 1.9, heated ? 26 : 16, 40)
      burst('smoke', tick, x, y + 0.4, z, 1.4, branch === 1 ? 10 : 5, 54)
      if (branch === 2) burst('spark', tick + 4, x, y + 0.3, z, 2.8, 14, 40)
      return true
    case 'skill.addedTemper':
      burst('spark', tick, x + 0.4 * c, y + 1.15, z + 0.4 * s, 0.6, heated ? 14 : 8, 28)
      if (branch === 1) burst('spark', tick + 18, x, y + 1.15, z, 0.6, 8, 36)
      if (branch === 2) {
        for (let i = 0; i < 4; i++) {
          const turn = facing + (i + 0.5) * (Math.PI / 2)
          const [px, pz] = [x + 1.2 * Math.cos(turn), z + 1.2 * Math.sin(turn)]
          burst('spark', tick + 4, px, y + 0.3, pz, 0.3, 4, 32)
        }
      }
      return true
    case 'skill.echoStake':
      burst('dust', tick, x, y + 0.1, z, branch === 2 ? 3.4 : 2.4, branch === 2 ? 15 : 10, 34)
      if (branch === 1) burst('rustChip', tick, x, y + 0.1, z, 0.8, 5, 36, 1.5)
      burst('rustChip', tick, x, y + 0.7, z, 0.5, 3, 26)
      return true
  }
  return false
}
