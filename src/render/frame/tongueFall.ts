// 1막의 끝(02의 10.4절). 종의 혀가 그 자리에 쓰러져 누웠다가 사슬에 끌려 종 안으로 들어간다.
// sim은 막이 바뀐 틱에 이미 숨은 몸을 아가리로 옮긴다. 규칙은 그대로 두고 그림에서만 몸을 늦게 보낸다.
import type { EnemyView, TongueView } from '../../sim/view.ts'
import { smooth } from '../actors/motion.ts'
import { TONGUE_DROP } from '../actors/rigs/bellTongue.ts'
import type { RenderView } from '../types.ts'

/** 쓰러져 누워 있는 동안과 종까지 끌려가는 동안(틱). 2막의 첫 파도(240)와 첫 진자(720)보다 먼저 끝난다 */
export const FALL = { lie: 62, drag: 96 } as const
/** 몸이 바닥에 닿는 틱. 먼지가 인다 */
export const LANDS_AT = 32

interface Seen {
  gen: number
  x: number
  z: number
  out: number
}

export interface TongueFall {
  /** 장면이 아니면 받은 뷰를 그대로 돌려준다 */
  stand(view: RenderView): RenderView
}

export function createTongueFall(): TongueFall {
  /** 1막에서 마지막으로 본 몸. 이것이 없이 2막을 보면(다시 싸우기) 장면이 없다 */
  let before: Seen | null = null
  let from: (Seen & { tick: number }) | null = null

  return {
    stand(view) {
      const { boss, enemies, time } = view
      const { tongue } = boss ?? {}
      const index = tongue
        ? enemies.findIndex(({ alive, id }) => alive && id === 'boss.bellTongue')
        : -1
      if (!boss || !tongue || index < 0 || view.ending) {
        before = null
        from = null
        return view
      }
      const enemy = enemies[index]
      if (!tongue.hidden) {
        before = { gen: enemy.gen, x: enemy.x, z: enemy.z, out: tongue.out }
        from = null
        return view
      }
      if (before) {
        if (before.gen === enemy.gen) from = { ...before, tick: time.tick }
        before = null
      }
      if (!from) return view
      const since = time.tick - from.tick
      // 추가 쓸러 나오면 바로 비킨다. 위험한 것을 가리지 않는다
      if (
        since < 0 ||
        since >= FALL.lie + FALL.drag ||
        tongue.stage === 'windup' ||
        tongue.stage === 'sweep'
      ) {
        from = null
        return view
      }
      const { x, z, out } = from
      const { hang } = tongue
      const dragged = (tick: number) => Math.min(Math.max((tick - FALL.lie) / FALL.drag, 0), 1)
      // 뻑뻑하게 떨어져 빨라졌다가, 종 밑으로 드는 것이 보이게 끝에서 느려진다
      const wayAt = (tick: number) => smooth(dragged(tick))
      const [was, now] = [wayAt(since - 1), wayAt(since)]
      const body: Partial<EnemyView> = {
        ...{ x: x + (hang.x - x) * now, z: z + (hang.z - z) * now },
        ...{ px: x + (hang.x - x) * was, pz: z + (hang.z - z) * was },
        ...{ motion: TONGUE_DROP, motionTick: since, motionTicks: 0, frozen: false },
      }
      const swing: Partial<TongueView> = {
        ...{ stage: 'withdraw', stage01: dragged(since), out: out * (1 - now) },
      }
      const shownEnemies = enemies.slice()
      shownEnemies[index] = over(enemy, body)
      return over(view, {
        enemies: shownEnemies,
        boss: over(boss, { tongue: over(tongue, swing) }),
      })
    },
  }
}

/** `base`를 비추되 `own`의 칸만 바꾼다. 뷰의 칸은 읽을 때 셈하므로 베끼지 않는다 */
function over<T extends object>(base: T, own: Partial<T>): T {
  return Object.create(
    base,
    Object.fromEntries(
      Object.entries(own).map(([key, value]) => [key, { value, enumerable: true }]),
    ),
  )
}
