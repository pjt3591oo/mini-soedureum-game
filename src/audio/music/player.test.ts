import { expect, test } from 'vitest'
import { SAMPLE_RATE } from '../synth/dsp.ts'
import { createMusicPlayer, MOST_VOICES } from './player.ts'
import { SCORES } from './scores.ts'
import type { LayerId, LayerLevels, MusicOut, MusicPlan, NoteClip, TuneId } from './types.ts'

const NONE: LayerLevels = {
  ...{ base: 0, melody: 0, pulse: 0, battle: 0, peril: 0 },
  ...{ wedgeOne: 0, wedgeTwo: 0, wedgeThree: 0 },
}
const planOf = (tune: TuneId | null, on: LayerId[], at: MusicPlan['at'] = 'now'): MusicPlan => ({
  ...{ tune, at, fade: 1 },
  layers: { ...NONE, ...Object.fromEntries(on.map((layer) => [layer, 1])) },
})

/** 예약한 것만 적는 가짜 컨텍스트. 소리는 내지 않는다 */
function rig() {
  const starts: { key: string; at: number }[] = []
  const stops: number[] = []
  const param = () => ({
    value: 0,
    ...{ setValueAtTime() {}, linearRampToValueAtTime() {} },
    ...{ setTargetAtTime() {}, cancelScheduledValues() {} },
  })
  const node = () => ({
    ...{ gain: param(), pan: param(), frequency: param(), Q: param(), playbackRate: param() },
    connect: <T>(to: T) => to,
    disconnect() {},
  })
  let asked = ''
  const context = {
    currentTime: 0,
    ...{
      createGain: node,
      createStereoPanner: node,
      createBiquadFilter: node,
      createWaveShaper: node,
    },
    createBufferSource: () => {
      const key = asked
      let isStarted = false
      return {
        ...node(),
        start(at: number) {
          isStarted = true
          starts.push({ key, at })
        },
        stop(at: number) {
          // 진짜 노드는 시작하기 전에 멈추면 던진다
          if (!isStarted) throw new Error('시작하지 않았다')
          stops.push(at)
        },
      }
    },
  }
  const buffer = { duration: 1.5, length: 1.5 * SAMPLE_RATE } as AudioBuffer
  const clip = (key: string): NoteClip => {
    asked = key
    return { buffer, hold: { from: 0.4, to: 1.4 } }
  }
  const out = { dry: node(), wet: node(), clip } as unknown as MusicOut
  const player = createMusicPlayer(context as unknown as BaseAudioContext, out)
  const run = (seconds: number) => {
    const end = context.currentTime + seconds
    while (context.currentTime < end) {
      player.tick()
      context.currentTime += 0.1
    }
  }
  return { context, player, run, starts, stops }
}
const countOf = (id: TuneId, layer: LayerId) =>
  SCORES[id].parts
    .filter((part) => part.layer === layer)
    .reduce((sum, { notes }) => sum + notes.length, 0)
const loopSeconds = (id: TuneId) => {
  const { bars, beatsPerBar, bpm } = SCORES[id]
  return (bars * beatsPerBar * 60) / bpm
}

test('한 바퀴에 악보의 음을 하나도 빠뜨리거나 겹치지 않고, 돌아가서 이어 친다', () => {
  const { player, run, starts } = rig()
  player.setPlan(planOf('pond', ['base']))
  const loop = loopSeconds('pond')
  run(2 * loop + 1)
  const inLoop = (n: number) =>
    starts.filter(({ at }) => at >= n * loop + 0.03 && at < (n + 1) * loop + 0.03).length
  expect(inLoop(0)).toBe(countOf('pond', 'base'))
  expect(inLoop(1)).toBe(countOf('pond', 'base'))
})

test('같은 계획을 프레임마다 불러도 처음으로 돌아가지 않는다', () => {
  const [once, often] = [rig(), rig()]
  once.player.setPlan(planOf('yard', ['base', 'melody']))
  once.run(20)
  for (let i = 0; i < 200; i++) {
    often.player.setPlan(planOf('yard', ['base', 'melody']))
    often.run(0.1)
  }
  expect(often.starts.slice(0, 80)).toEqual(once.starts.slice(0, 80))
})

test('꺼진 겹은 예약하지 않고, 켜면 다음 박부터, 다시 켜도 같은 음을 두 번 치지 않는다', () => {
  const { player, run, starts } = rig()
  const isDrum = ({ key }: { key: string }) => key.startsWith('bigDrum')
  player.setPlan(planOf('charMother', ['base']))
  run(4)
  expect(starts.filter(isDrum)).toEqual([])
  player.setPlan(planOf('charMother', ['base', 'battle']))
  run(4)
  const first = starts.find(isDrum)?.at ?? 0
  expect(first).toBeGreaterThan(4)
  expect(first).toBeLessThan(5.6)
  player.setPlan(planOf('charMother', ['base']))
  run(1)
  player.setPlan(planOf('charMother', ['base', 'battle']))
  run(6)
  const drums = starts.filter(isDrum).map(({ at }) => at)
  for (const [i, at] of drums.entries()) {
    if (i > 0) expect(at - (drums[i - 1] ?? 0)).toBeGreaterThan(0.1)
  }
})

test('곡은 마디에서 갈아타고, 고요에서는 새 음이 없다', () => {
  const { context, player, run, starts } = rig()
  player.setPlan(planOf('pond', ['base']))
  run(1)
  player.setPlan(planOf('greatBellows', ['pulse'], 'bar'))
  run(6)
  const turn = starts.find(({ key }) => key.startsWith('reed'))?.at ?? 0
  // 첫 마디는 0.06초에 시작하고 2.5초다
  expect(turn).toBeCloseTo(2.56, 1)
  player.setPlan(planOf(null, []))
  run(3)
  const before = starts.length
  run(5)
  expect(starts.length).toBe(before)
  expect(player.voiceCount).toBe(0)
  expect(context.currentTime).toBeGreaterThan(14)
})

test('오래 밀렸다 돌아오면 지나간 음을 한꺼번에 쏟지 않는다', () => {
  const { context, player, run, starts } = rig()
  player.setPlan(planOf('tongueTwo', ['base', 'melody', 'pulse', 'battle', 'peril']))
  run(2)
  const before = starts.length
  context.currentTime += 30
  player.tick()
  expect(starts.length - before).toBeLessThan(MOST_VOICES)
  for (const { at } of starts.slice(before)) expect(at).toBeGreaterThanOrEqual(context.currentTime)
})

test('멈추면 예약까지 끊고, 다시 정하면 처음부터 친다', () => {
  const { player, run, starts, stops, context } = rig()
  player.setPlan(planOf('pond', ['base']))
  run(3)
  player.stop()
  expect(Math.max(...stops.slice(-3))).toBeLessThan(context.currentTime + 0.1)
  const before = starts.length
  run(3)
  expect(starts.length).toBe(before)
  player.setPlan(planOf('pond', ['base']))
  run(1)
  expect(starts[before]?.key).toBe(starts[0]?.key)
})
