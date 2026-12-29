// 뷰를 보고 무엇을 울릴지 정한다(02의 15절, 06의 15.1절). 소리를 모르는 순수한 셈이라 Node에서 검사한다.
// 시간은 `view.time.tick`으로만 센다. 멈춘 화면에서는 전투도 고요도 흐르지 않는다.
import { perStage } from '../../data/world/stages/index.ts'
import type { BossId } from '../../shared/ids.ts'
import type { SimView } from '../../sim/view.ts'
import type { CreateMusicDirector, LayerLevels, MusicInput, MusicPlan, TuneId } from './types.ts'

const seconds = (value: number) => Math.round(value * 60)
/** 전투의 겹이 켜지고 꺼지기까지 이어져야 하는 틱 */
const FIGHT = { on: seconds(0.25), off: seconds(5) }
/** 새 자리의 곡으로 바꾸기까지 머물러야 하는 틱 */
const SETTLE = seconds(2)
/** 도편수가 쓰러지고 쐐기가 박힌 뒤의 고요 */
const HUSH = {
  bossSlain: { ticks: seconds(6), fade: 2.5 },
  wedgeDriven: { ticks: seconds(5), fade: 0.8 },
  /** 되울림이 열렸다. 먼동종의 울음에 자리를 준다 */
  echoStarted: { ticks: seconds(5), fade: 0.8 },
}
/** 되울림의 이 단계부터 싸움마다 급한 겹이 함께 울리고, 이 단계부터는 싸움에서도 가락을 덜 줄인다 */
const ECHO_MUSIC = { peril: 3, melody: 6 }
/** 종의 혀 2막의 곡이 마디를 기다리는 틱. 1막 곡의 한 마디(100 bpm의 네 박)다 */
const TURN = seconds(2.4)
/** 적이 이 안에서 알아채면 싸움이다(m) */
const NEAR = 18
/** 끼운 쐐기의 곡이 들리는 문까지의 거리(m) */
const GATE_REACH = 16
/** 타격음에 자리를 주느라 전투에서 줄인 가락 */
const FIGHT_MELODY = 0.5

const PLACE_TUNES: Readonly<Record<NonNullable<MusicInput['place']>, TuneId>> = {
  'region.pondVillage': 'pond',
  'region.charWood': 'wood',
  'region.slagFlat': 'slag',
  'region.coldRidge': 'ridge',
  'region.greatFoundry': 'yard',
  pit: 'pit',
  'region.sunkenStreet': 'street',
}
const BOSS_TUNES: Readonly<Partial<Record<BossId, TuneId>>> = {
  'boss.charMother': 'charMother',
  'boss.cauldronKeeper': 'cauldronKeeper',
  'boss.greatBellows': 'greatBellows',
  'boss.oldRinger': 'oldRinger',
}

const NONE: LayerLevels = {
  ...{ base: 0, melody: 0, pulse: 0, battle: 0, peril: 0 },
  ...{ wedgeOne: 0, wedgeTwo: 0, wedgeThree: 0 },
}
const FULL: LayerLevels = { ...NONE, base: 1, melody: 1, pulse: 1, battle: 1, peril: 1 }
const HEATS = ['cold', 'warm', 'hot', 'bright'] as const

/** `on`틱 이어지면 켜지고 `off`틱 없으면 꺼진다 */
function createHold({ on, off }: { on: number; off: number }) {
  let isOn = false
  /** 지금 상태와 다른 일이 시작된 틱 */
  let since: number | null = null
  return (wanted: boolean, tick: number): boolean => {
    if (wanted === isOn) since = null
    else {
      since ??= tick
      if (tick - since >= (isOn ? off : on)) {
        isOn = wanted
        since = null
      }
    }
    return isOn
  }
}

const near = (view: SimView, x: number, z: number, reach: number) =>
  Math.hypot(view.player.x - x, view.player.z - z) <= reach

/** 쐐기를 박는 문. 쐐기가 없는 스테이지에는 없다 */
const wedgeGate = perStage(
  ({ layout }) => layout.gates.find(({ kind }) => kind === 'wedgeGate')?.at,
)

export const createMusicDirector: CreateMusicDirector = () => {
  let tick = 0
  let place: MusicInput['place'] = null
  let next: { place: MusicInput['place']; since: number } | null = null
  let hush: { until: number; fade: number } | null = null
  let isFight = createHold(FIGHT)
  let isPeril = createHold(FIGHT)
  /** 마지막에 울린 곡. 엔딩의 첫 단계가 잇는다 */
  let last: TuneId | null = null
  /** 종의 혀가 2막으로 넘어간 틱 */
  let turned: number | null = null

  const forget = () => {
    ;[place, next, hush, last, turned] = [null, null, null, null, null]
    isFight = createHold(FIGHT)
    isPeril = createHold(FIGHT)
  }

  const settlePlace = (now: MusicInput['place']) => {
    if (now === null || now === place) next = null
    else if (place === null) place = now
    else if (next?.place !== now) next = { place: now, since: tick }
    else if (tick - next.since >= SETTLE) [place, next] = [now, null]
  }

  const readFight = (view: SimView) => {
    const { enemies, run, wave } = view
    const altar = run?.altar
    const close = enemies.filter(
      ({ alive, aware, x, z }) => alive && aware && near(view, x, z, NEAR),
    )
    const fights = [altar?.phase, wave?.phase].includes('fight')
    const lastWave = altar?.phase === 'fight' && altar.stage === altar.stages - 1
    return {
      fight: isFight(close.length > 0 || fights || run?.threatened === true, tick),
      peril: isPeril(lastWave || close.some(({ elite }) => elite !== null), tick),
    }
  }

  const bossPlan = ({ boss }: SimView): MusicPlan | null => {
    if (!boss) return null
    const { id, phase, health01, groggy01, bellows } = boss
    // 종의 혀는 2막에서 생명 대신 종의 열기를 쓴다
    const tune = BOSS_TUNES[id] ?? (phase === 0 ? 'tongueOne' : 'tongueTwo')
    if (id !== 'boss.bellTongue' && health01 <= 0) return null
    const layers =
      bellows?.stage === 'still'
        ? { ...NONE, pulse: 1 }
        : {
            ...{ ...FULL, melody: phase === 0 ? 0.8 : 1, peril: phase === 0 ? 0 : 1 },
            ...(groggy01 > 0 ? { melody: 0, battle: 0.6 } : {}),
          }
    if (tune !== 'tongueTwo') turned = null
    else if (last === 'tongueOne') turned = tick
    // 마디를 기다리는 동안 내내 같은 계획이어야 한다. 겹만 바뀌어도 그 자리에서 갈아타지 않는다
    return turned !== null && tick - turned <= TURN
      ? { tune, layers, at: 'bar', fade: 1.2 }
      : { tune, layers, at: 'now', fade: 0.6 }
  }

  const wedgePlan = (view: SimView): MusicPlan | null => {
    const gate = wedgeGate()
    if (view.run?.wedge !== 'seated' || !gate || !near(view, gate.x, gate.z, GATE_REACH))
      return null
    const wedges = view.world.facilities?.wedges ?? []
    const heat = Math.max(0, ...wedges.map((each) => (HEATS as readonly string[]).indexOf(each)))
    const level = (from: number) => (heat >= from ? 1 : 0)
    const layers = { ...NONE, base: 1, pulse: level(1), melody: level(2), peril: level(3) }
    return { tune: 'wedge', layers, at: 'bar', fade: 1.5 }
  }

  const placePlan = ({ run }: SimView, fight: boolean, peril: boolean): MusicPlan => {
    const driven = run?.wedgesDriven ?? 0
    const tier = run?.echo?.tier ?? 0
    const isGrand = tier >= ECHO_MUSIC.peril
    const melody = tier >= ECHO_MUSIC.melody ? 0.85 : FIGHT_MELODY
    const layers = {
      ...{ base: 1, melody: fight ? melody : 1, pulse: 1 },
      ...{ battle: fight ? 1 : 0, peril: fight && (peril || isGrand) ? 1 : 0 },
      ...{
        wedgeOne: driven >= 1 ? 1 : 0,
        wedgeTwo: driven >= 2 ? 1 : 0,
        wedgeThree: driven >= 3 ? 1 : 0,
      },
    }
    return { tune: place && PLACE_TUNES[place], layers, at: 'bar', fade: 3 }
  }

  const choose = ({ scene, view, events, place: now }: MusicInput): MusicPlan => {
    if (scene === 'title' || !view) return { tune: 'title', layers: FULL, at: 'now', fade: 1.5 }
    // 새 회차나 불러오기
    if (view.time.tick < tick) forget()
    tick = view.time.tick
    settlePlace(view.run ? now : 'region.greatFoundry')
    const { fight, peril } = readFight(view)
    for (const { type } of events) {
      if (type !== 'bossSlain' && type !== 'wedgeDriven' && type !== 'echoStarted') continue
      hush = { until: tick + HUSH[type].ticks, fade: HUSH[type].fade }
    }
    const ending = view.ending?.step
    if (ending === 'done') return { tune: 'ending', layers: FULL, at: 'now', fade: 0.5 }
    if (ending === 'quench')
      return { tune: last, layers: { ...NONE, base: 0.4 }, at: 'now', fade: 2 }
    if (ending) return { tune: null, layers: NONE, at: 'now', fade: 2 }
    const boss = bossPlan(view)
    if (boss) hush = null
    if (hush && tick < hush.until) return { tune: null, layers: NONE, at: 'now', fade: hush.fade }
    const plan = boss ?? wedgePlan(view) ?? placePlan(view, fight, peril)
    if (view.player.motion !== 'dead') return plan
    return { ...plan, layers: { ...NONE, base: 0.6 }, at: 'now', fade: 1.5 }
  }

  return {
    read(input) {
      const plan = choose(input)
      if (plan.tune) last = plan.tune
      return plan
    },
  }
}
