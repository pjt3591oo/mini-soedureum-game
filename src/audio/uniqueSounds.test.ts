// 싸움을 바꾸는 이름쇠와 되울림의 소리(02의 15.2절). 파형의 길이와 대역은 jobSounds.test.ts와 tools/checks가 잰다.
import { expect, test } from 'vitest'
import { playVariants, variantKey } from '../data/soundCues.ts'
import { UNIQUE_IDS, UNIQUES } from '../data/uniques.ts'
import type { UniqueId } from '../shared/growthIds.ts'
import { JOB_IDS, type JobId } from '../shared/jobs.ts'
import { createRng } from '../shared/rng.ts'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { createCueMap } from './cueMap.ts'
import { createMusicDirector } from './music/director.ts'

const at = { x: 0, z: 0 }
const viewOf = (job: JobId) =>
  ({ player: { ...at, band: 'black', head: 'head.broad' }, run: { job } }) as unknown as SimView
const fired = (unique: UniqueId, tick: number) =>
  ({ type: 'uniqueFired', unique, tick, ...at }) as SimEvent
const NEW = UNIQUE_IDS.slice(UNIQUE_IDS.indexOf('unique.craterHead'))
const OLD = 'cue.perfectDodge'

test('새 이름쇠 스물넷이 모두 제 소리를 내고, 그 직업이 미리 만들어 둔 것이다', () => {
  expect(NEW).toHaveLength(24)
  for (const unique of NEW) {
    const jobs = UNIQUES[unique].job ? [UNIQUES[unique].job] : JOB_IDS
    for (const job of jobs) {
      const made = new Set(playVariants('head.broad', job).map(variantKey))
      const { plays } = createCueMap(createRng(1)).read([fired(unique, 10)], viewOf(job))
      expect(plays, unique).toHaveLength(1)
      expect(plays[0].variant.cue, unique).not.toBe(OLD)
      expect(made.has(variantKey(plays[0].variant)), unique).toBe(true)
    }
  }
})

test('떼를 한꺼번에 쳐도 한 틱에 한 번만 울리고, 잦은 것은 틈을 둔다', () => {
  const map = createCueMap(createRng(1))
  const many = Array.from({ length: 30 }, () => fired('unique.mirrorEdge', 10))
  expect(map.read(many, viewOf('job.edge')).plays).toHaveLength(1)
  let count = 0
  for (let tick = 11; tick < 71; tick++) {
    count += map.read([fired('unique.mirrorEdge', tick)], viewOf('job.edge')).plays.length
  }
  expect(count).toBeLessThanOrEqual(12)
})

test('단계를 열면 큰 울음이 멀리서도 제 크기로 들린다', () => {
  const event = { type: 'echoStarted', tier: 2, tick: 5, x: 400, z: 400 } as SimEvent
  const { plays } = createCueMap(createRng(1)).read([event], viewOf('job.edge'))
  const cry = plays.find(({ variant }) => variant.cue === 'cue.greatBellCry')
  expect(cry?.gain).toBeGreaterThan(0.85)
})

test('되울림 3단계부터 보통 싸움에도 급한 겹이 울린다', () => {
  const layersAt = (tier: number) => {
    const director = createMusicDirector()
    const foe = { alive: true, aware: true, elite: null, x: 2, z: 0 }
    let layers = null
    for (let tick = 0; tick < 120; tick++) {
      const view = {
        ...{ time: { tick }, player: { ...at, motion: 'idle' }, enemies: [foe], boss: null },
        ...{ run: { wedgesDriven: 3, echo: tier ? { tier } : null }, world: {} },
      } as unknown as SimView
      layers = director.read({
        scene: 'run',
        view,
        events: [],
        place: 'region.charWood',
      } as never).layers
    }
    return layers
  }
  expect(layersAt(0)?.peril).toBe(0)
  expect(layersAt(2)?.peril).toBe(0)
  expect(layersAt(3)?.peril).toBe(1)
  expect(layersAt(6)?.melody).toBeGreaterThan(layersAt(3)?.melody ?? 1)
})
