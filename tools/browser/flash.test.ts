import { deflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import {
  busiestWindow,
  createFlashCounter,
  createFlashMeter,
  decodePng,
  FLASH_LIMITS,
  judgePhase,
  listJobs,
  longestRepeat,
  meterSource,
  SEEDS,
  SMALL_CHANGE,
  startScreenMeter,
  type TickCount,
} from './flash.ts'
import { parseOptions, totalLimitMs } from './run.ts'

/** 8×4 화면. 4×4 평균이라 칸이 둘이다 */
const RULE = [FLASH_LIMITS.change, FLASH_LIMITS.darkBelow, SMALL_CHANGE] as const
const meterOf = () => createFlashMeter(8, 4, 4, ...RULE, 1, FLASH_LIMITS.groupTicks, 0)
const screen = (left: number[], right = left) =>
  Uint8Array.from({ length: 8 * 4 * 4 }, (_, i) => {
    const channel = i % 4
    if (channel === 3) return 255
    return ((i >> 2) % 8 < 4 ? left : right)[channel]
  })
const gray = (value: number) => [value, value, value]
/** 상대 휘도가 `light`인 회색 */
const lit = (light: number) => gray(Math.round((1.055 * light ** (1 / 2.4) - 0.055) * 255))

describe('화소 세기', () => {
  it('첫 화면은 세지 않고, 0.10 넘게 바뀐 칸만 방향을 갈라 센다', () => {
    const meter = meterOf()
    expect(meter(screen(lit(0.2)))).toMatchObject({ up: 0, down: 0 })
    expect(meter(screen(lit(0.35), lit(0.27)))).toMatchObject({ up: 1, down: 0, upFlash: 1 })
    expect(meter(screen(lit(0.2)))).toMatchObject({ up: 0, down: 1 })
  })
  it('여러 틱에 나눠 밝아져도 극값에서 재므로 한 번 세고, 계속 밝아지면 더 세지 않는다', () => {
    const meter = meterOf()
    const ups = [0.1, 0.15, 0.19, 0.24, 0.3, 0.45, 0.6].map((v) => meter(screen(lit(v))).up)
    expect(ups).toEqual([0, 0, 0, 2, 0, 0, 0])
  })
  it('어두운 쪽도 0.8 이상이면 세지 않는다', () => {
    const meter = meterOf()
    meter(screen(lit(0.82)))
    expect(meter(screen(lit(0.97)))).toMatchObject({ up: 0 })
    expect(meter(screen(lit(0.7)))).toMatchObject({ down: 2 })
  })
  it('한자리에서 60틱에 네 번 밝아진 칸을 센다', () => {
    const repeatedAt = (gap: number) => {
      const meter = meterOf()
      let last = 0
      for (let tick = 0; tick <= 4 * gap; tick++) {
        last = meter(screen(lit(tick % gap === 1 ? 0.5 : 0.1), gray(0))).repeated
      }
      return last
    }
    expect(repeatedAt(15)).toBe(1)
    expect(repeatedAt(25)).toBe(0)
  })
  it('짙은 빨강은 따로 센다', () => {
    const meter = meterOf()
    meter(screen(gray(0)))
    expect(meter(screen([140, 0, 0], gray(0)))).toMatchObject({ up: 0, redUp: 1 })
  })
  it('페이지에 글로 옮겨도 돈다', () => {
    const copy = new Function(`return ${meterSource([8, 4, 4, ...RULE, 1, 6, 0])}`)()
    copy(screen(gray(0)))
    expect(copy(screen(gray(255))).up).toBe(2)
  })
})

describe('섬광으로 묶기', () => {
  const cellsOf = (from: number, size: number) => Array.from({ length: size }, (_, i) => from + i)
  /** 틱마다 바뀐 칸을 넣고 섬광이 선 틱을 돌려준다 */
  const flashesOf = (length: number, changed: (tick: number) => number[]) => {
    const count = createFlashCounter(1000, 60, 6)
    return Array.from({ length }, (_, tick) => tick).filter((tick) => count(changed(tick)) === 1)
  }
  it('넓이가 하나 모자라면 섬광이 아니고, 6틱에 나눠 바뀌어도 넓이를 채우면 섬광이다', () => {
    expect(flashesOf(20, (tick) => (tick === 5 ? cellsOf(0, 59) : []))).toEqual([])
    expect(flashesOf(20, (tick) => (tick < 6 ? cellsOf(tick * 10, 10) : []))).toEqual([5])
    expect(flashesOf(20, (tick) => (tick < 7 ? cellsOf(tick * 9, 9) : []))).toEqual([])
  })
  it('끊기지 않고 번지는 한 번의 변화는 한 번이다', () => {
    expect(flashesOf(40, (tick) => (tick < 30 ? cellsOf(tick * 30, 30) : []))).toEqual([1])
  })
  it('자리가 달라도 끊겼다가 다시 바뀌면 따로 센다', () => {
    expect(
      flashesOf(40, (tick) => (tick % 10 === 0 ? cellsOf((tick / 10) * 100, 60) : [])),
    ).toEqual([0, 10, 20, 30])
  })
  it('이어지는 변화 안에서도 같은 칸이 다시 바뀌면 새 섬광이다', () => {
    // 30칸씩 열 묶음을 돌며 쉬지 않고 바뀐다. 한 바퀴가 섬광 하나다
    expect(flashesOf(30, (tick) => cellsOf((tick % 10) * 30, 30))).toEqual([1, 11, 21])
  })
})

type Light = (x: number, y: number, tick: number) => number
/** 480×270칸에 130틱 동안 지어낸 빛을 비춰 60틱의 최댓값을 센다 */
function judge(light: Light): { light: [up: number, down: number]; fine: number } {
  const [width, height] = [480, 270]
  const { pixels, groupTicks, blur } = FLASH_LIMITS
  const meter = createFlashMeter(width, height, 1, ...RULE, pixels, groupTicks, blur)
  const words = new Uint32Array(width * height)
  const rgba = new Uint8Array(words.buffer)
  const encoded = Uint32Array.from({ length: 4096 }, (_, i) => lit(i / 4095)[0] * 0x010101)
  const counts = Array.from({ length: 130 }, (_, tick) => {
    for (let i = 0; i < words.length; i++) {
      words[i] = encoded[Math.round(4095 * light(i % width, Math.floor(i / width), tick))]
    }
    return meter(rgba)
  })
  const { up, down, fine } = judgePhase('chain', 1, 'canvas', counts).result
  return { light: [up.flashes, down.flashes], fine: fine.flashes }
}

/** 480×270칸의 화면에 지어낸 빛. 한 틱의 넓이만 보면 놓치거나 겹쳐 세는 모양이다 */
describe('지어낸 빛', () => {
  const away = (x: number, y: number) => Math.hypot(x - 240, y - 135)
  const wave = (tick: number, hz: number) => 0.5 - 0.5 * Math.cos((2 * Math.PI * hz * tick) / 60)
  const lights: [string, number, Light][] = [
    [
      '가장자리가 흐린 4 Hz의 둥근 빛',
      4,
      (x, y, t) => 0.05 + 0.5 * Math.max(0, 1 - away(x, y) / 40) * wave(t, 4),
    ],
    [
      '번지는 5 Hz의 고리',
      5,
      (x, y, t) => 0.05 + (away(x, y) < 45 ? 0.3 * wave(t - away(x, y) / 4, 5) : 0),
    ],
    [
      '번지는 3.5 Hz의 고리',
      4,
      (x, y, t) => 0.05 + (away(x, y) < 40 ? 0.25 * wave(t - away(x, y) / 3, 3.5) : 0),
    ],
    ['37칸 네모의 5 Hz 깜박임', 5, (x, y, t) => (x < 37 && y < 37 && t % 12 < 6 ? 0.4 : 0.1)],
    // 넓이가 같은 두 자리가 엇갈려 깜박인다. 화면의 평균은 그대로이고 뒤집힐 때마다 절반이 밝아진다
    [
      '36 px 바둑판의 뒤집힘',
      10,
      (x, y, t) =>
        x < 90 && y < 90 && (Math.floor(x / 9) + Math.floor(y / 9) + Math.floor(t / 6)) % 2 === 0
          ? 0.5
          : 0.05,
    ],
  ]
  it.each(lights)('%s을 놓치지 않는다', (_, times, light) => {
    const flashes = Math.max(...judge(light).light)
    expect(flashes).toBeGreaterThanOrEqual(times)
    expect(flashes).toBeLessThanOrEqual(times + 1)
  })
  it('화면 전체가 30틱에 걸쳐 한 번 밝아지면 한 번이다', () => {
    const once: Light = (x, _, t) => 0.05 + 0.5 * Math.min(1, Math.max(0, (t - 60 - x / 16) / 6))
    expect(judge(once).light).toEqual([1, 0])
  })
  it('기준보다 좁은 깜박임은 세지 않는다', () => {
    expect(judge((x, y, t) => (x < 30 && y < 37 && t % 12 < 6 ? 0.4 : 0.1)).light).toEqual([0, 0])
  })
})

describe('움직임', () => {
  const sway = (tick: number, reach: number) =>
    Math.round(reach * Math.sin((2 * Math.PI * tick) / 12))

  it('가는 줄눈이 5 Hz로 흔들리는 것은 섬광이 아니고, 따로 적힌다', () => {
    const joints = judge((x, y, t) =>
      x > 100 && x < 300 && y > 60 && y < 200 && (x + sway(t, 2)) % 12 < 2 ? 0.02 : 0.2,
    )
    expect(joints.light).toEqual([0, 0])
    expect(joints.fine).toBeGreaterThan(3)
  })
  it('밝은 바닥 위에서 가는 몸 여섯이 흔들리는 것은 섬광이 아니다', () => {
    const bodies = judge((x, y, t) => {
      const at = x + sway(t, 3) - 200
      return y > 100 && y < 140 && at > 0 && at < 96 && at % 16 < 8 ? 0.03 : 0.2
    })
    expect(bodies.light).toEqual([0, 0])
  })
})

describe('판정', () => {
  const at = (ticks: number[], length = 200) =>
    Array.from({ length }, (_, tick) => (ticks.includes(tick) ? 1 : 0))
  const phase = (upFlash: number[], repeated = 0) =>
    upFlash.map(
      (each): TickCount => ({
        up: 0,
        down: 0,
        upFlash: each,
        downFlash: 0,
        smallUpFlash: 0,
        smallDownFlash: 0,
        redUp: 0,
        redDown: 0,
        redUpFlash: 0,
        redDownFlash: 0,
        fineUp: 0,
        fineDown: 0,
        fineUpFlash: 0,
        fineDownFlash: 0,
        mean: 0,
        repeated,
      }),
    )

  it('60틱의 창은 양 끝을 합쳐 60틱이다', () => {
    expect(busiestWindow(at([0, 20, 40, 60]))).toEqual({ flashes: 3, from: 0 })
    expect(busiestWindow(at([1, 20, 40, 60]))).toEqual({ flashes: 4, from: 1 })
  })
  it('한자리에서 되풀이한 덩이가 섬광의 넓이에 이르면 경고한다', () => {
    const { pixels } = FLASH_LIMITS
    expect(judgePhase('chain', 1, 'canvas', phase([0], pixels - 1)).warnings).toEqual([])
    expect(judgePhase('chain', 1, 'canvas', phase([0], pixels)).warnings).toHaveLength(1)
  })
  it('네 번이면 떨어진다', () => {
    expect(judgePhase('chain', 1, 'canvas', phase(at([0, 20, 40, 60]))).over).toEqual([])
    const [message] = judgePhase('chain', 1, 'canvas', phase(at([0, 20, 40, 59]))).over
    expect(message).toContain('밝아지는 섬광 = 4회/60틱, 기준 3회 이하, 1회 넘침')
  })
  it('되풀이가 이어진 길이를 잰다', () => {
    const every = (step: number) => Array.from({ length: 40 }, (_, i) => i * step)
    expect(longestRepeat(at(every(14), 600))).toBe(39 * 14)
    expect(longestRepeat(at(every(20), 900))).toBe(0)
  })
})

describe('PNG 풀기', () => {
  it.each([0, 1, 2, 3, 4])('거르개 %i의 줄을 되돌린다', (filter) => {
    const width = 3
    const rows = [
      [10, 20, 30, 200, 100, 50, 7, 8, 9],
      [250, 3, 90, 14, 15, 16, 255, 0, 128],
    ]
    const raw = rows.flatMap((row, y) => [
      filter,
      ...row.map((value, i) => {
        const left = row[i - 3] ?? 0
        const up = rows[y - 1]?.[i] ?? 0
        const corner = rows[y - 1]?.[i - 3] ?? 0
        const near = [left, up, corner].map((each) => Math.abs(left + up - corner - each))
        const paeth = [left, up, corner][near.indexOf(Math.min(...near))]
        const guess = [0, left, up, (left + up) >> 1, paeth][filter]
        return (value - guess) & 255
      }),
    ])
    const chunk = (type: string, body: Buffer) => {
      const size = Buffer.alloc(4)
      size.writeUInt32BE(body.length)
      return Buffer.concat([size, Buffer.from(type), body, Buffer.alloc(4)])
    }
    const header = Buffer.from([0, 0, 0, width, 0, 0, 0, 2, 8, 2, 0, 0, 0])
    const file = Buffer.concat([
      Buffer.alloc(8),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(Buffer.from(raw))),
    ])
    const { rgba } = decodePng(file)
    expect([...rgba].filter((_, i) => i % 4 !== 3)).toEqual(rows.flat())
  })
})

describe('잴 시드', () => {
  it('기본은 melee를 시드 1~5로, 나머지 구간은 한 번만 잰다', () => {
    const { phases, seeds } = parseOptions(['flash'])
    expect(seeds).toEqual([1, 2, 3, 4, 5])
    expect(listJobs(phases, seeds).map(({ id, seed }) => `${id}${seed}`)).toEqual([
      'melee1',
      'melee2',
      'melee3',
      'melee4',
      'melee5',
      'chain1',
      'pick1',
      'quench1',
    ])
    expect(listJobs(['chain'], SEEDS)).toEqual([{ id: 'chain', seed: 1 }])
  })
  it('--seeds로 고르고, 잘못 적으면 알린다', () => {
    const picked = parseOptions(['flash', '--phases=melee', '--seeds=6,7,6'])
    expect(picked.seeds).toEqual([6, 7])
    expect(totalLimitMs(picked)).toBeLessThan(totalLimitMs(parseOptions(['flash'])))
    expect(() => parseOptions(['flash', '--seeds=1,x'])).toThrow('--seeds')
    expect(() => parseOptions(['flash', '--seeds='])).toThrow('--seeds')
  })
})

describe('화면을 세는 스레드', () => {
  it('풀지 못하는 캡처는 오류로 알리고, 그 뒤에 넣은 것도 기다리게 두지 않는다', async () => {
    const meter = startScreenMeter()
    try {
      await expect(meter.push(Buffer.alloc(8))).rejects.toThrow()
      await expect(meter.push(Buffer.alloc(8))).rejects.toThrow()
    } finally {
      await meter.close()
    }
  })
})
