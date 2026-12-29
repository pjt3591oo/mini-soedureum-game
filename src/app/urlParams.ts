// URL 매개변수(06의 17.2절). 모르는 이름이나 값은 기본값으로 넘기지 않고 오류로 알린다.
// 개발 빌드와 검증용 빌드에서만 읽는다.
import type { CameraDistance, Quality } from '../render/types.ts'
import type { HeadId, RattleId } from '../shared/ids.ts'

export type ScenarioId = 'look' | 'load' | 'arena' | 'flash' | 'horde' | 'world' | 'pond' | 'ending'

export interface CommonParams {
  /** 회차 시드 */
  seed: number | null
  paused: boolean
  quality: Quality
  /** false면 DOM HUD를 숨긴다 */
  ui: boolean
}

/** 고정 장면 */
export interface SceneParams extends CommonParams {
  scenario: 'look' | 'load'
  /** 0.1 단위 정수 0~1,000 */
  heat: number
  soot: 0 | 1 | 2 | 3
  restored: boolean
  foes: number
  cam: CameraDistance
  moment: 'quench' | null
  layout: 'ring' | 'behindWall' | null
  readable: boolean
  /** 그을음 둑 하나를 화면 위쪽 8 m에 둔다. 룩 장면만 쓴다 */
  bank: boolean
}

/** 전투 방 */
export interface ArenaParams extends CommonParams {
  scenario: 'arena'
  /** 이 수의 무리만 되풀이한다. 없으면 소·중·대를 차례로 낸다 */
  foes: number | null
  head: HeadId
  rattle: RattleId | null
}

/** 대본대로 싸우는 전투 방(battle.ts). flash는 섬광 검사, horde는 실제 sim의 적 40체 부하다 */
export interface BattleParams extends CommonParams {
  scenario: 'flash' | 'horde'
}

/** 시험용 월드(testWorld.ts)를 걸어 다닌다 */
export interface WorldParams extends CommonParams {
  scenario: 'world'
  /** 모든 구역의 가로등을 켠 채 시작한다. 아니면 곁종에 다가갈 때 켜진다 */
  restored: boolean
  /** 문서의 월드 크기(1,024 m)로 늘린 것. 스트리밍을 오래 재는 데 쓴다 */
  wide: boolean
}

/** 살피는 자리. 앞의 둘은 숲, 다음은 찌끼벌, 식은 능선, 마지막은 대주조당 안뜰이다. 좌표는 scenarios.ts의 `VALLEY_SPOTS`다 */
export const VALLEY_PLACES = [
  ...(['way', 'stoke', 'kiln', 'vat', 'altar', 'logs', 'ash', 'mouth', 'yard'] as const),
  ...(['bank', 'wedge'] as const),
  ...(['slag', 'stack', 'ladle', 'cinder', 'pipe', 'mire', 'mireBell', 'keeper'] as const),
  ...(['ridge', 'step', 'stairs', 'buttress', 'lee', 'wind', 'rib', 'bellows'] as const),
  ...(['yardGate', 'frames', 'arcade', 'bellBack', 'vault', 'bellVat', 'bell'] as const),
] as const
export type ValleyPlace = (typeof VALLEY_PLACES)[number]

/** 본 게임의 무대(pondStage.ts)를 고른 스테이지의 시작 지점에서 연다 */
export interface PondParams extends CommonParams {
  scenario: 'pond'
  /** 스테이지의 번호. `at`이 있으면 그 자리의 스테이지가 먼저다 */
  stage: 1 | 2 | 3 | 4 | 5 | 6
  /** 모든 구역의 등을 켠 채 시작한다 */
  restored: boolean
  /** 식은 쇠문에 번진 열. `open`이면 열어 둔다 */
  gate: 'cold' | 'warm' | 'hot' | 'bright' | 'open'
  /** 상자와 시렁과 담금통을 쓴 뒤의 모습으로 보인다 */
  used: boolean
  /** 적을 모두 지우고 이 자리에 선다. 시작 지점이면 null이다 */
  at: ValleyPlace | null
  /** 그을음 단. 회차의 것 그대로면 null이다 */
  soot: 0 | 1 | 2 | 3 | null
  /** 쐐기문에 박힌 모습으로 보일 쐐기의 수. sim의 것 그대로면 null이다 */
  wedges: 0 | 1 | 2 | 3 | null
}

/** 본 게임의 무대에서 종의 혀 2막의 끝을 연다. 첫 틱에 엔딩이 시작된다 */
export interface EndingParams extends CommonParams {
  scenario: 'ending'
}

export type UrlParams =
  | SceneParams
  | ArenaParams
  | BattleParams
  | WorldParams
  | PondParams
  | EndingParams
  | (CommonParams & { scenario: null })

/** 깨어난 적의 상한(01의 4.1절 13번)과 같다 */
export const MAX_FOES = 40
/** 1.5 m 원 위에서 몸이 겹치지 않는 수 */
const MAX_RING_FOES = 8

const COMMON = ['scenario', 'seed', 'paused', 'quality', 'ui']
const SCENE = ['heat', 'soot', 'restored', 'foes', 'cam', 'readable']
const ALLOWED: Record<ScenarioId | 'none', readonly string[]> = {
  none: COMMON,
  look: [...COMMON, ...SCENE, 'moment', 'layout', 'bank'],
  load: [...COMMON, ...SCENE],
  arena: [...COMMON, 'foes', 'head', 'rattle'],
  flash: COMMON,
  horde: COMMON,
  world: [...COMMON, 'restored', 'wide'],
  pond: [...COMMON, 'restored', 'gate', 'used', 'at', 'soot', 'wedges'],
  ending: COMMON,
}
const SCENARIOS: readonly ScenarioId[] = [
  ...(['look', 'load', 'arena', 'flash', 'horde', 'world', 'pond', 'ending'] as const),
]
const KNOWN = new Set(Object.values(ALLOWED).flat())

/** 문서에 있지만 아직 만들지 않은 것과 생기는 때 */
const LATER_SCENARIOS: Record<string, string> = {
  pondVillage: 'M2',
  ritual: 'M3a',
  boss: 'M3a',
}
const LATER_PARAMS: Record<string, string> = {}

export class UrlParamError extends Error {
  readonly problems: readonly string[]

  constructor(problems: readonly string[]) {
    super(`주소의 매개변수가 잘못됐다: ${problems.join(' / ')}`)
    this.problems = problems
  }
}

/** `location.search`를 해석한다. 잘못이 있으면 모두 모아 `UrlParamError`를 던진다 */
export function parseUrlParams(search: string): UrlParams {
  const query = new URLSearchParams(search)
  const problems: string[] = []

  const oneOf = <const T extends string, D>(
    name: string,
    allowed: readonly T[],
    fallback: D,
  ): T | D => {
    const value = query.get(name)
    if (value === null) return fallback
    const found = allowed.find((each) => each === value)
    if (found !== undefined) return found
    problems.push(`${name}: 모르는 값 "${value}" (쓸 수 있는 값: ${allowed.join(', ')})`)
    return fallback
  }
  const integer = <D>(name: string, min: number, max: number, fallback: D): number | D => {
    const value = query.get(name)
    if (value === null) return fallback
    const parsed = Number(value)
    if (/^-?\d+$/.test(value) && parsed >= min && parsed <= max) return parsed
    problems.push(`${name}: 모르는 값 "${value}" (${min}~${max}의 정수)`)
    return fallback
  }

  const scenario = readScenario(query, problems)
  // 장면을 모르면 나머지 매개변수가 맞는지도 알 수 없다
  if (problems.length > 0) throw new UrlParamError(problems)
  const allowed = ALLOWED[scenario ?? 'none']
  for (const name of new Set(query.keys())) {
    if (query.getAll(name).length > 1) problems.push(`${name}: 두 번 넘게 적었다`)
    if (allowed.includes(name)) continue
    const later = Object.hasOwn(LATER_PARAMS, name) ? LATER_PARAMS[name] : undefined
    if (later) problems.push(`${name}: 아직 없다(${later}에 생긴다)`)
    else if (KNOWN.has(name)) {
      problems.push(`${name}: ${scenario ? `${scenario} 장면` : '제목 화면'}에서는 쓰지 않는다`)
    } else problems.push(`${name}: 모르는 매개변수`)
  }

  const common: CommonParams = {
    seed: integer('seed', Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, null),
    paused: oneOf('paused', ['1'], null) === '1',
    // 부하 장면의 기준은 높음이다(05의 19.2절)
    quality: oneOf(
      'quality',
      ['low', 'medium', 'high'],
      scenario === 'load' || scenario === 'horde' ? 'high' : 'medium',
    ),
    ui: oneOf('ui', ['0'], null) === null,
  }
  const params =
    scenario === null
      ? { ...common, scenario }
      : scenario === 'arena'
        ? readArena()
        : scenario === 'flash' || scenario === 'horde' || scenario === 'ending'
          ? { ...common, scenario }
          : scenario === 'world'
            ? readWorld()
            : scenario === 'pond'
              ? readPond()
              : readScene(scenario)
  if (problems.length > 0) throw new UrlParamError(problems)
  return params

  function readArena(): ArenaParams {
    const rattle = oneOf('rattle', ['none', 'downbeat', 'twiceQuench', 'spreadingTemper'], 'none')
    return {
      ...common,
      scenario: 'arena',
      foes: integer('foes', 0, MAX_FOES, null),
      head: `head.${oneOf('head', ['broad', 'pick', 'twin'], 'pick')}`,
      rattle: rattle === 'none' ? null : `rattle.${rattle}`,
    }
  }

  function readWorld(): WorldParams {
    return {
      ...common,
      scenario: 'world',
      restored: oneOf('restored', ['0', '1'], '0') === '1',
      wide: oneOf('wide', ['1'], null) === '1',
    }
  }

  function readPond(): PondParams {
    return {
      ...common,
      scenario: 'pond',
      stage: integer('stage', 1, 6, 1) as PondParams['stage'],
      restored: oneOf('restored', ['0', '1'], '0') === '1',
      gate: oneOf('gate', ['cold', 'warm', 'hot', 'bright', 'open'], 'cold'),
      used: oneOf('used', ['1'], null) === '1',
      at: oneOf('at', VALLEY_PLACES, null),
      soot: integer('soot', 0, 3, null) as PondParams['soot'],
      wedges: integer('wedges', 0, 3, null) as PondParams['wedges'],
    }
  }

  function readScene(id: SceneParams['scenario']): SceneParams {
    const load = id === 'load'
    const heat = integer('heat', 0, 100, load ? 100 : 0) * 10
    const foes = integer('foes', 0, MAX_FOES, load ? MAX_FOES : 7)
    const layout = oneOf('layout', ['ring', 'behindWall'], null)
    const moment = oneOf('moment', ['quench'], null)
    if (!load && layout === 'ring' && foes > MAX_RING_FOES) {
      problems.push(`foes: ring 배치에는 ${MAX_RING_FOES}체까지 선다("${foes}")`)
    }
    if (!load && moment === 'quench' && (heat < 250 || foes < 2)) {
      problems.push('moment: quench는 heat 25 이상, foes 2 이상이어야 한다')
    }
    return {
      ...common,
      scenario: id,
      heat,
      soot: integer('soot', 0, 3, 3) as SceneParams['soot'],
      restored: oneOf('restored', ['0', '1'], '0') === '1',
      foes,
      cam: Number(oneOf('cam', ['20', '24', '28', '32'], '28')) as CameraDistance,
      moment,
      layout,
      readable: oneOf('readable', ['1'], null) === '1',
      bank: oneOf('bank', ['0', '1'], '0') === '1',
    }
  }
}

function readScenario(query: URLSearchParams, problems: string[]): ScenarioId | null {
  const value = query.get('scenario')
  if (value === null) return null
  const found = SCENARIOS.find((each) => each === value)
  if (found) return found
  const later = Object.hasOwn(LATER_SCENARIOS, value) ? LATER_SCENARIOS[value] : undefined
  problems.push(
    later
      ? `scenario: "${value}"는 아직 없다(${later}에 생긴다)`
      : `scenario: 모르는 값 "${value}" (쓸 수 있는 값: ${SCENARIOS.join(', ')})`,
  )
  return null
}
