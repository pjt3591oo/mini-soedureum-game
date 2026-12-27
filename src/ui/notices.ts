// 얻은 것을 알리는 줄(01의 17.3절). 한꺼번에 얻어도 하나씩 떠서 화면이 번쩍이지 않는다(01의 17.6절).
import type { LootFilter } from '../shared/growth.ts'
import type { GoodId, SetId } from '../shared/growthIds.ts'
import type { RattleId, SkillId } from '../shared/ids.ts'
import type { JobId } from '../shared/jobs.ts'
import type { GearItem } from './gear.ts'

export type Notice =
  /** `better`는 지금 낀 것보다 낫다, `first`는 모음집에 처음 적었다 */
  | { kind: 'item'; item: GearItem; better?: true; first?: true }
  /** 벌의 부위가 둘이나 넷이 되었다 */
  | { kind: 'set'; id: SetId; pieces: 2 | 4 }
  /** 바닥 장비를 거르는 등급을 바꿨다 */
  | { kind: 'filter'; show: LootFilter }
  | { kind: 'scrap'; amount: number }
  | { kind: 'skill'; id: SkillId }
  | { kind: 'rattle'; id: RattleId }
  /** 재료와 쓰는 물건. 같은 것은 합친다 */
  | { kind: 'good'; id: GoodId; amount: number }
  /** 지킨 수레의 덤을 받았다. 받은 것은 뒤따르는 줄이 적는다 */
  | { kind: 'gift' }
  /** 직업을 바꿨다 */
  | { kind: 'job'; id: JobId }
  /** 벼린 단이 올랐다. 모든 갈래가 찼으면 점수 대신 쇳조각이다 */
  | { kind: 'mastery'; rank: number; scrap: number }
  /** 나눠 줄 점수가 있다 */
  | { kind: 'points' }
  | { kind: 'bagFull' }
  /** 그림 하나와 다 적은 한 줄. 의뢰, 공적, 기록, 덕 */
  | { kind: 'told'; art: string; text: string }
  /** 의뢰 표 */
  | { kind: 'tickets'; amount: number }
export type ShownNotice = Notice & { readonly key: number; readonly until: number }

export const NOTICE_SECONDS = 4
/** 다음 줄이 뜨기까지 */
export const NOTICE_GAP = 0.35
export const NOTICE_MAX = 4
/** 같은 물건은 이 안에 얻은 것만 한 줄로 합친다 */
const GOOD_JOIN_SECONDS = 2

/** 시각은 sim의 초다. 메뉴를 열면 멈춘다 */
export function createNotices() {
  const queue: Notice[] = []
  let shown: readonly ShownNotice[] = []
  let nextKey = 0
  let lastAt = Number.NEGATIVE_INFINITY

  return {
    add(notice: Notice): void {
      // 쇳조각은 더하고, 가득 찼다는 말은 한 번만 한다
      const same = queue.findIndex((each) => joins(each, notice))
      if (same < 0) queue.push(notice)
      else queue[same] = merge(queue[same], notice)
    },
    /** 바뀌지 않았으면 앞서 준 배열을 그대로 준다 */
    update(now: number): readonly ShownNotice[] {
      if (shown.some(({ until }) => until <= now)) shown = shown.filter(({ until }) => until > now)
      const [next] = queue
      if (!next || now - lastAt < NOTICE_GAP) return shown
      const until = now + NOTICE_SECONDS
      const same = shown.findIndex(
        (each) =>
          joins(each, next) &&
          (each.kind !== 'good' || each.until - NOTICE_SECONDS + GOOD_JOIN_SECONDS >= now),
      )
      if (same < 0 && shown.length >= NOTICE_MAX) return shown
      queue.shift()
      lastAt = now
      shown =
        same < 0
          ? [...shown, { ...next, key: nextKey++, until }]
          : shown.with(same, { ...merge(shown[same], next), key: shown[same].key, until })
      return shown
    },
  }
}

/** 늘 한 줄만 두는 것 */
const ONE_LINE: readonly Notice['kind'][] = ['scrap', 'bagFull', 'points', 'filter', 'tickets']
/** 한 줄로 합칠 수 있는가 */
const joins = (a: Notice, b: Notice): boolean =>
  a.kind === 'good' && b.kind === 'good'
    ? a.id === b.id
    : a.kind === b.kind && ONE_LINE.includes(a.kind)

const merge = (before: Notice, after: Notice): Notice =>
  'amount' in before && 'amount' in after
    ? { ...after, amount: before.amount + after.amount }
    : after
