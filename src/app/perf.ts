/** 오래 켜 둔 창에서 끝없이 쌓이지 않게 한다. 240 Hz로 2분이 넘는다 */
const MAX_SAMPLES = 30_000

/** 값은 모두 ms다 */
export interface PerfSamples {
  /** rAF 간격 */
  frames: number[]
  /** 프레임마다 메인 스레드가 일한 시간. `frames`와 순서가 같다 */
  cpu: number[]
  /** 틱마다 `step`에 든 시간. 프레임 수와 다르다 */
  sim: number[]
}

export interface PerfRecorder {
  frame(intervalMs: number, cpuMs: number): void
  simStep(ms: number): void
  /** 앞 구간을 닫아 돌려주고 새 구간을 연다. 구간이 길면 끝의 값만 남는다 */
  take(): PerfSamples
  /** 지금 구간의 요약. 구간을 닫지 않는다 */
  summary(): { count: number; frameP50: number; frameP95: number; cpuP95: number; simP95: number }
}

const empty = (): PerfSamples => ({ frames: [], cpu: [], sim: [] })

function percentile(values: readonly number[], p: number): number {
  const sorted = values.toSorted((a, b) => a - b)
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] ?? 0
}

export function createPerfRecorder(): PerfRecorder {
  let samples = empty()
  const push = (list: number[], value: number) => {
    list.push(value)
    if (list.length >= MAX_SAMPLES * 2) list.splice(0, MAX_SAMPLES)
  }
  return {
    frame(intervalMs, cpuMs) {
      push(samples.frames, intervalMs)
      push(samples.cpu, cpuMs)
    },
    simStep(ms) {
      push(samples.sim, ms)
    },
    take() {
      const taken = samples
      samples = empty()
      return taken
    },
    summary: () => ({
      count: samples.frames.length,
      frameP50: percentile(samples.frames, 0.5),
      frameP95: percentile(samples.frames, 0.95),
      cpuP95: percentile(samples.cpu, 0.95),
      simP95: percentile(samples.sim, 0.95),
    }),
  }
}
