// 청크를 필요한 순서로 만들고 붙이고 떼는 일(05의 12.3절, 06의 9.5절). 엔진은 `attach`와 `detach` 뒤에 있다.
import { CHUNK_SIZE } from '../../shared/constants.ts'
import type { FromWorker, ToWorker } from '../../workers/chunk.worker.ts'
import {
  CHUNK_ROW,
  type ChunkBuilder,
  type ChunkData,
  type ChunkSource,
  createChunkBuilder,
  finish,
} from '../build/chunkBuilder.ts'

const WORKERS = 2
/** 진행 방향의 경계까지 이만큼 남으면 다음 줄을 미리 만든다(m) */
const AHEAD = 16
/** CPU에 남기는 청크 수 */
export const CACHE_LIMIT = 49
/** 이 안에 붙지 않은 청크가 있으면 늦은 것이다(m) */
const LATE_WITHIN = 30
/** Worker가 이만큼 죽으면 메인 스레드에서 만든다 */
const MAX_DEATHS = 2

export interface WorkerPort {
  post(message: ToWorker): void
  terminate(): void
}
export interface WorkerEvents {
  message(reply: FromWorker): void
  died(reason: string): void
}

export interface StreamerParts {
  source: ChunkSource
  /** Worker를 못 만들면 던진다 */
  spawn(events: WorkerEvents): WorkerPort
  /** GPU에 올린다. 한 프레임에 한 번만 부른다 */
  attach(chunk: number, data: ChunkData): void
  detach(chunk: number): void
  /** 걷는 동안 늦었다. 처음 준비할 때와 순간 이동한 때는 부르지 않는다 */
  onLate?(chunk: number, distance: number): void
  onTrouble?(message: string): void
}

export interface StreamerStats {
  resident: number
  cached: number
  building: number
  built: number
  cancelled: number
  /** 메인 스레드에서 만든 수 */
  onMain: number
  /** 걷는 동안 늦은 횟수 */
  late: number
  /** 만드는 데 든 시간(ms) */
  meanMs: number
  maxMs: number
}

export interface ChunkStreamer {
  /** 프레임마다 한 번. (x, z)는 플레이어의 자리다 */
  update(x: number, z: number): void
  /** 둘레가 아직 준비되지 않았다. 참인 동안 sim을 진행하지 않는다 */
  readonly waiting: boolean
  /** CPU에 남은 결과. 활성 청크의 것은 밀려나지 않는다 */
  dataOf(chunk: number): ChunkData | undefined
  isResident(chunk: number): boolean
  stats(): StreamerStats
  dispose(): void
}

interface Job {
  id: number
  chunk: number
  worker: Slot
}
interface Slot {
  port: WorkerPort
  job: Job | null
}

/** (x, z)에서 청크의 사각형까지의 거리(m) */
export function distanceToChunk(chunk: number, x: number, z: number): number {
  const left = (chunk % CHUNK_ROW) * CHUNK_SIZE
  const top = Math.floor(chunk / CHUNK_ROW) * CHUNK_SIZE
  const outX = Math.max(left - x, x - left - CHUNK_SIZE, 0)
  const outZ = Math.max(top - z, z - top - CHUNK_SIZE, 0)
  return Math.hypot(outX, outZ)
}

export function createChunkStreamer(parts: StreamerParts): ChunkStreamer {
  const { source, attach, detach } = parts
  const side = source.terrain.size / CHUNK_SIZE
  /** 넣은 차례가 쓴 차례다. 앞에 있는 것이 가장 오래 쓰지 않았다 */
  const cache = new Map<number, ChunkData>()
  const resident = new Set<number>()
  const jobs = new Map<number, Job>()
  /** 실패한 횟수. 두 번이면 메인 스레드가 만든다 */
  const failures = new Map<number, number>()
  const slots: Slot[] = []
  let deaths = 0
  let builder: ChunkBuilder | null = null
  let nextJob = 1
  let waiting = true
  /** 처음이거나 순간 이동한 뒤라 늦는 것이 당연한가 */
  let isExpected = true
  let last: { x: number; z: number } | null = null
  const heading = { x: 0, z: 0 }
  const counts = { built: 0, cancelled: 0, onMain: 0, late: 0, sumMs: 0, maxMs: 0 }

  const keep = (chunk: number, data: ChunkData, ms: number) => {
    cache.set(chunk, data)
    failures.delete(chunk)
    counts.built += 1
    counts.sumMs += ms
    counts.maxMs = Math.max(counts.maxMs, ms)
  }

  const startWorker = () => {
    const slot: Slot = {
      job: null,
      port: parts.spawn({
        message(reply) {
          if (reply.t === 'ready') return
          // 취소한 뒤에 도착한 결과는 버린다
          const job = jobs.get(reply.chunk)
          if (job?.id !== reply.job) return
          jobs.delete(reply.chunk)
          slot.job = null
          if (reply.t === 'built') {
            keep(reply.chunk, reply.data, reply.ms)
            return
          }
          failures.set(reply.chunk, (failures.get(reply.chunk) ?? 0) + 1)
          parts.onTrouble?.(`청크 ${reply.chunk}: ${reply.message}`)
        },
        died(reason) {
          const at = slots.indexOf(slot)
          if (at < 0) return
          slots.splice(at, 1)
          slot.port.terminate()
          if (slot.job) jobs.delete(slot.job.chunk)
          deaths += 1
          parts.onTrouble?.(`청크 Worker가 멈췄다: ${reason}`)
          if (deaths < MAX_DEATHS) tryStart()
        },
      }),
    }
    slots.push(slot)
    slot.port.post({ t: 'init', ...source })
  }
  const tryStart = () => {
    try {
      startWorker()
    } catch (error) {
      deaths = MAX_DEATHS
      parts.onTrouble?.(`청크 Worker를 띄우지 못했다: ${error}`)
    }
  }
  for (let i = 0; i < WORKERS && deaths < MAX_DEATHS; i++) tryStart()

  const inWorld = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < side && cz < side

  /** 활성 3×3과, 진행 방향으로 곧 활성이 될 줄. 먼저 필요한 것이 앞이다 */
  const pickWanted = (x: number, z: number) => {
    const cx = Math.floor(x / CHUNK_SIZE)
    const cz = Math.floor(z / CHUNK_SIZE)
    /** 다음 줄이 필요해질 쪽. 멀거나 그쪽으로 가지 않으면 0 */
    const ahead = (at: number, speed: number) => {
      const inside = at - Math.floor(at / CHUNK_SIZE) * CHUNK_SIZE
      if (speed > 0.2 && CHUNK_SIZE - inside <= AHEAD) return 1
      return speed < -0.2 && inside <= AHEAD ? -1 : 0
    }
    const stepX = ahead(x, heading.x)
    const stepZ = ahead(z, heading.z)
    const active: number[] = []
    const early: number[] = []
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (!inWorld(cx + dx, cz + dz)) continue
        const chunk = (cz + dz) * CHUNK_ROW + cx + dx
        const isHere = (ox: number, oz: number) => Math.abs(dx - ox) <= 1 && Math.abs(dz - oz) <= 1
        if (isHere(0, 0)) active.push(chunk)
        else if (isHere(stepX, 0) || isHere(0, stepZ) || isHere(stepX, stepZ)) early.push(chunk)
      }
    }
    const rank = (chunk: number) => {
      const toX = ((chunk % CHUNK_ROW) + 0.5) * CHUNK_SIZE - x
      const toZ = (Math.floor(chunk / CHUNK_ROW) + 0.5) * CHUNK_SIZE - z
      const forward = (toX * heading.x + toZ * heading.z) / (Math.hypot(toX, toZ) || 1)
      // 거리가 같을 때만 진행 방향이 차례를 가른다
      return distanceToChunk(chunk, x, z) - 0.01 * forward
    }
    const byRank = (a: number, b: number) => rank(a) - rank(b)
    return { cx, cz, active: active.sort(byRank), early: early.sort(byRank) }
  }

  const request = (wanted: readonly number[]) => {
    for (const { id, chunk, worker } of [...jobs.values()]) {
      if (wanted.includes(chunk)) continue
      jobs.delete(chunk)
      worker.job = null
      worker.port.post({ t: 'cancel', job: id })
      counts.cancelled += 1
    }
    let hasBuilt = false
    wanted.forEach((chunk, priority) => {
      if (cache.has(chunk) || jobs.has(chunk)) return
      if (slots.length === 0 || (failures.get(chunk) ?? 0) >= 2) {
        // 한 프레임에 하나만 만든다. 화면이 멎는 시간을 나눈다
        if (hasBuilt) return
        hasBuilt = true
        builder ??= createChunkBuilder(source)
        const start = performance.now()
        const data = finish(builder(chunk))
        keep(chunk, data, performance.now() - start)
        counts.onMain += 1
        return
      }
      const worker = slots.find(({ job }) => job === null)
      if (!worker) return
      const job = { id: nextJob++, chunk, worker }
      worker.job = job
      jobs.set(chunk, job)
      worker.port.post({ t: 'build', job: job.id, chunk, priority })
    })
  }

  return {
    update(x, z) {
      const moved = last ? Math.hypot(x - last.x, z - last.z) : 0
      if (moved > CHUNK_SIZE / 4) {
        // 한 프레임에 걸을 수 없는 거리다
        isExpected = true
        heading.x = heading.z = 0
      } else if (last && moved > 1e-4) {
        heading.x = (x - last.x) / moved
        heading.z = (z - last.z) / moved
      }
      last = { x, z }
      const { cx, cz, active, early } = pickWanted(x, z)
      const wanted = [...active, ...early]
      request(wanted)

      for (const chunk of resident) {
        const awayX = Math.abs((chunk % CHUNK_ROW) - cx)
        const awayZ = Math.abs(Math.floor(chunk / CHUNK_ROW) - cz)
        if (awayX <= 2 && awayZ <= 2) continue
        resident.delete(chunk)
        detach(chunk)
      }
      for (const chunk of active) {
        const data = cache.get(chunk)
        if (!data || resident.has(chunk)) continue
        attach(chunk, data)
        resident.add(chunk)
        break
      }

      for (const chunk of wanted) {
        const data = cache.get(chunk)
        if (!data) continue
        cache.delete(chunk)
        cache.set(chunk, data)
      }
      for (const chunk of cache.keys()) {
        if (cache.size <= CACHE_LIMIT) break
        if (!active.includes(chunk)) cache.delete(chunk)
      }

      const missing = active.find((chunk) => !resident.has(chunk))
      if (missing === undefined) {
        waiting = false
        isExpected = false
      } else if (!waiting) {
        const distance = distanceToChunk(missing, x, z)
        // 순간 이동했으면 둘레가 모두 찰 때까지 기다린다
        if (distance >= LATE_WITHIN && !isExpected) return
        waiting = true
        if (isExpected) return
        counts.late += 1
        parts.onLate?.(missing, distance)
      }
    },
    get waiting() {
      return waiting
    },
    dataOf: (chunk) => cache.get(chunk),
    isResident: (chunk) => resident.has(chunk),
    stats: () => ({
      resident: resident.size,
      cached: cache.size,
      building: jobs.size,
      built: counts.built,
      cancelled: counts.cancelled,
      onMain: counts.onMain,
      late: counts.late,
      meanMs: counts.built > 0 ? counts.sumMs / counts.built : 0,
      maxMs: counts.maxMs,
    }),
    dispose() {
      for (const { port } of slots) port.terminate()
      slots.length = 0
      jobs.clear()
      cache.clear()
    },
  }
}
