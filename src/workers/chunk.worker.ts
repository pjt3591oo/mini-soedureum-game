// 청크를 만든다(06의 9.5절). 줄 사이마다 숨을 돌려 취소를 듣는다.
import {
  buffersOf,
  type ChunkBuilder,
  type ChunkData,
  type ChunkSource,
  createChunkBuilder,
} from '../render/build/chunkBuilder.ts'

export type ToWorker =
  | ({ t: 'init' } & ChunkSource)
  /** 작은 `priority`부터 만든다 */
  | { t: 'build'; job: number; chunk: number; priority: number }
  | { t: 'cancel'; job: number }

export type FromWorker =
  | { t: 'ready' }
  | { t: 'built'; job: number; chunk: number; data: ChunkData; ms: number }
  | { t: 'failed'; job: number; chunk: number; message: string }

type Job = Extract<ToWorker, { t: 'build' }>

let build: ChunkBuilder | null = null
const waiting: Job[] = []
let current = -1
let isBusy = false

const send = (reply: FromWorker, transfer: ArrayBuffer[] = []) =>
  self.postMessage(reply, { transfer })

const pause = new MessageChannel()
/** 밀린 메시지를 먼저 처리하게 한다. setTimeout은 겹쳐 부르면 4 ms씩 기다린다 */
const breathe = () =>
  new Promise<void>((resolve) => {
    pause.port1.onmessage = () => resolve()
    pause.port2.postMessage(0)
  })

async function make({ job, chunk }: Job): Promise<void> {
  current = job
  try {
    if (!build) throw new Error('init보다 build가 먼저 왔다')
    const steps = build(chunk)
    let ms = 0
    for (;;) {
      const start = performance.now()
      const { done, value } = steps.next()
      ms += performance.now() - start
      if (done) {
        send({ t: 'built', job, chunk, data: value, ms }, buffersOf(value))
        return
      }
      await breathe()
      // 취소된 일에는 답하지 않는다. 메인 스레드는 취소할 때 이미 잊었다
      if (current !== job) return
    }
  } catch (error) {
    send({ t: 'failed', job, chunk, message: error instanceof Error ? error.message : `${error}` })
  }
}

async function work(): Promise<void> {
  if (isBusy) return
  isBusy = true
  while (waiting.length > 0) {
    waiting.sort((a, b) => a.priority - b.priority)
    const [next] = waiting.splice(0, 1)
    await make(next)
  }
  isBusy = false
}

self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if (data.t === 'init') {
    build = createChunkBuilder(data)
    send({ t: 'ready' })
  } else if (data.t === 'build') {
    waiting.push(data)
    void work()
  } else {
    const at = waiting.findIndex(({ job }) => job === data.job)
    if (at >= 0) waiting.splice(at, 1)
    else if (current === data.job) current = -1
  }
}
