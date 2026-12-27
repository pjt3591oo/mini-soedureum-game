import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import type { FromWorker, ToWorker } from './chunk.worker.ts'

const SIZE = 128
const replies: FromWorker[] = []
const scope = {
  onmessage: null as ((event: { data: ToWorker }) => void) | null,
  postMessage: (reply: FromWorker, options: { transfer: ArrayBuffer[] }) => {
    // 진짜 Worker처럼 옮길 수 없는 것이 섞였으면 여기서 던진다
    replies.push(structuredClone(reply, options))
  },
}
const send = (data: ToWorker) => scope.onmessage?.({ data })

beforeAll(async () => {
  vi.stubGlobal('self', scope)
  await import('./chunk.worker.ts')
})
afterAll(() => vi.unstubAllGlobals())

test('급한 것부터 만들고, 취소한 일에는 답하지 않고, 잘못은 failed로 알린다', async () => {
  send({ t: 'build', job: 1, chunk: 0, priority: 0 })
  await vi.waitFor(() => expect(replies).toHaveLength(1))
  expect(replies[0]).toMatchObject({ t: 'failed', job: 1, chunk: 0 })

  const terrain = {
    size: SIZE,
    heights: new Float32Array((SIZE + 1) ** 2),
    open: new Uint8Array(SIZE * SIZE).fill(1),
    liquid: new Uint8Array(SIZE * SIZE),
    surface: new Float32Array(SIZE * SIZE),
    paved: [],
    lamps: [],
    fires: [],
  }
  send({ t: 'init', terrain, colliders: new Float32Array(0), structures: [] })
  expect(replies[1]).toEqual({ t: 'ready' })
  // 앞의 일이 도는 동안 셋이 쌓인다. 도는 일도, 기다리는 일도 취소할 수 있다
  send({ t: 'build', job: 2, chunk: 0, priority: 0 })
  send({ t: 'build', job: 3, chunk: 1, priority: 9 })
  send({ t: 'build', job: 4, chunk: 16, priority: 1 })
  send({ t: 'build', job: 5, chunk: 17, priority: 0 })
  send({ t: 'cancel', job: 2 })
  send({ t: 'cancel', job: 5 })
  await vi.waitFor(() => expect(replies).toHaveLength(4), 10_000)
  expect(replies.slice(2)).toMatchObject([
    { t: 'built', job: 4, chunk: 16 },
    { t: 'built', job: 3, chunk: 1 },
  ])
})
