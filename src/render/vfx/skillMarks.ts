// 새 스킬과 상태가 바닥에 남기는 자국(02의 11절, 04의 13.5절). 플레이어의 것이라 가장자리가 둥글고 흐리며 점선도 테두리도 없다.
// 열색은 불에만 쓰고, 나머지는 먼지와 젖은 땅의 어두운 색이다. 모두 6틱 넘게 걸려 켜진다.
import {
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
} from 'three'
import { LEARNED, RUSH, SLAG, SPLASH, STAKE } from '../../data/learnedSkills.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { BRANCH_RANK } from '../../shared/growthLimits.ts'
import type { SkillId } from '../../shared/ids.ts'
import type { Shape } from '../../shared/types.ts'
import { buildPlateMesh } from '../build/plate.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { ABOVE_GROUND, color, colors } from '../materials/marker.ts'
import { EMISSIVE } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import fragment from '../shaders/skillMark.frag?raw'
import vertex from '../shaders/skillMark.vert?raw'
import type { PointLightRequest, RenderView } from '../types.ts'
import { createGlowEdge, type GlowEdge } from './glowEdge.ts'
import { createJobFx, type JobFx } from './jobFx.ts'

/** 셰이더(skillMark.frag)와 같은 번호 */
export const MARK = {
  /** 메몰이가 쓸고 간 줄 */
  rush: 0,
  /** 못박기의 곧은 줄과 끝의 금 */
  nail: 1,
  /** 끼얹은 물이 번지는 고리와 젖은 바닥 */
  splash: 2,
  /** 튄 쇳물의 자국 */
  slag: 3,
  /** 말뚝의 울림, 겹울림. 바깥으로 번진다 */
  echo: 4,
  /** 덧뜨임과 이로운 것이 걸릴 때. 안으로 모인다 */
  gather: 5,
  /** 두른 불씨. 나를 따라다닌다 */
  cloak: 6,
  /** 말뚝이 울리는 둘레. 서 있는 동안 남는다 */
  reach: 7,
  /** 방벽. 발밑의 끊긴 쇠테이고 남은 양만큼 두른다 */
  barrier: 8,
  /** 기름범벅의 얼룩 */
  soaked: 9,
  /** 사슬이 끌고 간 줄 */
  drag: 10,
  /** 맞울림. 나가는 고리와 들어오는 고리가 맞지른다 */
  counter: 11,
  /** 쌍메아리. 앞에 겹친 초승달 둘 */
  twin: 12,
  /** 옛 스킬의 갈래가 쓸고 간 부채. `heat`에 반각(라디안)을 담는다 */
  fan: 13,
  /** 모루 서기의 갈래. 앞에 세운 활. `heat`에 반각을 담는다 */
  guard: 14,
  /** 몰아치기의 쇳울림. 무거운 고리가 땅을 밀고 나가고 느린 고리가 뒤를 잇는다 */
  toll: 15,
  /** 약공격이 쓸고 간 호. `heat`에 반각을, 갈래에 도는 쪽을 담는다 */
  sweep: 16,
  /** 강공격이 내려친 띠 */
  cleft: 17,
} as const
/** 갈래의 번호. 고르기 전과 고를 수 있는 단계 아래는 0이다. 셰이더의 iSize.w와 같다 */
export type Branch = 0 | 1 | 2 | 3
export function branchIn(run: RenderView['run'] | undefined, skill: SkillId): Branch {
  const { ranks, branches } = run?.growth ?? {}
  if ((ranks?.[skill] ?? 1) < BRANCH_RANK) return 0
  const branch = branches?.[skill]
  return branch === 'a' ? 1 : branch === 'b' ? 2 : branch === 'c' ? 3 : 0
}
type MarkKind = (typeof MARK)[keyof typeof MARK]

/** 한꺼번에 그리는 수. 모자라면 가장 오래된 것부터 덮는다 */
const ROOM = 24
/** 나를 따라다니는 것의 칸. 두른 불씨, 말뚝, 방벽, 기름 */
const STEADY = 4
const CELLS = 32
/** 따라다니는 것이 켜지고 꺼지는 틱 */
const FADE = 24
/** 자국마다 남는 틱 */
const LIFE: Partial<Record<MarkKind, number>> = {
  ...{ [MARK.rush]: 54, [MARK.nail]: 48, [MARK.splash]: 72, [MARK.slag]: 40 },
  ...{ [MARK.echo]: 36, [MARK.gather]: 42, [MARK.drag]: 40 },
  ...{ [MARK.toll]: 66, [MARK.sweep]: 26, [MARK.cleft]: 50 },
  ...{ [MARK.counter]: 40, [MARK.twin]: 34, [MARK.fan]: 48, [MARK.guard]: 48 },
}
/** 갈래가 더 오래 남기는 틱. 되짚기는 되돌아 달릴 수 있는 동안, 쇳물의 딱지는 웅덩이만큼 남는다 */
const LONGER: Partial<Record<MarkKind, Partial<Record<Branch, number>>>> = {
  [MARK.rush]: {
    2: LEARNED['skill.hammerRush'].strike + LEARNED['skill.hammerRush'].recover + RUSH.back.ticks,
  },
  [MARK.nail]: { 1: 96 },
  [MARK.splash]: { 1: SPLASH.cold.ticks },
  [MARK.slag]: { 1: 70, 2: SLAG.pool.ticks },
  [MARK.gather]: { 1: 66 },
  [MARK.guard]: { 1: 62 },
}
const LIGHT = { id: 910_002, y: 0.9, radius: 3.4, intensity: 0.5 }

interface Mark {
  kind: MarkKind
  x: number
  z: number
  facing: number
  /** 반경이거나, 띠의 길이와 반폭 */
  long: number
  half: number
  born: number
  life: number
  /** 달군 정도 0~1 */
  heat: number
  /** 남은 세기. 따라다니는 것은 제가 켜고 끈다 */
  show: number
  branch: Branch
}

export interface SkillMarks {
  /** 스킬이 터졌다 */
  strike(
    skill: SkillId,
    tick: number,
    x: number,
    z: number,
    facing: number,
    shape: Shape,
    heated: boolean,
    branch?: Branch,
  ): void
  /** 말뚝이 아닌 곳의 울림이나 이로운 것 */
  ring(
    kind: 'echo' | 'gather' | 'counter' | 'toll',
    tick: number,
    x: number,
    z: number,
    radius: number,
    branch?: Branch,
  ): void
  /** 앞으로 벌어지는 것. `half`는 반각(라디안)이다 */
  arc(
    kind: 'twin' | 'fan' | 'guard' | 'sweep',
    tick: number,
    at: { x: number; z: number; facing: number; radius: number; half: number },
    branch?: Branch,
  ): void
  /** 앞으로 뻗은 띠. `half`는 반폭(m)이다 */
  lane(
    kind: 'cleft',
    tick: number,
    at: { x: number; z: number; facing: number; long: number; half: number },
  ): void
  update(view: RenderView, alpha: number): void
  lights(out: PointLightRequest[]): void
  /** 직업의 고유 스킬과 새 약공격 */
  readonly jobs: JobFx
  /** 입은 벼림빛으로 휘두름 자국을 물들인다 */
  wear: GlowEdge['wear']
  dispose(): void
}

const KIND_OF: Partial<Record<SkillId, MarkKind>> = {
  'skill.hammerRush': MARK.rush,
  'skill.pinNail': MARK.nail,
  'skill.runnerHook': MARK.drag,
  'skill.quenchSplash': MARK.splash,
  'skill.slagThrow': MARK.slag,
  'skill.echoStake': MARK.echo,
  'skill.addedTemper': MARK.gather,
}

export function createSkillMarks(
  scene: Scene,
  shared: SharedUniforms,
  heightAt: (x: number, z: number) => number,
): SkillMarks {
  const edge = createGlowEdge()
  const jobs = createJobFx(scene, shared, heightAt, edge)
  const plate = buildPlateMesh(CELLS / 2)
  const geometry = new InstancedBufferGeometry()
  // 판을 −1~1로 줄여 두고 자국의 크기로 늘인다. 높이는 지형에서 읽는다
  const unit = plate.position.map((v, i) => (i % 3 === 1 ? 0 : v / (CELLS / 4) - 1))
  geometry.setAttribute('position', new BufferAttribute(unit, 3))
  geometry.setIndex(new BufferAttribute(plate.index, 1))
  const buffer = () => {
    const attribute = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4)
    attribute.setUsage(DynamicDrawUsage)
    return attribute
  }
  const [place, look] = [buffer(), buffer()]
  geometry.setAttribute('iPlace', place)
  geometry.setAttribute('iLook', look)
  const size = buffer()
  geometry.setAttribute('iSize', size)
  geometry.instanceCount = 0
  const material = createShaderMaterial(
    shared,
    {
      uHot: colors([EMISSIVE.black, EMISSIVE.red, EMISSIVE.yellow]),
      uSheen: color(EMISSIVE.waterSheen),
      uOil: color(EMISSIVE.oilSheen),
      uPale: color(EMISSIVE.ash),
      uEdge: edge.uniform,
    },
    joinChunks(['common'], vertex),
    joinChunks(['common'], fragment),
    { ...PREMULTIPLIED, ...ABOVE_GROUND },
  )
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 4.9
  scene.add(mesh)

  const blank = (kind: MarkKind): Mark => ({
    ...{ kind, x: 0, z: 0, facing: 0, long: 1, half: 1 },
    ...{ born: Number.NEGATIVE_INFINITY, life: 1, heat: 0, show: 0, branch: 0 },
  })
  const steady = [MARK.cloak, MARK.reach, MARK.barrier, MARK.soaked].map(blank)
  const marks: Mark[] = Array.from({ length: ROOM - STEADY }, () => blank(MARK.echo))
  let next = 0
  let last: number | null = null
  let barrierMost = 0

  const add = (mark: Omit<Mark, 'life' | 'show'>) => {
    const life = LONGER[mark.kind]?.[mark.branch] ?? LIFE[mark.kind] ?? 40
    marks[next] = { ...mark, life, show: 1 }
    next = (next + 1) % marks.length
  }

  return {
    jobs,
    wear: edge.wear,
    strike(skill, tick, x, z, facing, shape, heated, branch = 0) {
      const kind = KIND_OF[skill]
      if (kind === undefined) return
      const isLane = shape.kind === 'lane'
      const long = isLane ? shape.length : shape.kind === 'circle' ? shape.radius : 1
      // 못의 금은 띠의 옆으로 번진다
      const half = kind === MARK.nail ? 1.2 : isLane ? shape.width / 2 : long
      const wide = kind === MARK.gather ? 1.9 : half
      if (kind === MARK.rush) {
        // 되짚어 달렸으면 돌아올 자리의 표시를 거둔다. 뒤의 4할에 걸쳐 옅어진다
        const waits = marks.find(
          (each) => each.kind === kind && each.branch === 2 && tick - each.born < each.life,
        )
        if (waits) {
          waits.life = Math.min(waits.life, (tick - waits.born) / 0.7)
          waits.branch = 0
          branch = 0
        }
      }
      add({
        kind,
        x,
        z,
        facing,
        long: isLane ? long : wide,
        half: wide,
        born: tick,
        heat: heated ? 1 : 0,
        branch,
      })
    },
    ring(kind, tick, x, z, radius, branch = 0) {
      const at = { x, z, facing: 0, long: radius, half: radius }
      add({ kind: MARK[kind], ...at, born: tick, heat: 0, branch })
    },
    arc(kind, tick, { x, z, facing, radius, half }, branch = 0) {
      const at = { x, z, facing, long: radius, half: radius }
      add({ kind: MARK[kind], ...at, born: tick, heat: half, branch })
    },
    lane(kind, tick, at) {
      add({ kind: MARK[kind], ...at, born: tick, heat: 0, branch: 0 })
    },
    update(view, alpha) {
      jobs.update(view, alpha)
      const { player, run, time } = view
      const now = time.tick + alpha
      const step = last === null ? 1 : Math.max(now - last, 0) / FADE
      last = now
      const effects = run?.growth?.effects ?? []
      const [cloak, reach, barrier, soaked] = steady
      const { stake } = player
      const shield = effects.find(({ id }) => id === 'boon.barrier')
      const follow = (mark: Mark, isOn: boolean, radius: number) => {
        mark.show = Math.min(Math.max(mark.show + (isOn ? step : -step), 0), 1)
        if (mark === reach) return
        mark.x = player.px + (player.x - player.px) * alpha
        mark.z = player.pz + (player.z - player.pz) * alpha
        mark.long = radius
        mark.half = radius
      }
      const burns = effects.find(({ id }) => id === 'boon.emberCloak')
      if (burns) cloak.branch = branchIn(run, 'skill.emberCloak')
      follow(cloak, !!burns, LEARNED['skill.emberCloak'].shape.radius)
      if (stake) {
        // 다른 자리에 다시 박았으면 처음부터 켠다
        if (reach.x !== stake.x || reach.z !== stake.z) reach.show = 0
        const branch = branchIn(run, 'skill.echoStake')
        const radius = branch === 2 ? STAKE.denseRadius : STAKE.radius
        Object.assign(reach, { x: stake.x, z: stake.z, long: radius, half: radius, branch })
        reach.heat = stake.heated ? 1 : 0
      }
      follow(reach, !!stake, 0)
      barrierMost = shield
        ? Math.max(barrierMost, shield.amount, 1)
        : barrier.show > 0
          ? barrierMost
          : 0
      // 열기의 겹고리(1 m) 바깥에 두른다
      follow(barrier, !!shield, 1.4)
      if (shield) barrier.heat = shield.amount / barrierMost
      follow(
        soaked,
        effects.some(({ id }) => id === 'ailment.soaked'),
        0.8,
      )

      let count = 0
      const put = (mark: Mark, age01: number) => {
        place.setXYZW(count, mark.x, mark.z, mark.facing, mark.kind)
        look.setXYZW(count, age01, mark.show, mark.heat, now / TICKS_PER_SEC)
        // 띠는 앞으로만, 둥근 것은 둘레로 0.4 m의 여유를 둔다
        size.setXYZW(
          count,
          mark.long,
          mark.half,
          Number.isFinite(mark.born) ? mark.born % 97 : 0,
          mark.branch,
        )
        count += 1
      }
      for (const mark of steady) if (mark.show > 0) put(mark, 0)
      for (const mark of marks) {
        const age = (now - mark.born) / mark.life
        if (age >= 0 && age < 1) put(mark, age)
      }
      geometry.instanceCount = count
      mesh.visible = count > 0
      if (count === 0) return
      place.needsUpdate = true
      look.needsUpdate = true
      size.needsUpdate = true
    },
    lights(out) {
      jobs.lights(out)
      const [cloak] = steady
      if (cloak.show === 0) return
      const { id, y, radius, intensity } = LIGHT
      const at = { x: cloak.x, y: heightAt(cloak.x, cloak.z) + y, z: cloak.z }
      out.push({
        id,
        source: 'ember',
        ...at,
        color: 'red',
        radius,
        intensity: intensity * cloak.show,
      })
    },
    dispose() {
      jobs.dispose()
      geometry.dispose()
      material.dispose()
      scene.remove(mesh)
    },
  }
}
