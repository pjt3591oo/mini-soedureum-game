// 첫 판의 한 줄 안내(01의 16절). 그 상황이 처음 생겼을 때 하나씩 띄우고, 그 동작을 하면 거둔다.
import { CHAR_MOTHER } from '../data/bosses.ts'
import { WEDGE_SOCKETS } from '../data/journey.ts'
import { VALLEY_LAYOUT } from '../data/world/valleyLayout.ts'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import type { EnemyId } from '../shared/ids.ts'
import type { SimEvent } from '../shared/types.ts'
import type { EnemyView, SimView, UseView } from '../sim/view.ts'

const SHOW_TICKS = 8 * TICKS_PER_SEC
/** 안내 하나가 사라지고 다음 것이 뜨기까지 */
const GAP_TICKS = 45
/** 하지 않아 사라진 안내는 한 번 더 뜬다 */
const MAX_SHOWS = 2
const NEAR = 10
/** 나방은 작아 화면의 가장자리에서는 보이지 않는다(m) */
const MOTH_NEAR = 7
/** 싸움이 시작된 뒤 재바람 안내를 띄우는 틱 */
const WIND_WARNING = CHAR_MOTHER.wind.first - 4 * TICKS_PER_SEC

/** 뷰의 한 순간만으로는 알 수 없는 것 */
interface Moment {
  /** 방금 강공격을 다 모으기 전에 놓았다 */
  releasedEarly: boolean
  /** 방금 뚜껑에 막혔다 */
  blocked: boolean
  /** 도편수와 싸운 틱. 아니면 0이다 */
  fightTicks: number
  /** 길잡이 빛이 화면에 떠 있다 */
  guided: boolean
}

interface HintDef {
  id: string
  /** 뒤에 있는 안내가 떠 있으면 밀어낸다. 때를 놓치면 뜻이 없는 것에만 쓴다 */
  urgent?: true
  /** 곁에 있는 동안 계속 떠 있다. 떠나면 거두고, 돌아오면 다시 뜬다. 지나가야 하는 것에만 쓴다 */
  stays?: true
  when(view: SimView, moment: Moment): boolean
  /** 이 사건이 나면 안 것으로 친다. 없으면 읽을거리라 한 번만 띄운다 */
  learned?(event: SimEvent): boolean
}

const near = ({ player, enemies }: SimView, test: (enemy: EnemyView) => boolean = () => true) =>
  enemies.some(
    (enemy) =>
      enemy.alive && Math.hypot(enemy.x - player.x, enemy.z - player.z) <= NEAR && test(enemy),
  )
/** 기본을 익힌 뒤. 전투 방은 둘째 판, 못골은 첫 종부터다 */
const later = ({ wave, run }: SimView) =>
  (wave !== null && wave.number > 0) || (run?.bells.length ?? 0) > 0

/** 달구는 문. 배치에서 하나뿐이다 */
const COLD_GATE = VALLEY_LAYOUT.gates.find(({ kind }) => kind === 'coldGate')?.at
const GATE_REACH = 7
const atGate = (view: SimView) =>
  COLD_GATE !== undefined &&
  view.run?.coldGateOpen === false &&
  Math.hypot(COLD_GATE.x - view.player.x, COLD_GATE.z - view.player.z) <= GATE_REACH &&
  !near(view)
/** 끼운 쐐기 앞에 섰다 */
const atWedge = ({ run, player }: SimView) => {
  const socket = run?.wedge === 'seated' ? WEDGE_SOCKETS[run.wedgesDriven] : undefined
  return !!socket && Math.hypot(socket.x - player.x, socket.z - player.z) <= GATE_REACH
}
/** 사격을 시작하는 거리다. 다른 적보다 멀리서 알려야 한다(m) */
const NEEDLER_NEAR = 13
const OIL_NEAR = 5
const seesFoe = ({ player, enemies }: SimView, id: EnemyId, reach = NEAR) =>
  enemies.some(
    (each) =>
      each.alive && each.id === id && Math.hypot(each.x - player.x, each.z - player.z) <= reach,
  )
const canUse = ({ run }: SimView, kind: UseView['kind']) => run?.use?.kind === kind

/** 읽을 새가 있다 */
const isCalm = (view: SimView) => view.run?.threatened === false && !view.boss && !near(view)

/** 앞에 있는 것이 먼저다. 이름은 저장의 `HINT_IDS`나 `LOOSE_HINTS`에도 있어야 한다 */
export const HINTS = [
  {
    id: 'hint.boil',
    urgent: true,
    when: ({ player }) => player.boil.state === 'running',
    learned: (event) => event.type === 'boilEnded',
  },
  {
    // 막힌 채로 약공격만 이어 치는 것이 처음 하는 사람에게 가장 위험하다
    id: 'hint.shield',
    urgent: true,
    when: (view, { blocked }) => blocked && near(view, (enemy) => enemy.shield),
    learned: (event) => event.type === 'shieldBroken',
  },
  {
    // 읽을거리다. 재바람은 1초 만에 끝나므로 첫 번이 불기 4초 전부터 띄운다
    id: 'hint.ashWind',
    urgent: true,
    when: ({ boss }, { fightTicks }) =>
      boss?.id === 'boss.charMother' && fightTicks >= WIND_WARNING,
  },
  {
    // 읽을거리다. 첫 바람이 불기 전에 읽게 바람을 모을 때부터 띄운다
    id: 'hint.shelter',
    urgent: true,
    when: ({ boss }) => boss?.bellows !== undefined && boss.bellows.stage !== 'still',
  },
  {
    id: 'hint.quench',
    urgent: true,
    when: ({ player }) => player.band !== 'black' && player.quenchTarget !== null,
    learned: (event) => event.type === 'quenched',
  },
  {
    id: 'hint.gateBreak',
    stays: true,
    when: (view) => atGate(view) && view.player.band !== 'black',
    learned: (event) => event.type === 'gateOpened',
  },
  {
    id: 'hint.gateHeat',
    stays: true,
    when: (view) => atGate(view) && view.player.band === 'black',
    learned: (event) => event.type === 'gateOpened',
  },
  {
    id: 'hint.sideBell',
    stays: true,
    when: (view) => canUse(view, 'bell'),
    learned: (event) => event.type === 'bellRung',
  },
  {
    id: 'hint.quenchVat',
    stays: true,
    when: (view) => canUse(view, 'vat'),
    learned: (event) => event.type === 'vatUsed',
  },
  {
    id: 'hint.wedge',
    stays: true,
    when: (view) => canUse(view, 'wedge'),
    learned: (event) => event.type === 'wedgeSeated',
  },
  {
    id: 'hint.strikeWedge',
    stays: true,
    when: (view) => atWedge(view) && view.player.band === 'white',
    learned: (event) => event.type === 'wedgeDriven',
  },
  {
    id: 'hint.driveWedge',
    stays: true,
    when: (view) => atWedge(view) && view.player.band !== 'white',
    learned: (event) => event.type === 'wedgeDriven',
  },
  {
    id: 'hint.flask',
    when: ({ player }) => player.health < player.healthMax * 0.65 && player.flask.charges > 0,
    learned: (event) => event.type === 'flaskUsed',
  },
  {
    id: 'hint.shellPlate',
    when: ({ boss, player }) => (boss?.plates ?? 0) > 0 && player.band !== 'black',
    learned: (event) => event.type === 'quenched' && event.platesBroken > 0,
  },
  {
    id: 'hint.anvil',
    when: ({ boss, player }) => boss?.bellows?.stage === 'still' && player.band === 'black',
    learned: (event) => event.type === 'anvilStruck',
  },
  {
    id: 'hint.oil',
    when: ({ fields, player }) =>
      fields.some(
        (each) =>
          each.alive &&
          each.kind === 'oilPatch' &&
          Math.hypot(each.x - player.x, each.z - player.z) <= OIL_NEAR,
      ),
  },
  {
    id: 'hint.needler',
    when: (view) => seesFoe(view, 'enemy.needler', NEEDLER_NEAR),
  },
  {
    id: 'hint.lump',
    when: (view) => seesFoe(view, 'enemy.lump'),
    learned: (event) => event.type === 'quenched' && event.platesBroken > 0,
  },
  {
    id: 'hint.coolDrain',
    // 찬바람은 hint.shelter가 알린다
    when: ({ player }) => player.drain === 'windZone' || player.drain === 'elite',
  },
  {
    // 바꿔 들면 app이 알린다
    id: 'hint.equipSkill',
    when: (view) =>
      (view.run?.skills.length ?? 0) > view.player.skills.length &&
      view.run?.threatened === false &&
      !view.boss &&
      !near(view),
    learned: () => false,
  },
  {
    id: 'hint.moths',
    when: ({ moths, player }) =>
      moths.some(
        (each) => each.alive && Math.hypot(each.x - player.x, each.z - player.z) <= MOTH_NEAR,
      ),
    learned: (event) => event.type === 'mothKilled',
  },
  {
    id: 'hint.temper',
    when: ({ player }) => player.tempers.length > 0,
  },
  {
    id: 'hint.roll',
    when: ({ hazards }) => hazards.some((each) => each.alive && each.ground),
    learned: (event) => event.type === 'rolled',
  },
  {
    id: 'hint.lightAttack',
    when: (view) => near(view),
    // 막힌 것도 친 것이다. 통하지 않는 행동을 더 권하지 않는다
    learned: (event) =>
      (event.type === 'hitLanded' && event.source === 'light') || event.type === 'hitBlocked',
  },
  {
    id: 'hint.move',
    when: ({ wave }) => wave === null || wave.number === 0,
    learned: (event) => event.type === 'waveCleared',
  },
  {
    id: 'hint.execute',
    when: (view) => near(view, (enemy) => enemy.executable),
    learned: (event) => event.type === 'quenched' && event.executed,
  },
  {
    // 가방을 열면 app이 알린다
    id: 'hint.inventory',
    when: (view) =>
      (view.run?.itemsTaken ?? 0) > 0 && view.run?.threatened === false && !near(view),
    learned: () => false,
  },
  {
    // 지도를 열면 app이 알린다. 쐐기문 종을 울려야 오갈 수 있다
    id: 'hint.map',
    when: (view) => view.run?.bells.includes('poi.gateBell') === true && isCalm(view),
    learned: () => false,
  },
  {
    id: 'hint.engraving',
    when: (view) => view.run?.growth?.nextEngraving != null && isCalm(view),
    learned: () => false,
  },
  {
    id: 'hint.guideLight',
    when: (view, { guided }) => guided && isCalm(view),
  },
  {
    id: 'hint.rattle',
    when: ({ run }) => (run?.rattles.length ?? 0) > 0,
  },
  {
    id: 'hint.heavyAttack',
    when: (view) => later(view) && near(view),
    learned: (event) => event.type === 'swingStarted' && event.kind === 'heavy',
  },
  {
    id: 'hint.charge',
    when: (_, { releasedEarly }) => releasedEarly,
    learned: (event) => event.type === 'swingStarted' && event.kind === 'heavy',
  },
  {
    id: 'hint.skill',
    when: (view) => later(view) && near(view) && Boolean(view.player.skills[0]?.id),
    learned: (event) => event.type === 'skillUsed',
  },
  {
    id: 'hint.medium',
    when: (view) =>
      later(view) &&
      near(view, (enemy) => enemy.medium === 'water') &&
      near(view, (enemy) => enemy.medium === 'ash'),
  },
] as const satisfies readonly HintDef[]
export type HintId = (typeof HINTS)[number]['id']
/** 저장의 표에 아직 없는 안내. app이 저장 곁에 적는다. 표에 더하면 여기서 지운다 */
export const LOOSE_HINTS: readonly HintId[] = [
  ...(['hint.shelter', 'hint.anvil', 'hint.oil', 'hint.needler', 'hint.lump'] as const),
  'hint.equipSkill',
]

export interface Hints {
  /** 프레임마다 한 번. 지금 띄울 안내를 돌려준다 */
  update(view: SimView, events: readonly SimEvent[], guided?: boolean): HintId | null
  /** 다시 띄우지 않을 것 */
  known(): readonly HintId[]
  learn(id: HintId): void
}

/** 걸어 본 것으로 치는 거리(m) */
const WALKED = 3
/** 일찍 놓은 뒤 이만큼은 다른 안내가 비키기를 기다린다 */
const RELEASE_TICKS = 120
/** 막힌 뒤 이만큼은 막혔다고 본다 */
const BLOCK_TICKS = 120

export function createHints(seen: readonly string[] = []): Hints {
  const defs: readonly (HintDef & { id: HintId })[] = HINTS
  const shows = new Map<HintId, number>()
  const known = new Set<HintId>(defs.map(({ id }) => id).filter((id) => seen.includes(id)))
  let start: { x: number; z: number } | null = null
  let current: { def: (typeof defs)[number]; since: number } | null = null
  let freeAt = 0
  let charging = false
  let releasedAt = Number.NEGATIVE_INFINITY
  let blockedAt = Number.NEGATIVE_INFINITY
  let fightFrom: number | null = null
  /** 하지 않아 막 사라진 급한 안내는 이때까지 쉰다. 같은 말로 다른 안내의 자리를 막지 않는다 */
  let resting: { id: HintId; until: number } | null = null

  return {
    known: () => [...known],
    learn: (id) => known.add(id),
    update(view, events, guided = false) {
      const { player, time } = view
      start ??= { x: player.x, z: player.z }
      if (Math.hypot(player.x - start.x, player.z - start.z) >= WALKED) known.add('hint.move')
      // 문양은 멈춘 화면에서 새긴다. 처음부터 새길 것이 없는 회차에서는 아직 모르는 것이다
      if (view.run?.growth?.engravings.some(Boolean)) known.add('hint.engraving')
      for (const { id, learned } of defs) if (learned && events.some(learned)) known.add(id)

      // 구르기나 피격으로 끊긴 것은 놓은 것이 아니다
      const { motion, charge01 } = player
      if (charging && (motion === 'idle' || motion === 'run')) releasedAt = time.tick
      charging = motion === 'charge' && charge01 < 1
      if (events.some(({ type }) => type === 'hitBlocked')) blockedAt = time.tick
      fightFrom = view.boss ? (fightFrom ?? time.tick) : null
      const moment = {
        fightTicks: fightFrom === null ? 0 : time.tick - fightFrom,
        releasedEarly: time.tick - releasedAt < RELEASE_TICKS,
        blocked: time.tick - blockedAt < BLOCK_TICKS,
        guided,
      }

      if (current) {
        const { def, since } = current
        const expired = def.stays ? !def.when(view, moment) : time.tick - since >= SHOW_TICKS
        if (expired && !def.learned) known.add(def.id)
        if (expired && def.urgent) resting = { id: def.id, until: time.tick + SHOW_TICKS }
        if (expired || known.has(def.id) || player.motion === 'dead') {
          current = null
          freeAt = time.tick + GAP_TICKS
        }
      }
      if (player.motion === 'dead') return null

      const shownAt = current ? defs.indexOf(current.def) : defs.length
      const waiting = !current && time.tick >= freeAt
      const next = defs.find(
        (def, i) =>
          (waiting || (def.urgent && i < shownAt)) &&
          !known.has(def.id) &&
          !(resting?.id === def.id && time.tick < resting.until) &&
          (def.stays || (shows.get(def.id) ?? 0) < MAX_SHOWS) &&
          def.when(view, moment),
      )
      if (next) {
        // 밀려난 안내는 다 읽지 못했으므로 띄운 것으로 세지 않는다
        if (current) shows.set(current.def.id, (shows.get(current.def.id) ?? 1) - 1)
        current = { def: next, since: time.tick }
        shows.set(next.id, (shows.get(next.id) ?? 0) + 1)
      }
      return current?.def.id ?? null
    },
  }
}
