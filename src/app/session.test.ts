import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Renderer, RenderView } from '../render/types.ts'
import type { TransformData } from '../sim/view.ts'
import { type DebugApi, openDebugSession } from './debugApi.ts'
import { createScenario } from './scenarios.ts'
import { startSession } from './session.ts'
import { parseUrlParams } from './urlParams.ts'

const fake = vi.hoisted(() => ({
  draw: (_view: unknown) => {},
  ready: async () => {},
  lookReport: (_view: unknown) => {},
}))

vi.mock('../render/index.ts', () => ({
  createRenderer: () => {
    let last: RenderView | null = null
    return {
      ready: () => fake.ready(),
      consume() {},
      draw(view) {
        last = view
        fake.draw(view)
      },
      resize() {},
      async setQuality() {},
      stats: () => ({}) as ReturnType<Renderer['stats']>,
      async lookReport() {
        fake.lookReport(last)
        return {} as Awaited<ReturnType<Renderer['lookReport']>>
      },
      onContextChange() {},
      dispose() {},
    } satisfies Renderer
  },
}))

/** 다음 프레임에 부를 함수 */
let nextFrame: ((now: number) => void) | null = null

beforeEach(() => {
  vi.stubGlobal('window', { addEventListener() {}, devicePixelRatio: 1 })
  vi.stubGlobal('requestAnimationFrame', (callback: (now: number) => void) => {
    nextFrame = callback
  })
  fake.draw = () => {}
  fake.ready = async () => {}
  fake.lookReport = () => {}
})
afterEach(() => vi.unstubAllGlobals())

function open(search: string) {
  const params = parseUrlParams(search)
  if (!params.scenario || params.scenario === 'arena') throw new Error('고정 장면이 아니다')
  const session = startSession({} as HTMLCanvasElement, createScenario(params))
  return { session, params }
}

/** 형 변환 없이 readonly를 벗긴다. 타입 검사로는 막을 수 없는 꼴이다 */
const pushPlayer = (view: unknown) => {
  const body: TransformData = (view as RenderView).player
  body.x += 1
}
/** 여러 번 해도 값이 같아 두 번째부터는 티가 나지 않는 쓰기 */
const pinPlayer = (view: unknown) => {
  const body: TransformData = (view as RenderView).player
  body.y = 5
}

test.each([
  ['?scenario=look&paused=1', pushPlayer],
  ['?scenario=look&paused=1', pinPlayer],
  ['?scenario=load', pinPlayer],
])('%s: 그리는 코드가 sim 상태를 고치면 첫 프레임에서 멈춘다', (search, draw) => {
  fake.draw = draw
  open(search)
  expect(() => nextFrame?.(0)).toThrow('sim 상태를 고쳤다')
})

test('첫 프레임 전에 장면이 돌기 시작해도 첫 프레임은 본다', () => {
  fake.draw = pushPlayer
  const { session } = open('?scenario=load')
  session.loop.resume()
  expect(() => nextFrame?.(0)).toThrow('sim 상태를 고쳤다')
})

test('뷰를 읽기만 하면 멈춘 프레임도 도는 프레임도 그대로 그린다', () => {
  const { session } = open('?scenario=load')
  let drawn = 0
  fake.draw = () => {
    drawn += 1
  }
  nextFrame?.(0)
  session.loop.resume()
  nextFrame?.(16)
  nextFrame?.(32)
  expect(drawn).toBe(3)
})

test('디버그 API는 준비가 끝나기 전에 생기고, 장면은 끝난 뒤에 돈다', async () => {
  let finish = () => {}
  fake.ready = () =>
    new Promise<void>((done) => {
      finish = done
    })
  const { session, params } = open('?scenario=load')
  let api: DebugApi | null = null
  const opened = openDebugSession(session, params, (made) => {
    api = made
  })
  expect(api).not.toBeNull()
  await Promise.resolve()
  expect(session.loop.running).toBe(false)
  finish()
  await opened
  expect(session.loop.running).toBe(true)
})

test('lookReport가 sim 상태를 고치면 실패한다', async () => {
  const { session, params } = open('?scenario=look&paused=1')
  let api: DebugApi | undefined
  await openDebugSession(session, params, (made) => {
    api = made
  })
  api?.step(1)
  await expect(api?.lookReport()).resolves.toBeDefined()
  fake.lookReport = pushPlayer
  await expect(api?.lookReport()).rejects.toThrow('sim 상태를 고쳤다')
})
