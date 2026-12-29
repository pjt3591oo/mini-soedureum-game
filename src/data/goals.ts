// 공적의 표(02의 18절). 드는 수는 모두 [가설]이다. 보상은 힘이 아니라 칭호, 벼림빛, 의뢰 표다.
import type { GlowId, GoalCountId, GoalGroup, GoalId, TitleId } from '../shared/goals.ts'

/** 다른 저장 칸과 기록에서 읽는 것. 옛 저장도 처음 열 때 이것으로 채운다 */
export type GoalReadId =
  | ('quests' | 'bounties' | 'favors')
  | ('kills' | 'items' | 'spree' | 'uniques' | 'setPieces' | 'fullSets' | 'rattles' | 'delves')
  | (
      | 'floors'
      | 'echoes'
      | 'mastery'
      | 'level'
      | 'bells'
      | 'foremen'
      | 'ending'
      | 'places'
      | 'falls'
    )
export type GoalStatId = GoalReadId | Exclude<GoalCountId, 'descents' | 'echoFalls'>

export interface GoalDef {
  group: GoalGroup
  stat: GoalStatId
  /** 단계마다 드는 수. 뒤로 갈수록 크다 */
  steps: readonly number[]
  /** 이룰 때까지 이름과 조건을 가린다 */
  hidden?: true
  /** 마지막 단계의 보상 */
  title?: TitleId
  glow?: GlowId
}

export const GOALS: Readonly<Record<GoalId, GoalDef>> = {
  'goal.kills': {
    ...{ group: 'fight', stat: 'kills', steps: [1_000, 5_000, 20_000, 60_000] },
    title: 'title.scaleSweeper',
  },
  'goal.elites': {
    ...{ group: 'fight', stat: 'elites', steps: [30, 200, 800] },
    ...{ title: 'title.eliteBreaker', glow: 'glow.bone' },
  },
  'goal.bosses': { group: 'fight', stat: 'bosses', steps: [3, 15, 50] },
  'goal.quenches': { group: 'fight', stat: 'quenches', steps: [100, 600, 2_500] },
  'goal.perfectQuenches': {
    ...{ group: 'fight', stat: 'perfectQuenches', steps: [30, 300] },
    ...{ title: 'title.coldHand', glow: 'glow.moonSilver' },
  },
  'goal.executes': { group: 'fight', stat: 'executes', steps: [30, 300] },
  'goal.heavyKills': {
    ...{ group: 'fight', stat: 'heavyKills', steps: [200, 2_500] },
    title: 'title.hammerfall',
  },
  'goal.fireKills': {
    ...{ group: 'fight', stat: 'fireKills', steps: [200, 2_000] },
    glow: 'glow.strawfire',
  },
  'goal.bodyKills': { group: 'fight', stat: 'bodyKills', steps: [50, 500] },
  'goal.spree': {
    ...{ group: 'fight', stat: 'spree', steps: [50, 150, 300, 600] },
    title: 'title.unbroken',
  },
  'goal.manyAtOnce': { group: 'fight', stat: 'manyAtOnce', steps: [8, 15, 25] },
  'goal.dodges': {
    ...{ group: 'fight', stat: 'dodges', steps: [30, 200, 1_000] },
    title: 'title.untouched',
  },
  'goal.parries': { group: 'fight', stat: 'parries', steps: [20, 200] },
  'goal.lastBreath': {
    ...{ group: 'fight', stat: 'lastBreath', steps: [1], hidden: true },
    title: 'title.lastEmber',
  },

  'goal.quencherKills': { group: 'job', stat: 'quencherKills', steps: [1_500, 10_000] },
  'goal.quencherSkills': { group: 'job', stat: 'quencherSkills', steps: [200, 2_000] },
  'goal.quencherEcho': {
    ...{ group: 'job', stat: 'quencherEcho', steps: [1] },
    title: 'title.quencher',
  },
  'goal.bellowsKills': { group: 'job', stat: 'bellowsKills', steps: [1_500, 10_000] },
  'goal.bellowsSkills': { group: 'job', stat: 'bellowsSkills', steps: [200, 2_000] },
  'goal.bellowsEcho': {
    ...{ group: 'job', stat: 'bellowsEcho', steps: [1] },
    title: 'title.bellows',
  },
  'goal.chainKills': { group: 'job', stat: 'chainKills', steps: [1_500, 10_000] },
  'goal.chainSkills': { group: 'job', stat: 'chainSkills', steps: [200, 2_000] },
  'goal.chainEcho': { group: 'job', stat: 'chainEcho', steps: [1], title: 'title.chain' },
  'goal.edgeKills': { group: 'job', stat: 'edgeKills', steps: [1_500, 10_000] },
  'goal.edgeSkills': { group: 'job', stat: 'edgeSkills', steps: [200, 2_000] },
  'goal.edgeEcho': { group: 'job', stat: 'edgeEcho', steps: [1], title: 'title.edge' },

  'goal.uniques': {
    ...{ group: 'gear', stat: 'uniques', steps: [5, 15, 37] },
    title: 'title.nameKeeper',
  },
  'goal.setPieces': {
    ...{ group: 'gear', stat: 'setPieces', steps: [4, 12, 24] },
    glow: 'glow.moss',
  },
  'goal.fullSets': {
    ...{ group: 'gear', stat: 'fullSets', steps: [1, 3, 6] },
    title: 'title.sixSuits',
  },
  'goal.items': { group: 'gear', stat: 'items', steps: [200, 1_000, 5_000] },
  'goal.reforges': { group: 'gear', stat: 'reforges', steps: [10, 100] },
  'goal.raises': { group: 'gear', stat: 'raises', steps: [5, 40] },
  'goal.rattles': { group: 'gear', stat: 'rattles', steps: [6, 12] },

  'goal.delves': {
    ...{ group: 'delve', stat: 'delves', steps: [1, 10, 40] },
    glow: 'glow.verdigris',
  },
  'goal.fastDelves': {
    ...{ group: 'delve', stat: 'fastDelves', steps: [5, 25] },
    title: 'title.moldRunner',
  },
  'goal.delveBosses': { group: 'delve', stat: 'delveBosses', steps: [3, 20] },
  'goal.floors': {
    ...{ group: 'delve', stat: 'floors', steps: [3, 5, 10, 15, 25] },
    ...{ title: 'title.bottomless', glow: 'glow.frost' },
  },
  'goal.blessings': { group: 'delve', stat: 'blessings', steps: [10, 100] },
  'goal.dryDescent': {
    ...{ group: 'delve', stat: 'dryDescent', steps: [1], hidden: true },
    title: 'title.dryThroat',
  },

  'goal.events': { group: 'event', stat: 'events', steps: [5, 40] },
  'goal.thieves': { group: 'event', stat: 'thieves', steps: [3, 15] },
  'goal.carts': { group: 'event', stat: 'carts', steps: [3, 15] },
  'goal.surges': { group: 'event', stat: 'surges', steps: [3, 15] },

  'goal.echoes': {
    ...{ group: 'echo', stat: 'echoes', steps: [1, 3, 5, 10] },
    ...{ title: 'title.tenEchoes', glow: 'glow.ink' },
  },
  'goal.fastEcho': { group: 'echo', stat: 'fastEcho', steps: [1] },
  'goal.mastery': { group: 'echo', stat: 'mastery', steps: [10, 30, 60] },
  'goal.flawlessEcho': {
    ...{ group: 'echo', stat: 'flawlessEcho', steps: [1], hidden: true },
    title: 'title.oneBreath',
  },

  'goal.level': { group: 'land', stat: 'level', steps: [6, 12] },
  'goal.bells': { group: 'land', stat: 'bells', steps: [9, 28], title: 'title.valleyWarden' },
  'goal.foremen': { group: 'land', stat: 'foremen', steps: [1, 3] },
  'goal.ending': { group: 'land', stat: 'ending', steps: [1], title: 'title.dawnBreaker' },
  'goal.places': { group: 'land', stat: 'places', steps: [15, 35] },
  'goal.falls': {
    ...{ group: 'land', stat: 'falls', steps: [50], hidden: true },
    title: 'title.risesAgain',
  },

  'goal.quests': {
    ...{ group: 'quest', stat: 'quests', steps: [5, 30, 100] },
    title: 'title.villageHand',
  },
  'goal.bounties': { group: 'quest', stat: 'bounties', steps: [3, 16] },
  'goal.favors': { group: 'quest', stat: 'favors', steps: [6, 18] },

  'goal.streetKills': {
    ...{ group: 'street', stat: 'streetKills', steps: [300, 3_000] },
    title: 'title.sunkenWalker',
  },
  'goal.streetChests': { group: 'street', stat: 'streetChests', steps: [8] },
  'goal.ringer': {
    ...{ group: 'street', stat: 'ringer', steps: [1, 10] },
    glow: 'glow.duskIron',
  },
  'goal.ringerBells': {
    ...{ group: 'street', stat: 'ringerBells', steps: [10], hidden: true },
    title: 'title.bellAnswerer',
  },
}

export const GOAL = {
  /** 단계마다의 의뢰 표. 마지막 단계는 이만큼 더 준다 */
  tickets: { step: 1, last: 1 },
  /** 이 생명 비율 아래에서 정예나 보스를 꺾으면 숨은 공적이다 */
  lastBreath: 0.08,
  /** 되울림 한 단계를 이 틱 안에 끝내면 빠른 것이다. 40분 */
  fastEcho: 144_000,
  /** 이룬 것을 보는 사이(틱)와, 옛 저장을 채울 때 주는 의뢰 표의 상한 */
  everyTicks: 30,
  fillMost: 12,
  /** 못물병 없이 내려간 층 */
  dryFloors: 5,
} as const
