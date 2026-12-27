import { expect, test } from 'vitest'
import type { RenderView } from '../types.ts'
import { createEndingStage } from './endingStage.ts'

const bell = { x: 100, z: 50 }
const viewOf = (x: number, z: number) => {
  const view = {
    time: { tick: 0 },
    player: { x, z, px: x, pz: z, facing: 0, pfacing: 0, motion: 'light3', heat: 700 },
    ending: null as object | null,
  }
  return view
}
const asView = (view: object) => view as unknown as RenderView

test('엔딩이 아니면 뷰를 그대로 돌려준다', () => {
  const view = asView(viewOf(0, 0))
  expect(createEndingStage().stand(view)).toBe(view)
})

test('어디에 있었든 종 앞까지 끊기지 않고 걸어가, 담금과 치기의 자세를 한다', () => {
  for (const [x, z] of [
    [117, 82],
    [100, 30],
    [101, 57],
  ]) {
    for (const wait of [5, 400]) {
      const view = viewOf(x, z)
      const { stand } = createEndingStage()
      let last = { x, z }
      const run = (step: string, ticks: number) => {
        view.ending = { step, step01: 0, bell }
        let player = stand(asView(view)).player
        for (let i = 0; i < ticks; i++) {
          view.time.tick += 1
          player = stand(asView(view)).player
          expect(Math.hypot(player.x - last.x, player.z - last.z)).toBeLessThan(1.4)
          expect(Math.hypot(player.px - last.x, player.pz - last.z)).toBeLessThan(0.6)
          // 종의 몸(반경 약 4.6 m)을 지나지 않는다
          if (step !== 'quench')
            expect(Math.hypot(player.x - 100, player.z - 50)).toBeGreaterThan(4.5)
          last = { x: player.x, z: player.z }
        }
        return player
      }
      run('quench', wait)
      const plunged = run('quenching', 180)
      expect(plunged.motion).toBe('quench')
      expect([plunged.x, plunged.z]).toEqual([expect.closeTo(100.9), expect.closeTo(56.1)])
      expect(plunged.heat).toBe(700)
      run('strike', 1)
      expect(run('striking', 30).motion).toBe('heavy')
      expect(run('cracking', 100).motion).toBe('idle')
      // sim의 뷰는 건드리지 않는다
      expect([view.player.x, view.player.motion]).toEqual([x, 'light3'])
    }
  }
})
