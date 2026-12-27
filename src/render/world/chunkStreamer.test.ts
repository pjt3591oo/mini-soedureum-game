import { describe, expect, test } from 'vitest'
import type { ToWorker } from '../../workers/chunk.worker.ts'
import { CHUNK_ROW, type ChunkData, type ChunkSource } from '../build/chunkBuilder.ts'
import {
  CACHE_LIMIT,
  createChunkStreamer,
  distanceToChunk,
  type WorkerEvents,
} from './chunkStreamer.ts'

const chunkOf = (cx: number, cz: number) => cz * CHUNK_ROW + cx
const middle = (c: number) => c * 64 + 32

function sourceOf(size: number): ChunkSource {
  return {
    terrain: {
      size,
      heights: new Float32Array((size + 1) ** 2),
      open: new Uint8Array(size * size).fill(1),
      liquid: new Uint8Array(size * size),
      surface: new Float32Array(size * size),
      paved: [],
      lamps: [],
      fires: [],
    },
    colliders: new Float32Array(0),
    structures: [],
  }
}

const DATA = { props: new Float32Array(0) } as ChunkData

/** 가짜 Worker 둘. `reply`를 부를 때까지 일을 쥐고 있다 */
function setUp(size = 1024, spawnable = true) {
  const workers: { events: WorkerEvents; sent: ToWorker[]; ended: boolean }[] = []
  const posted: ToWorker[] = []
  const attached: number[] = []
  const detached: number[] = []
  const late: number[] = []
  const streamer = createChunkStreamer({
    source: sourceOf(size),
    spawn(events) {
      if (!spawnable) throw new Error('막혔다')
      const worker = { events, sent: [] as ToWorker[], ended: false }
      workers.push(worker)
      return {
        post(message) {
          worker.sent.push(message)
          posted.push(message)
        },
        terminate() {
          worker.ended = true
        },
      }
    },
    attach: (chunk) => attached.push(chunk),
    detach: (chunk) => detached.push(chunk),
    onLate: (chunk) => late.push(chunk),
  })
  /** Worker를 가리지 않고 맡긴 차례 */
  const builds = () => posted.flatMap((each) => (each.t === 'build' ? [each] : []))
  /** 아직 답하지 않은 일 */
  const done = new Set<number>()
  const open = () =>
    workers.flatMap(({ events, sent }) => {
      const cancelled = new Set(sent.flatMap((each) => (each.t === 'cancel' ? [each.job] : [])))
      return sent.flatMap((each) =>
        each.t === 'build' && !cancelled.has(each.job) && !done.has(each.job)
          ? [{ events, job: each.job, chunk: each.chunk }]
          : [],
      )
    })
  const reply = () => {
    for (const { events, job, chunk } of open()) {
      done.add(job)
      events.message({ t: 'built', job, chunk, data: DATA, ms: 10 })
    }
  }
  const fail = () => {
    for (const { events, job, chunk } of open()) {
      done.add(job)
      events.message({ t: 'failed', job, chunk, message: '시험' })
    }
  }
  const settle = (x: number, z: number) => {
    for (let i = 0; i < 40; i++) {
      streamer.update(x, z)
      reply()
    }
  }
  return { streamer, workers, attached, detached, late, builds, open, reply, fail, settle }
}

describe('요청', () => {
  test('가까운 청크부터 Worker마다 하나씩 맡긴다', () => {
    const { streamer, workers, builds, reply } = setUp()
    // 가운데 청크의 동쪽에 치우쳐 서면 동쪽 이웃이 둘째다
    streamer.update(5 * 64 + 50, middle(5))
    expect(workers).toHaveLength(2)
    expect(workers.map(({ sent }) => sent[0].t)).toEqual(['init', 'init'])
    expect(builds().map(({ chunk }) => chunk)).toEqual([chunkOf(5, 5), chunkOf(6, 5)])
    reply()
    streamer.update(5 * 64 + 50, middle(5))
    expect(builds()).toHaveLength(4)
  })

  test('활성 3×3만 만들고, 진행 방향의 경계까지 16 m면 다음 줄을 미리 만든다', () => {
    const { streamer, builds, settle } = setUp()
    settle(middle(5), middle(5))
    expect(builds()).toHaveLength(9)
    // 동쪽으로 걷는다. 경계(384)까지 16 m가 되기 전에는 아무것도 더 만들지 않는다
    let x = middle(5)
    for (; x < 367; x += 0.5) settle(x, middle(5))
    expect(builds()).toHaveLength(9)
    settle(368.5, middle(5))
    const added = builds().slice(9)
    expect(added.map(({ chunk }) => chunk).sort((a, b) => a - b)).toEqual([
      chunkOf(7, 4),
      chunkOf(7, 5),
      chunkOf(7, 6),
    ])
    // 미리 만든 것은 활성이 될 때까지 올리지 않는다
    expect(streamer.isResident(chunkOf(7, 5))).toBe(false)
    expect(streamer.dataOf(chunkOf(7, 5))).toBeDefined()
  })

  test('같은 거리면 진행 방향 쪽이 먼저다', () => {
    const { streamer, builds, reply } = setUp()
    streamer.update(middle(5) - 0.1, middle(5))
    reply()
    for (let i = 0; i < 6; i++) {
      streamer.update(middle(5), middle(5))
      reply()
    }
    const order = builds().map(({ chunk }) => chunk)
    // 첫 프레임에는 방향을 몰랐다. 남은 모서리 넷 가운데 동쪽 둘이 먼저다
    const corners = order.filter((chunk) => distanceToChunk(chunk, middle(5), middle(5)) > 33)
    expect(corners.slice(0, 2).map((chunk) => chunk % CHUNK_ROW)).toEqual([6, 6])
  })

  test('필요 없어진 일은 취소하고, 늦게 온 결과는 버린다', () => {
    const { streamer, workers, open } = setUp()
    streamer.update(middle(2), middle(2))
    const old = open()
    streamer.update(middle(10), middle(10))
    const cancels = workers.flatMap(({ sent }) => sent.filter((each) => each.t === 'cancel'))
    expect(cancels).toHaveLength(2)
    for (const { events, job, chunk } of old) {
      events.message({ t: 'built', job, chunk, data: DATA, ms: 1 })
    }
    expect(streamer.dataOf(chunkOf(2, 2))).toBeUndefined()
    // 새 자리의 일은 바로 시작했다
    expect(open().map(({ chunk }) => chunk)).toContain(chunkOf(10, 10))
  })

  test('월드 밖의 청크는 찾지 않는다', () => {
    const { streamer, builds, settle } = setUp(320)
    settle(middle(0), middle(4))
    expect(builds()).toHaveLength(4)
    expect(streamer.waiting).toBe(false)
  })
})

describe('붙이고 떼기', () => {
  test('한 번에 하나씩 올린다', () => {
    const { streamer, attached, reply } = setUp()
    for (let i = 0; i < 40; i++) {
      const before = attached.length
      streamer.update(middle(5), middle(5))
      expect(attached.length - before).toBeLessThanOrEqual(1)
      reply()
    }
    expect(attached).toHaveLength(9)
  })

  test('5×5 밖만 떼고, 붙은 청크는 25를 넘지 않는다', () => {
    const { streamer, attached, detached, settle } = setUp()
    settle(middle(5), middle(5))
    settle(middle(6), middle(5))
    expect(detached).toEqual([])
    // 4열은 가운데가 7열이 되는 때 5×5 밖으로 나간다
    settle(middle(7), middle(5))
    const column = (cx: number) => [4, 5, 6].map((cz) => chunkOf(cx, cz))
    expect([...detached].sort((a, b) => a - b)).toEqual(column(4))
    settle(middle(8), middle(5))
    expect(detached.slice(3).sort((a, b) => a - b)).toEqual(column(5))
    for (const [cx, cz] of [
      [8, 6],
      [8, 7],
      [7, 7],
      [6, 7],
      [6, 6],
      [7, 6],
    ]) {
      settle(middle(cx), middle(cz))
      expect(streamer.stats().resident).toBeLessThanOrEqual(25)
    }
    expect(attached.length - detached.length).toBe(streamer.stats().resident)
  })

  test('CPU에는 최근에 쓴 49개만 남고, 되돌아가면 다시 만들지 않는다', () => {
    const { streamer, builds, settle } = setUp()
    settle(middle(1), middle(1))
    settle(middle(4), middle(1))
    const made = builds().length
    settle(middle(1), middle(1))
    expect(builds()).toHaveLength(made)
    for (let c = 1; c < 15; c++) settle(middle(c), middle(c))
    for (let c = 14; c > 0; c--) settle(middle(c), middle(15 - c))
    expect(streamer.stats().cached).toBe(CACHE_LIMIT)
    for (let dz = 0; dz <= 2; dz++) {
      for (let dx = 0; dx <= 2; dx++) expect(streamer.dataOf(chunkOf(dx, 13 + dz))).toBeDefined()
    }
  })
})

describe('늦음과 실패', () => {
  test('다 붙을 때까지 기다리게 하고, 처음과 순간 이동은 늦은 것으로 세지 않는다', () => {
    const { streamer, late, settle } = setUp()
    streamer.update(middle(5), middle(5))
    expect(streamer.waiting).toBe(true)
    settle(middle(5), middle(5))
    expect(streamer.waiting).toBe(false)
    streamer.update(middle(11), middle(11))
    expect(streamer.waiting).toBe(true)
    settle(middle(11), middle(11))
    expect(streamer.waiting).toBe(false)
    expect(late).toEqual([])
  })

  test('걷는 동안 30 m 안이 비면 늦은 것이다', () => {
    const { streamer, late, settle } = setUp()
    settle(middle(5), middle(5))
    // Worker가 답하지 않는 채로 동쪽으로 걷는다. 다음 줄(7열)은 x = 448에서 시작한다
    for (let x = middle(5); x < 417; x += 0.5) streamer.update(x, middle(5))
    expect(streamer.waiting).toBe(false)
    for (let x = 417; x < 420; x += 0.5) streamer.update(x, middle(5))
    expect(streamer.waiting).toBe(true)
    expect(late).toHaveLength(1)
    expect(streamer.stats().late).toBe(1)
  })

  test('한 번 실패하면 다시 맡기고, 또 실패하면 메인 스레드에서 만든다', () => {
    const { streamer, builds, fail } = setUp(64)
    streamer.update(32, 32)
    fail()
    streamer.update(32, 32)
    expect(builds()).toHaveLength(2)
    expect(streamer.stats().onMain).toBe(0)
    fail()
    streamer.update(32, 32)
    expect(builds()).toHaveLength(2)
    expect(streamer.stats().onMain).toBe(1)
    expect(streamer.waiting).toBe(false)
  })

  test('Worker가 죽으면 다시 띄우고 맡긴 일을 되찾는다. 두 번 죽은 뒤에는 새로 띄우지 않는다', () => {
    const { streamer, workers, open, settle } = setUp()
    streamer.update(middle(5), middle(5))
    workers[0].events.died('시험')
    expect(workers[0].ended).toBe(true)
    expect(workers).toHaveLength(3)
    streamer.update(middle(5), middle(5))
    expect(open().map(({ chunk }) => chunk)).toContain(chunkOf(5, 5))
    workers[1].events.died('시험')
    expect(workers).toHaveLength(3)
    settle(middle(5), middle(5))
    expect(streamer.waiting).toBe(false)
  })

  test('Worker를 띄우지 못하면 메인 스레드에서 한 프레임에 하나씩 만든다', () => {
    const { streamer, attached } = setUp(128, false)
    streamer.update(32, 32)
    expect(streamer.stats().onMain).toBe(1)
    for (let i = 0; i < 4; i++) streamer.update(32, 32)
    expect(attached).toHaveLength(4)
    expect(streamer.waiting).toBe(false)
  })
})
