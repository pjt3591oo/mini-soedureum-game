// 식힘 정예의 범위(02의 9.5절). 살아 있는 동안 둘레 8 m에 바람 구간과 같은 점선 원을 두른다.
import type { Scene } from 'three'
import { CHILLING } from '../../data/enemies.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { RenderView } from '../types.ts'
import { createWindLine, ribbon } from './windLines.ts'

/** 함께 두를 수 있는 원과, 켜지고 꺼지는 데 걸리는 초 */
const MOST = 3
const FADE_SECONDS = 0.6
const REACH = 30

const circle = Array.from({ length: 101 }, (_, i): [number, number] => {
  const angle = ((i % 100) / 100) * 2 * Math.PI
  return [CHILLING.radius * Math.cos(angle), CHILLING.radius * Math.sin(angle)]
})

export interface ChillRings {
  update(view: RenderView, alpha: number): void
  dispose(): void
}

export function createChillRings(scene: Scene, shared: SharedUniforms): ChillRings {
  const rings = Array.from({ length: MOST }, () => {
    const line = createWindLine(shared, ribbon(circle, true, 1), REACH)
    scene.add(line.mesh)
    return { line, index: -1, gen: -1, share: 0 }
  })
  let last: number | null = null
  return {
    update({ enemies, time }, alpha) {
      const now = time.tick - time.worldTickAge + (time.worldTickAge + alpha) / time.worldTickSpan
      const step = last === null ? 0 : Math.max(now - last, 0) / 60 / FADE_SECONDS
      last = now
      const chills = (index: number, gen: number) => {
        const enemy = enemies[index]
        return enemy?.alive && enemy.gen === gen && enemy.elite === 'elite.chilling' ? enemy : null
      }
      enemies.forEach(({ gen }, index) => {
        if (!chills(index, gen)) return
        if (rings.some((each) => each.index === index && each.gen === gen)) return
        const free = rings.find(({ share }) => share === 0)
        if (free) Object.assign(free, { index, gen })
      })
      for (const ring of rings) {
        const enemy = chills(ring.index, ring.gen)
        if (enemy) {
          const x = enemy.px + (enemy.x - enemy.px) * alpha
          ring.line.place.set(x, enemy.pz + (enemy.z - enemy.pz) * alpha, 0)
        }
        ring.share = Math.min(Math.max(ring.share + (enemy ? step : -step), 0), 1)
        ring.line.show = ring.share * ring.share * (3 - 2 * ring.share)
      }
    },
    dispose() {
      for (const { line } of rings) {
        scene.remove(line.mesh)
        line.dispose()
      }
    },
  }
}
