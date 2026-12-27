// 옛 종지기의 마당(02의 10.8절). 제대로 울린 종의 소리가 땅을 타고 보스에게 되돌아간다. 고유 스킬의 자국으로 그린다.
import type { RenderView } from '../types.ts'
import type { JobMarkShape } from './jobMarks.ts'
import type { UniqueKit } from './uniqueFx.ts'

/** 물마루의 반폭(m). 떠난 자리에서 자라 보스를 다 덮는다 */
const CREST = { from: 1.1, to: 2.6 }
/** 켜지고 꺼지는 몫 */
const EDGE = 0.1

export interface RingerFx {
  hold(view: RenderView): void
}

export function createRingerFx({ marks }: Pick<UniqueKit, 'marks'>): RingerFx {
  const at: JobMarkShape = { x: 0, z: 0, facing: 0, long: 1, half: 1 }
  return {
    hold({ boss, enemies }) {
      const ringer = boss?.ringer
      if (!ringer) return
      const body = enemies.find(({ alive, id }) => alive && id === 'boss.oldRinger')
      if (!body) return
      for (const [i, { x, z, wave01 }] of ringer.bells.entries()) {
        if (wave01 <= 0 || wave01 >= 1) continue
        const [dx, dz] = [body.x - x, body.z - z]
        at.x = x + dx * wave01
        at.z = z + dz * wave01
        at.facing = Math.atan2(dz, dx)
        at.long = CREST.from + (CREST.to - CREST.from) * wave01
        at.half = at.long
        const show = Math.min(wave01 / EDGE, (1 - wave01) / EDGE, 1)
        marks.put('surge', at, wave01, show, 0.5, i, 0)
      }
    },
  }
}
