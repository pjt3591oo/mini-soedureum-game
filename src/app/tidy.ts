// 정비 화면을 회차에 잇는다(spec/growth.md의 7.3, 9절). 열고 닫기, 탭 기억, 명령 보내기, 견주기, 거절된 까닭.
// sim은 멈춰 있다. 뷰가 같은 객체라 명령을 받을 때마다 `revision`을 올려 다시 그리게 한다.
import { type ReadonlySignal, signal } from '@preact/signals'
import type { AttributeId, GearSlotId } from '../shared/growthIds.ts'
import { EXTRA_SLOT_IDS } from '../shared/growthIds.ts'
import type { DeepReadonly, Item, MenuCommand, SimEvent, Vec2 } from '../shared/types.ts'
import { masterSheet } from '../sim/echo/mastery.ts'
import { sheetOf } from '../sim/growth/sheet.ts'
import type { RunView, SimView } from '../sim/view.ts'
import { say } from '../ui/pondStrings.ko.ts'
import type { TidyProps, TidyTab } from '../ui/tidyTypes.ts'

export interface TidyParts {
  view: SimView
  run: RunView
  apply(command: MenuCommand): void
  codes(): Readonly<Record<string, string>>
  goal(): { at: Vec2; text: string } | null
  /** 만난 적과 도편수 */
  met?(): readonly string[]
  /** 화면을 덮은 뒤에 `go`로 옮긴다. 옮겼는지를 `go`가 알려 준다 */
  travel(go: () => boolean): void
  /** 스킬을 바꿔 들었다 */
  onSkillWorn(): void
  /** 그 탭을 보았다 */
  onSeen?(tab: TidyTab): void
}

/** 화면이 그릴 때마다 만드는 것. 키의 이름과 갈 곳은 화면 쪽이 넣는다 */
export type TidyNow = Omit<TidyProps, 'labels' | 'places' | 'onClose'>

export interface Tidy {
  now: ReadonlySignal<TidyNow | null>
  /** null은 마지막에 본 탭이다 */
  open(tab: TidyTab | null): void
  /** 탭을 바꾸지 않고 새로 그린다. 마을 사람의 화면이 같은 것을 읽는다 */
  refresh(): void
  /** 멈춘 동안의 사건에서 거절된 까닭을 읽는다 */
  present(events: readonly SimEvent[]): void
}

export function createTidy({ view, run, ...parts }: TidyParts): Tidy {
  const now = signal<TidyNow | null>(null)
  let last: TidyTab = 'gear'
  let revision = 0
  let rejected: string | null = null

  const sheetWith = (
    equipped: RunView['equipped'],
    growth: DeepReadonly<{
      attributes: Record<AttributeId, number>
      worn: NonNullable<RunView['growth']>['worn']
      passives: NonNullable<RunView['growth']>['passives']
    }>,
  ) =>
    masterSheet(
      sheetOf(run.level, equipped, growth, view.player.head, run.job),
      run.growth?.mastery,
    )

  const send = (command: MenuCommand) => {
    rejected = null
    parts.apply(command)
    if (command.type === 'equipSkill') parts.onSkillWorn()
    draw()
  }
  const draw = () => {
    revision += 1
    now.value = {
      ...{ run, player: view.player, revision, rejected, send },
      ...{ codes: parts.codes(), goal: parts.goal(), tab: last },
      met: parts.met?.() ?? [],
      previewSheet(item, slot) {
        const { equipped, growth } = run
        if (!growth) return []
        if (isExtra(slot)) {
          const { [slot]: _, ...rest } = growth.worn
          return sheetWith(equipped, { ...growth, worn: item ? { ...rest, [slot]: item } : rest })
        }
        return sheetWith(
          item ? { ...equipped, [slot]: item as DeepReadonly<Item> } : equipped,
          growth,
        )
      },
      previewPoints(extra) {
        const { equipped, growth } = run
        if (!growth) return []
        const attributes = Object.fromEntries(
          Object.entries(growth.attributes).map(([id, points]) => [
            id,
            points + extra[id as AttributeId],
          ]),
        ) as Record<AttributeId, number>
        return sheetWith(equipped, { ...growth, attributes })
      },
      onTab(tab) {
        last = tab
        rejected = null
        draw()
        parts.onSeen?.(tab)
      },
      onTravel(bell) {
        parts.travel(() => {
          const { x, z } = view.player
          send({ type: 'travel', bell })
          // 받아들여지면 몸이 그 자리에서 바로 옮겨진다
          return view.player.x !== x || view.player.z !== z || !!run.stage?.leaving
        })
      },
      onStage(to) {
        parts.travel(() => {
          send({ type: 'goStage', to })
          return !!run.stage?.leaving
        })
      },
    }
  }

  return {
    now,
    open(tab) {
      last = tab ?? last
      rejected = null
      draw()
      parts.onSeen?.(last)
    },
    refresh() {
      rejected = null
      draw()
    },
    present(events) {
      const refused = events.findLast((event) => event.type === 'commandRejected')
      if (!refused) return
      rejected = say(`reject.${refused.reason}`)
      draw()
    },
  }
}

const isExtra = (slot: GearSlotId): slot is (typeof EXTRA_SLOT_IDS)[number] =>
  (EXTRA_SLOT_IDS as readonly GearSlotId[]).includes(slot)
