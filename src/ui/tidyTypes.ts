// 정비 화면의 틀과 탭, 그리고 app이 서로 지키는 약속(spec/growth.md의 9절). 타입만 둔다.
import type { ComponentChildren } from 'preact'
import type { StatLineData } from '../shared/growth.ts'
import type { AttributeId, GearSlotId } from '../shared/growthIds.ts'
import type { PoiId } from '../shared/ids.ts'
import type { StageId } from '../shared/stages.ts'
import type { DeepReadonly, Item, MenuCommand, Vec2 } from '../shared/types.ts'
import type { PlayerView, RunView } from '../sim/view.ts'
import type { KeyLabels } from './text.tsx'

/** 화면의 차례다 */
export type TidyTab =
  ('gear' | 'attributes' | 'skills' | 'engravings' | 'map' | 'records') | ('feats' | 'echo')

/** 탭이 모두 받는 것. sim은 멈춰 있다 */
export interface TabProps {
  run: RunView
  player: PlayerView
  labels: KeyLabels
  /** 명령을 받을 때마다 오른다. 뷰가 같은 객체라 이것으로 다시 그린다 */
  revision: number
  /** 멈춘 sim에 바로 넣는다. 거절되면 까닭을 `rejected`로 알린다 */
  send(command: MenuCommand): void
  /** 마지막 명령이 거절된 까닭. 문자열 표의 `reject.*`이다 */
  rejected: string | null
  /** 동작마다의 물리 키. 화면 안의 단축키를 알아본다 */
  codes: Readonly<Record<string, string>>
}

export interface GearTabProps extends TabProps {
  /** 그 부위에 끼웠을 때의 세부 수치. null을 주면 벗었을 때다 */
  previewSheet(item: DeepReadonly<Item> | null, slot: GearSlotId): StatLineData[]
}

export interface AttributesTabProps extends TabProps {
  /** 아직 정하지 않은 점수까지 넣었을 때의 세부 수치 */
  previewPoints(extra: Readonly<Record<AttributeId, number>>): StatLineData[]
}

export interface RecordsTabProps extends TabProps {
  /** 할 일 한 줄 */
  places: ComponentChildren
  /** 만난 적과 도편수 */
  met: readonly string[]
}

export interface MapTabProps extends TabProps {
  /** 지금 할 일의 자리와 글 */
  goal: { at: Vec2; text: string } | null
  /** 화면을 덮은 뒤에 그 종으로 옮긴다. 받아들여지면 화면도 닫는다 */
  onTravel(bell: PoiId): void
  /** 다른 스테이지로 건너간다. 화면을 덮은 뒤에 저장하고 다시 연다 */
  onStage(stage: StageId): void
}

export interface TidyProps extends GearTabProps, AttributesTabProps, RecordsTabProps, MapTabProps {
  tab: TidyTab
  onTab(tab: TidyTab): void
  onClose(): void
}
