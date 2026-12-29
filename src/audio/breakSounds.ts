// 몸이 부서지고 날아가 떨어지는 소리와, 여럿을 한 번에 때린 무게(02의 15.2절). 새 버퍼 없이 있는 큐를 낮추거나 높여 빌린다.
// 떼가 한꺼번에 죽어도 재료마다 하나로 모은다. 수가 많을수록 크고 낮다.
import type { CueVariant, WeightKind } from '../data/soundCues.ts'
import type { BossId, EnemyId } from '../shared/ids.ts'
import type { SimEvent } from '../shared/types.ts'
import type { DelveSound } from './delveSounds.ts'

export type Stuff = 'iron' | 'char' | 'mud' | 'ice' | 'cloth' | 'wood'
/** 화면의 파편(render/actors/deaths.ts)과 같은 재료다 */
export const FOE_STUFF: Record<EnemyId | BossId, Stuff> = {
  ...{ 'enemy.shambler': 'iron', 'enemy.lidbearer': 'iron', 'enemy.lunger': 'iron' },
  ...{ 'enemy.needler': 'iron', 'enemy.sootMoths': 'char', 'enemy.lump': 'iron' },
  ...{ 'enemy.sparker': 'char', 'enemy.kindler': 'char', 'enemy.ashUrn': 'iron' },
  ...{ 'enemy.ironCart': 'iron', 'enemy.scrapThief': 'cloth', 'enemy.wheelet': 'iron' },
  ...{ 'enemy.mudHopper': 'mud', 'enemy.gaffer': 'mud', 'enemy.charHound': 'char' },
  ...{ 'enemy.logThrower': 'wood', 'enemy.slagCrab': 'iron', 'enemy.spewer': 'mud' },
  ...{ 'enemy.frostBell': 'ice', 'enemy.galeKite': 'cloth', 'enemy.castGuard': 'iron' },
  ...{ 'enemy.sledger': 'iron', 'boss.charMother': 'iron', 'boss.cauldronKeeper': 'iron' },
  ...{ 'boss.greatBellows': 'iron', 'boss.bellTongue': 'iron', 'boss.anvilBack': 'iron' },
  ...{ 'boss.millWheel': 'iron', 'boss.oldRinger': 'iron', 'enemy.crucibleRat': 'char' },
  ...{ 'enemy.lampBearer': 'cloth', 'enemy.wallHand': 'iron', 'enemy.sootSweep': 'char' },
  ...{ 'enemy.mireLurker': 'mud', 'enemy.stumpling': 'wood', 'enemy.oilLeech': 'mud' },
  ...{ 'enemy.icicleBack': 'ice', 'enemy.craneHook': 'iron', 'enemy.netCaster': 'mud' },
  ...{ 'enemy.branchHorn': 'wood', 'enemy.slagRoller': 'iron', 'enemy.rimeStilt': 'ice' },
  ...{ 'enemy.moldMaw': 'iron', 'enemy.sootSheet': 'cloth' },
}

const weight = (kind: WeightKind, rate: number, gain: number, delay = 0): DelveSound => ({
  ...{ variant: { cue: 'cue.heavyLanding', kind }, rate, gain, delay },
})
const other = (variant: CueVariant, rate: number, gain: number, delay = 0): DelveSound => ({
  ...{ variant, rate, gain, delay },
})
type Died = Extract<SimEvent, { type: 'enemyDied' }>
const fall = (medium: Died['medium'], rate: number, gain: number, delay = 0) =>
  other({ cue: 'cue.sloughFall', medium }, rate, gain, delay)

/** 앞의 것이 낮은 몸통, 뒤의 것이 재료의 결이다. 쇠는 매질을 그대로 듣는다 */
const BREAKS: Record<Exclude<Stuff, 'iron'>, readonly DelveSound[]> = {
  // 마른 숯이 바스러져 내린다
  char: [weight('urn', 0.82, 0.5), fall('ash', 0.72, 0.8, 0.03)],
  // 젖은 덩이가 철퍽 퍼진다
  mud: [weight('ram', 0.62, 0.7), fall('oil', 0.6, 0.85, 0.02)],
  // 두꺼운 얼음이 쩍 갈라지고 조각이 구른다
  ice: [other({ cue: 'cue.shieldBlock', broken: true }, 1.4, 0.6), fall('water', 1.45, 0.75, 0.04)],
  // 천이 찢겨 바람을 문다
  cloth: [
    other({ cue: 'cue.airBurst', heated: false }, 0.85, 0.5),
    other({ cue: 'cue.swoosh', kind: 'roll' }, 0.6, 1, 0.05),
  ],
  // 장작이 쏟아져 구른다
  wood: [weight('ram', 1.3, 0.6), weight('bounce', 1.45, 0.5, 0.11)],
}

/** 함께 부서진 수가 키우는 크기와 낮추는 높이. 여덟에서 그친다 */
const GROWN = { most: 8, gain: 0.07, rate: 0.022 }
/** 한 틱에 울리는 재료의 수 */
const MOST_STUFFS = 2
/**
 * 한 번에 맞은 수에 얹히는 낮은 층. 넷부터 울리고 열여섯에서 끝난다.
 * `gap`틱 안에는 다시 울리지 않아 여러 번 치는 스킬이 웅웅거리지 않는다
 */
const CROWD = { from: 4, full: 16, gap: 24 }

export interface BreakCall extends DelveSound {
  event: SimEvent
}

/** 한 프레임의 사건을 모아 읽는다. 틱마다 따로 센다 */
export function createBreakReader(): (events: readonly SimEvent[]) => BreakCall[] {
  let boomed = Number.NEGATIVE_INFINITY
  return (events) => {
    const calls: BreakCall[] = []
    const ticks = new Map<number, SimEvent[]>()
    for (const event of events) {
      const { type } = event
      if (!['enemyDied', 'bodyFlung', 'bodyLanded', 'hitLanded'].includes(type)) continue
      const same = ticks.get(event.tick)
      if (same) same.push(event)
      else ticks.set(event.tick, [event])
    }
    const say = (event: SimEvent, sounds: readonly DelveSound[], gain = 1, rate = 1) => {
      for (const each of sounds) {
        calls.push({
          ...{ ...each, event },
          ...{ gain: gain * (each.gain ?? 1), rate: rate * (each.rate ?? 1) },
        })
      }
    }
    for (const [tick, group] of ticks) {
      const broken = new Map<Stuff, { event: SimEvent; count: number; medium?: Died['medium'] }>()
      let blows = 0
      let struck: SimEvent | null = null
      let flew: SimEvent | null = null
      let bumped: SimEvent | null = null
      let landed: Extract<SimEvent, { type: 'bodyLanded' }> | null = null
      for (const event of group) {
        if (event.type === 'hitLanded') {
          if (event.byBody) bumped ??= event
          else if (event.source !== 'field' && event.source !== 'burning') {
            blows += 1
            struck ??= event
          }
        } else if (event.type === 'bodyFlung') flew ??= event
        else if (event.type === 'enemyDied' || event.type === 'bodyLanded') {
          if (event.type === 'bodyLanded' && (!landed || event.wall)) landed = event
          // 날아간 몸은 떨어진 자리에서 부서진다
          if (event.type === 'enemyDied' && event.flung) continue
          const stuff = FOE_STUFF[event.id] ?? 'iron'
          const last = broken.get(stuff)
          if (last) last.count += 1
          else {
            const medium = event.type === 'enemyDied' ? event.medium : undefined
            broken.set(stuff, { event, count: 1, medium })
          }
        }
      }
      const most = [...broken].sort(([, a], [, b]) => b.count - a.count).slice(0, MOST_STUFFS)
      for (const [stuff, { event, count, medium = 'ash' }] of most) {
        const more = Math.min(count, GROWN.most) - 1
        const sounds = stuff === 'iron' ? [fall(medium, 1, 1)] : BREAKS[stuff]
        say(event, sounds, 1 + GROWN.gain * more, 1 - GROWN.rate * more)
      }
      if (flew) say(flew, [other({ cue: 'cue.swoosh', kind: 'heavy' }, 0.66, 1.1)])
      if (bumped) say(bumped, [weight('ram', 1.12, 0.45)])
      if (landed) say(landed, landed.wall ? [weight('crash', 1.1, 0.7)] : [weight('ram', 0.8, 0.6)])
      const since = tick - boomed
      if (struck && blows >= CROWD.from && !(since > 0 && since < CROWD.gap)) {
        boomed = tick
        const w = Math.min(Math.log2(blows) / Math.log2(CROWD.full), 1)
        // 타격음이 먼저 서고 그 밑에서 땅이 눌린다
        say(struck, [weight(w < 0.75 ? 'ram' : 'anvil', 0.86 - 0.24 * w, 0.25 + 0.65 * w, 0.02)])
      }
    }
    return calls
  }
}
