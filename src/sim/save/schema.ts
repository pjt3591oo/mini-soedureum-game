// 저장 형식(06의 12.1절). 형식이나 저장에 들어가는 ID가 바뀌면 SAVE_VERSION을 올리고 migrate.ts에 단계를 더한다.
import type { DelveSave } from '../../shared/delve.ts'
import type { EchoSave } from '../../shared/echo.ts'
import type { GoalsSave } from '../../shared/goals.ts'
import type { GrowthSave } from '../../shared/growth.ts'
import { BAG_SLOTS } from '../../shared/growthLimits.ts'
import type {
  BossId,
  EngravingId,
  ForemanId,
  PoiId,
  RattleId,
  SkillId,
  SlotId,
} from '../../shared/ids.ts'
import { DEFAULT_JOB, JOB_SKILLS, type JobId } from '../../shared/jobs.ts'
import type { QuestSave } from '../../shared/quests.ts'
import { createLootRng, type RngState } from '../../shared/rng.ts'
import type { StageSave } from '../../shared/stages.ts'
import type { StreetSave } from '../../shared/street.ts'
import type { TradeSave } from '../../shared/trade.ts'
import type { Affix, Item } from '../../shared/types.ts'
import { ENGRAVING_TIERS, RATTLE_SLOTS, SKILL_SLOTS } from './catalog.ts'
import { EMPTY_TRAIL } from './trail.ts'

export const SAVE_VERSION = 1

export type { Affix, Item }
export type ItemTier = Item['tier']

/** 12개 묶음. 앞의 번호는 06의 12.1절 표의 것이다 */
export interface SaveData {
  /** 1 */
  version: typeof SAVE_VERSION
  runSeed: number
  playTicks: number
  /** 2. `xp`는 지금 레벨에서 모은 만큼이다. 누적값이 아니다 */
  level: number
  xp: number
  scrap: number
  /** 3 */
  equipped: Record<SlotId, Item>
  bag: (Item | null)[]
  /** 4. 문양은 레벨 3·5·7·9·11의 차례다 */
  skills: { owned: SkillId[]; slots: (SkillId | null)[] }
  engravings: (EngravingId | null)[]
  /** 5. `worn`은 늘 3칸이고, 아직 없는 고리의 칸은 null이다 */
  rattles: { owned: RattleId[]; worn: (RattleId | null)[] }
  /** 6 */
  bells: { rung: PoiId[]; lastTouched: PoiId | null }
  /** 7 */
  foremen: { beaten: ForemanId[]; wedgesDriven: 0 | 1 | 2 | 3 }
  /** 8. `spentSpawns`는 `<파도 ID>:<단계>:<순번>`이고 둘 다 0부터 센다 */
  world: {
    found: PoiId[]
    done: PoiId[]
    chests: PoiId[]
    coldGateOpen: boolean
    deadElites: number[]
    spentSpawns: string[]
  }
  /** 9. trail.ts의 base64 */
  trail: string
  /** 10 */
  tutorial: { seen: string[]; boilUnlocked: boolean }
  /** 11 */
  ending: { seen: boolean; bestBells: number | null }
  /** 12. RngState의 a, b, c, d */
  lootRng: [number, number, number, number]
  /** 결과 화면의 셈. 규칙에는 쓰지 않는다. 이것이 없는 저장은 0부터 센다 */
  tally?: { kills: number; items: number }
  /** 이번 회차에 쓰러진 횟수. 규칙에는 쓰지 않는다. 0이면 없고, 이것이 없는 옛 저장은 0부터 센다 */
  falls?: number
  /** 아직 꺾지 못한 숯어미와 싸우다 쓰러진 횟수(01의 14.4절). 0이면 없다 */
  yardFalls?: number
  /** 솥지기와 큰풀무와 종의 혀(1막)의 것. 0인 이는 없고, 모두 0이면 칸도 없다 */
  otherFalls?: Partial<Record<Exclude<BossId, 'boss.charMother'>, number>>
  /** 박지 않은 쐐기의 주인. 둘 이상 꺾고 쐐기를 들었을 때만 있다 */
  wedgeFrom?: ForemanId
  /** 넓힌 성장. 없으면 모두 처음 값이다 */
  growth?: GrowthSave
  /** 담금장이면 없다 */
  job?: Exclude<JobId, 'job.quencher'>
  /** 마을 상점의 들임. 없으면 첫 들임이다 */
  trade?: TradeSave
  /** 되울림. 시작한 적이 없으면 없다. 엔딩을 보고 쐐기 셋을 박은 저장에만 있다 */
  echo?: EchoSave
  /** 도전 굴. 들어간 적이 없으면 없다 */
  delve?: DelveSave
  /** 가라앉은 거리. 들어간 적이 없으면 없다 */
  street?: StreetSave
  /** 스테이지. 없으면 처음이거나 스테이지가 생기기 전의 저장이다(stageCodec.ts의 `stageSaveOf`) */
  stage?: StageSave
  /** 이야기에서 옛 종지기를 꺾었다. 아니면 칸도 없다 */
  ringerDown?: true
  /** 지킨 수레가 약속한 상점의 덤. 없으면 칸도 없다 */
  gifts?: number
  /** 의뢰판과 부탁. 손대지 않았으면 없다 */
  quests?: QuestSave
  /** 공적, 칭호, 벼림빛, 기록. 적을 것이 없으면 없다 */
  goals?: GoalsSave
}

export const packRng = ({ a, b, c, d }: Readonly<RngState>): SaveData['lootRng'] => [a, b, c, d]
export const unpackRng = ([a, b, c, d]: Readonly<SaveData['lootRng']>): RngState => ({ a, b, c, d })

/** 시작 장비(01의 12.1절) */
export function starterItem(slot: SlotId): Item {
  const item: Item = { slot, tier: 'blackIron', itemLevel: 1, affixes: [] }
  return slot === 'slot.head' ? { ...item, head: 'head.pick' } : item
}

/** 저장의 선택 칸 `job`. 담금장이면 칸을 쓰지 않는다 */
export const jobPart = (job: JobId): Pick<SaveData, 'job'> =>
  job === 'job.quencher' ? {} : { job }

/**
 * 직업의 첫 고유 스킬이 없으면 거저 주고 빈 칸이 있으면 든다. 직업이 생기기 전의 저장을 열 때 부른다.
 * 이미 있으면 받은 것을 그대로 돌려준다
 */
export function withJobSkill(save: SaveData): SaveData {
  const [first] = JOB_SKILLS[save.job ?? DEFAULT_JOB]
  if (save.skills.owned.includes(first)) return save
  const { owned, slots } = save.skills
  const empty = slots.indexOf(null)
  return {
    ...save,
    skills: {
      owned: [...owned, first].sort(),
      slots: empty < 0 ? [...slots] : slots.with(empty, first),
    },
  }
}

/** 새 회차. 직업을 주면 첫 고유 스킬을 가지고 시작한다. 주지 않으면 고유 스킬이 없는 담금장이다(연습장과 시험) */
export function createNewSave(runSeed: number, job?: JobId): SaveData {
  const save = emptySave(runSeed)
  return job ? withJobSkill({ ...save, ...jobPart(job) }) : save
}

function emptySave(runSeed: number): SaveData {
  const empty = (length: number) => new Array<null>(length).fill(null)
  return {
    version: SAVE_VERSION,
    runSeed,
    playTicks: 0,
    level: 1,
    xp: 0,
    scrap: 0,
    equipped: {
      'slot.head': starterItem('slot.head'),
      'slot.apron': starterItem('slot.apron'),
      'slot.tongGloves': starterItem('slot.tongGloves'),
    },
    bag: empty(BAG_SLOTS),
    skills: { owned: [], slots: empty(SKILL_SLOTS) },
    engravings: empty(ENGRAVING_TIERS.length),
    rattles: { owned: [], worn: empty(RATTLE_SLOTS) },
    bells: { rung: [], lastTouched: null },
    foremen: { beaten: [], wedgesDriven: 0 },
    world: {
      found: [],
      done: [],
      chests: [],
      coldGateOpen: false,
      deadElites: [],
      spentSpawns: [],
    },
    trail: EMPTY_TRAIL,
    tutorial: { seen: [], boilUnlocked: false },
    ending: { seen: false, bestBells: null },
    lootRng: packRng(createLootRng(runSeed)),
  }
}
