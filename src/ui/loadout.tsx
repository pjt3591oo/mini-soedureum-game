// 시작 전에 메머리와 방울을 고르는 화면(07의 2.4절 M1, 04의 14.4절 '선택'). 고르면 바로 끼운다.
import type { ReadonlySignal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { LOADOUT_HEADS, LOADOUT_RATTLES, type Loadout } from '../data/loadout.ts'
import { STRINGS_KO } from '../data/strings.ko.ts'
import { HEAD_GLYPHS, RATTLE_GLYPHS } from './icons.tsx'
import './loadout.css'
import { Menu } from './menu.tsx'

export interface LoadoutProps {
  loadout: ReadonlySignal<Loadout>
  onLoadout(next: Loadout): void
}

interface ScreenProps extends LoadoutProps {
  /** 이대로 나가는 단추의 글 */
  go: string
  onGo(): void
  onBack(): void
  backCodes: readonly string[]
  note?: string
}

type ChoiceId = Loadout['head'] | Loadout['rattle']
const glyphOf = (id: ChoiceId): ComponentChildren => ({ ...HEAD_GLYPHS, ...RATTLE_GLYPHS })[id]?.()

export function LoadoutScreen({
  loadout,
  onLoadout,
  go,
  onGo,
  onBack,
  backCodes,
  note,
}: ScreenProps) {
  const now = loadout.value
  return (
    <main class="screen loadout">
      <h2>{STRINGS_KO['ui.loadoutTitle'].text}</h2>
      {note && <p>{note}</p>}
      <Menu
        // 두 묶음의 여섯 장 다음이 '이대로' 단추다. 바꿀 것이 없으면 Enter 한 번으로 나간다
        first={LOADOUT_HEADS.length + LOADOUT_RATTLES.length}
        items={[
          { label: go, onSelect: onGo },
          { label: STRINGS_KO['ui.back'].text, onSelect: onBack },
        ]}
        onBack={onBack}
        backCodes={backCodes}
        above={
          <>
            <Row
              name={STRINGS_KO['ui.heads'].text}
              ids={LOADOUT_HEADS}
              chosen={now.head}
              onChoose={(head) => onLoadout({ ...now, head })}
            />
            <Row
              name={STRINGS_KO['ui.rattles'].text}
              ids={LOADOUT_RATTLES}
              chosen={now.rattle}
              onChoose={(rattle) => onLoadout({ ...now, rattle })}
            />
          </>
        }
      />
    </main>
  )
}

function Row<Id extends ChoiceId>({
  name,
  ids,
  chosen,
  onChoose,
}: {
  name: string
  ids: readonly Id[]
  chosen: string
  onChoose(id: Id): void
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: fieldset은 grid 배치와 테두리를 되돌려야 한다
    <div class="choices" data-row={name} role="group" aria-label={name}>
      <h3>{name}</h3>
      {ids.map((id) => (
        <button
          type="button"
          key={id}
          class="choice"
          aria-pressed={id === chosen}
          onClick={() => onChoose(id)}
        >
          {glyphOf(id)}
          <b>{STRINGS_KO[id].text}</b>
          <span>{STRINGS_KO[`${id}.effect`].text}</span>
        </button>
      ))}
    </div>
  )
}

/** 지금 든 것. 고르는 화면으로 가는 단추 곁에 놓아 고르지 않아도 무엇으로 나가는지 보인다 */
export function LoadoutNow({ loadout }: Pick<LoadoutProps, 'loadout'>) {
  const { head, rattle } = loadout.value
  return (
    <p class="now">
      {[head, rattle].map((id) => (
        <span key={id}>
          {glyphOf(id)}
          {STRINGS_KO[id].text}
        </span>
      ))}
    </p>
  )
}
