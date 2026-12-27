// 큰풀무에 딸린 것(02의 10.3절): 찬바람의 점선 부채꼴과 재, 돌풍과 주름 찍기의 재, 달아오른 모루, 몸통 균열의 점광(05의 10.2절).
// 뷰만 읽는다. 바람은 빛나지 않고 재로만 보인다. 빛은 모두 0.3초보다 천천히 바뀐다.
import {
  BufferAttribute,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
  Uniform,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import { BOSS_ATTACKS } from '../../data/bosses.ts'
import { GREAT_BELLOWS } from '../../data/greatBellows.ts'
import { toRadians } from '../../shared/math.ts'
import { createRng, nextFloat } from '../../shared/rng.ts'
import type { BossSpots } from '../actors/actors.ts'
import { NOZZLE } from '../actors/rigs/greatBellows.ts'
import { anvilIron } from '../build/pondFacilities.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { ABOVE_GROUND, colors } from '../materials/marker.ts'
import { EMISSIVE } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import ashFragment from '../shaders/ashWind.frag?raw'
import ashVertex from '../shaders/bellowsAsh.vert?raw'
import hotFragment from '../shaders/hotAnvil.frag?raw'
import hotVertex from '../shaders/hotAnvil.vert?raw'
import type { PointLightRequest, RenderView, RenderWorld } from '../types.ts'
import { createWindLine, ribbon, subdivide } from './windLines.ts'

/** 쓰임마다의 재의 수 */
const MOTES = { wind: 1400, gust: 90, press: 110 }
/** 켜지고 꺼지는 시간(초) */
const LINE_SECONDS = 0.4
const BLOW = { rise: 0.35, fall: 0.6 }
const GUST_TICKS = 32
const PRESS_TICKS = 56
/** 예고가 이만큼 차고 사라졌으면 판정까지 간 것이다. 그로기로 끊긴 것은 그 전에 사라진다 */
const LANDED = 0.9
/** 05의 10.2절. 바람 동안 0.4E0, 멎으면 1.0E0 */
const CRACK = { radius: 5, seconds: 0.35, covered: 0.4, bare: 1 }
/** 모루의 열이 번지고 식는 시간 상수(초)와 그 빛 */
const ANVIL = { rise: 0.25, fall: 0.9, radius: 3.2, intensity: 0.45 }
const FAR = 1e5

export interface GreatBellowsFx {
  update(view: RenderView, alpha: number, spots: BossSpots): void
  lights(now: number, out: PointLightRequest[]): void
  dispose(): void
}

const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1)
const smooth = (t: number) => t * t * (3 - 2 * t)

/** 찬바람 부채꼴의 두 변과 활. 주둥이 앞 1 m는 관에 가려 비운다 */
export function blastOutline(): [x: number, z: number][] {
  const { radius, degrees } = BOSS_ATTACKS['attack.coldBlast'].shape
  const half = toRadians(degrees) / 2
  const at = (r: number, a: number): [number, number] => [r * Math.cos(a), r * Math.sin(a)]
  const arc = Array.from({ length: 61 }, (_, i) => at(radius, half * (i / 30 - 1)))
  return [at(1, -half), ...arc, at(1, half)]
}

/** 놓인 모루의 쇠와 겹치는 껍데기(build/pondFacilities.ts). 받침에 붙은 발은 뺐다 */
export function hotAnvilTriangles(): Float32Array {
  const iron = anvilIron()
  const FOOT = 0.5
  return Float32Array.from(
    iron.flatMap((_, i) => {
      if (i % 3 !== 0) return []
      const face = iron.slice(i, i + 3)
      return face.every(([, y]) => y > FOOT) ? face.flat() : []
    }),
  )
}

/** 터의 모루. `key`가 `bellowsAnvil:<n>`이면 그 차례이고, 없으면 터 안에 놓인 차례다 */
const anvilsAround = (structures: RenderWorld['structures'], x: number, z: number) => {
  const { yardRadius, stand } = GREAT_BELLOWS
  const inside = structures.filter(
    (each) =>
      each.kind === 'anvil' && Math.hypot(each.x - x + stand.x, each.z - z + stand.z) < yardRadius,
  )
  const order = (key: string | undefined) =>
    key?.startsWith('bellowsAnvil:') ? Number(key.slice(13)) : 0
  return inside.sort((a, b) => order(a.key) - order(b.key)).slice(0, 3)
}

export function createGreatBellowsFx(
  scene: Scene,
  shared: SharedUniforms,
  { structures }: Pick<RenderWorld, 'structures'>,
  heightAt: (x: number, z: number) => number,
): GreatBellowsFx {
  const line = createWindLine(shared, ribbon(subdivide(blastOutline()), false, 1), 42)

  // ── 재 ──
  const ash = new InstancedBufferGeometry()
  ash.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
  )
  ash.setIndex([0, 1, 2, 0, 2, 3])
  const rng = createRng(0xbe110)
  const kinds = [MOTES.wind, MOTES.gust, MOTES.press].flatMap((count, kind) =>
    Array.from({ length: count }, () => [nextFloat(rng), nextFloat(rng), nextFloat(rng), kind]),
  )
  ash.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(kinds.flat()), 4))
  ash.instanceCount = 0
  const nozzle = new Vector4()
  const flow = new Vector4(0, 0, -1, -1)
  const lane = new Vector3()
  const body = new Vector2()
  const lee = [0, 1, 2].map(() => new Vector2(FAR, FAR))
  const ashMaterial = createShaderMaterial(
    shared,
    {
      uNozzle: new Uniform(nozzle),
      uFlow: new Uniform(flow),
      uLane: new Uniform(lane),
      uBody: new Uniform(body),
      uAnvil: new Uniform(lee),
    },
    joinChunks(['common'], ashVertex),
    joinChunks(['common', 'lighting', 'fog'], ashFragment),
    PREMULTIPLIED,
  )
  const ashMesh = new Mesh(ash, ashMaterial)
  ashMesh.renderOrder = 9.5

  // ── 달아오른 모루 ──
  const hot = new InstancedBufferGeometry()
  hot.setAttribute('position', new BufferAttribute(hotAnvilTriangles(), 3))
  const at = new InstancedBufferAttribute(new Float32Array(3 * 4), 4)
  const heats = new InstancedBufferAttribute(new Float32Array(3), 1)
  for (const each of [at, heats]) each.setUsage(DynamicDrawUsage)
  hot.setAttribute('iAt', at)
  hot.setAttribute('iHeat', heats)
  hot.instanceCount = 0
  const hotMaterial = createShaderMaterial(
    shared,
    { uHot: colors([[0, 0, 0], EMISSIVE.black, EMISSIVE.red, EMISSIVE.yellow]) },
    hotVertex,
    joinChunks(['common'], hotFragment),
    { ...PREMULTIPLIED, ...ABOVE_GROUND, side: DoubleSide },
  )
  const hotMesh = new Mesh(hot, hotMaterial)
  hotMesh.renderOrder = 8.2

  for (const mesh of [ashMesh, hotMesh]) {
    mesh.frustumCulled = false
    mesh.visible = false
  }
  scene.add(line.mesh, ashMesh, hotMesh)

  /** 큰풀무가 처음 보일 때 정한다. 쓰러진 뒤에도 남은 열이 식을 때까지 쓴다 */
  let anvils: ReturnType<typeof anvilsAround> | null = null
  const heat = [0, 0, 0]
  let shown = 0
  let blowing = 0
  let drawing = 0
  let crack = 0
  let lastNow: number | null = null
  const waves = {
    gust: { drawn: 0, at: Number.NEGATIVE_INFINITY },
    press: { drawn: 0, at: Number.NEGATIVE_INFINITY },
  }
  const trunk: PointLightRequest = {
    ...{ id: 1, source: 'boss', x: 0, y: 0, z: 0, color: 'red' },
    ...{ radius: CRACK.radius, intensity: 0 },
  }
  const glow: PointLightRequest = { ...trunk, id: 2, radius: ANVIL.radius }

  const toward = (from: number, goal: number, seconds: number, rise: number, fall: number) =>
    from < goal ? Math.min(from + seconds / rise, goal) : Math.max(from - seconds / fall, goal)

  return {
    update(view, alpha, spots) {
      const { time, hazards, enemies, player } = view
      const t = (time.worldTickAge + alpha) / time.worldTickSpan
      const now = time.tick - time.worldTickAge + t
      const seconds = lastNow === null ? 0 : Math.max(now - lastNow, 0) / 60
      lastNow = now
      const boss = enemies.find(({ alive, id }) => alive && id === 'boss.greatBellows')
      const bellows = boss ? view.boss?.bellows : undefined

      if (boss && !anvils) {
        anvils = anvilsAround(structures, boss.x, boss.z)
        lee.forEach((out, i) => {
          const each = anvils?.[i]
          out.set(each?.x ?? FAR, each?.z ?? FAR)
        })
      }

      // ── 찬바람 ──
      const lead = hazards.find(({ alive, attack }) => alive && attack === 'attack.coldBlast')
      const isBlowing = bellows?.stage === 'blow'
      shown = toward(shown, isBlowing || lead ? 1 : 0, seconds, LINE_SECONDS, LINE_SECONDS)
      blowing = toward(blowing, isBlowing ? 1 : 0, seconds, BLOW.rise, BLOW.fall)
      drawing = toward(drawing, lead && !isBlowing ? 1 : 0, seconds, 0.3, 0.2)
      if (bellows) {
        const { x, z, facing } = bellows.nozzle
        nozzle.set(x, NOZZLE.y, z, facing)
        line.place.set(x, z, facing)
      }
      line.show = smooth(shown)

      // ── 돌풍과 주름 찍기. 예고가 다 차고 사라진 때에 한 번 지나간다 ──
      const follow = (wave: (typeof waves)['gust'], id: 'attack.gust' | 'attack.bellowsPress') => {
        const hazard = hazards.find(({ alive, attack }) => alive && attack === id)
        if (!hazard && wave.drawn > LANDED && boss) wave.at = now
        wave.drawn = hazard ? (hazard.elapsed + 1) / Math.max(hazard.total, 1) : 0
        return hazard
      }
      const gust = follow(waves.gust, 'attack.gust')
      if (gust) lane.set(gust.x, gust.z, gust.facing)
      const press = follow(waves.press, 'attack.bellowsPress')
      if (press) body.set(press.x, press.z)
      const progress = (from: number, ticks: number) => {
        const done = (now - from) / ticks
        return done >= 0 && done < 1 ? done : -1
      }
      // 모루 곁에서는 풀무가 화면 밖일 수 있다. 재가 성겨지는 것으로도 남은 숨을 읽는다
      const left = isBlowing ? 1 - 0.45 * clamp01(bellows?.stage01 ?? 0) : 0.55
      flow.set(
        smooth(blowing) * left,
        smooth(drawing),
        progress(waves.gust.at, GUST_TICKS),
        progress(waves.press.at, PRESS_TICKS),
      )
      const isMoving = flow.x > 0 || flow.y > 0 || flow.z >= 0 || flow.w >= 0
      ash.instanceCount = isMoving ? kinds.length : 0
      ashMesh.visible = isMoving

      // ── 모루의 열 ──
      let count = 0
      let near = Number.POSITIVE_INFINITY
      glow.intensity = 0
      anvils?.forEach(({ x, z, facing }, i) => {
        const goal = view.world.facilities?.anvils?.[i] ?? 0
        const tau = goal > heat[i] ? ANVIL.rise : ANVIL.fall
        heat[i] += (goal - heat[i]) * (1 - Math.exp(-seconds / tau))
        if (heat[i] < 0.02) return
        const y = heightAt(x, z)
        at.setXYZW(count, x, y, z, facing)
        heats.setX(count, heat[i])
        count += 1
        // 점광은 가까운 것 하나에만 준다
        const away = Math.hypot(x - player.x, z - player.z)
        if (away >= near) return
        near = away
        glow.id = 2 + i
        glow.x = x
        glow.y = y + 1
        glow.z = z
        glow.intensity = ANVIL.intensity * clamp01(heat[i] - 0.6)
      })
      hot.instanceCount = count
      hotMesh.visible = count > 0
      if (count > 0) {
        at.needsUpdate = true
        heats.needsUpdate = true
      }

      // ── 몸통의 균열. 주름이 펴져 덮은 동안에는 새어 나오는 빛뿐이다 ──
      const goal = !boss ? 0 : isBlowing || lead ? CRACK.covered : CRACK.bare
      crack += (goal - crack) * (1 - Math.exp(-seconds / CRACK.seconds))
      if (boss) {
        trunk.x = spots.chest[0]
        trunk.y = spots.chest[1]
        trunk.z = spots.chest[2]
      }
      trunk.intensity = crack
    },
    lights(_, out) {
      if (trunk.intensity > 0.01) out.push(trunk)
      if (glow.intensity > 0.01) out.push(glow)
    },
    dispose() {
      line.dispose()
      for (const mesh of [ashMesh, hotMesh]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      scene.remove(line.mesh, ashMesh, hotMesh)
    },
  }
}
