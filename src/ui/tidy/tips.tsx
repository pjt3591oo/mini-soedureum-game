// 떠 있는 설명 상자(spec/growth.md의 7.1절). 포인터를 200 ms 올려 두면 뜬다. 고르지 않고도 읽게 하는 지름길이고,
// 오른쪽 상세에 이미 있는 것은 띄우지 않는다. 키로 옮길 때는 오른쪽 상세가 바로 바뀌므로 뜨지 않는다.
import type { ComponentChildren, RefObject } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { UNIQUES } from '../../data/uniques.ts'
import type { GoodId, PassiveId, SetId, SheetStatId, UniqueId } from '../../shared/growthIds.ts'
import type { RattleId, SkillId } from '../../shared/ids.ts'
import { GOOD_GLYPHS } from '../growthIcons.tsx'
import { RATTLE_GLYPHS } from '../icons.tsx'
import { say, sayIfAny } from '../pondStrings.ko.ts'
import { SetCard } from '../sets.tsx'
import type { TidyProps } from '../tidyTypes.ts'
import { foundUniques, Haunts, PieceTip } from './codex.tsx'
import type { Spot } from './dragItem.ts'
import { FoeTip, type ListedFoe } from './foes.tsx'
import { Compare } from './gearTab.tsx'
import { CardHead, ItemCard, UniqueEffect } from './itemCard.tsx'
import { PassiveCard, SkillCard } from './skillsTab.tsx'
import { goodLimit, partsOf, signed, sourceText, statText, wornAt } from './tidyModel.ts'

const WAIT_MS = 200
/** 틀 안의 좌표(CSS px) */
const FRAME = { width: 1200, height: 648 }
const WIDTH = 300
const GAP = 10

interface Shown {
  /** `data-tip`의 글. 앞말이 종류이고 뒤가 이름이다 */
  tip: string
  left: number
  right: number
  top: number
}

export function TipLayer({ root, ...props }: TidyProps & { root: RefObject<HTMLElement | null> }) {
  const [shown, show] = useState<Shown | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const frame = root.current
    if (!frame) return
    let over: HTMLElement | null = null
    let timer = 0
    const hide = () => {
      clearTimeout(timer)
      show(null)
    }
    const onOver = (event: PointerEvent) => {
      const next =
        event.pointerType === 'mouse' && event.buttons === 0 && event.target instanceof Element
          ? event.target.closest<HTMLElement>('[data-tip]')
          : null
      if (next === over) return
      over = next
      hide()
      if (!next) return
      timer = window.setTimeout(() => {
        const { tip } = next.dataset
        // 고른 칸은 오른쪽에 이미 다 적혀 있다
        if (!tip || !next.isConnected || (isCell(next) && isPicked(next))) return
        const all = frame.getBoundingClientRect()
        const at = next.getBoundingClientRect()
        const scale = all.width / FRAME.width || 1
        show({
          tip,
          left: (at.left - all.left) / scale,
          right: (at.right - all.left) / scale,
          top: (at.top - all.top) / scale,
        })
      }, WAIT_MS)
    }
    const onLeave = () => {
      over = null
      hide()
    }
    frame.addEventListener('pointerover', onOver)
    frame.addEventListener('pointerleave', onLeave)
    // 누르거나 굴리거나 키를 쓰면 거둔다. 그 칸을 벗어나야 다시 뜬다
    const enders = ['pointerdown', 'wheel', 'keydown'] as const
    for (const each of enders) window.addEventListener(each, hide, true)
    return () => {
      clearTimeout(timer)
      frame.removeEventListener('pointerover', onOver)
      frame.removeEventListener('pointerleave', onLeave)
      for (const each of enders) window.removeEventListener(each, hide, true)
    }
  }, [root])

  // 탭이 바뀌면 가리키던 것이 없어진다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 탭이 바뀔 때만 거둔다
  useEffect(() => show(null), [props.tab])

  const content = shown && tipOf(shown.tip, props)
  // 오른쪽에 자리가 없으면 왼쪽에, 아래가 모자라면 위로 올려 놓는다
  useLayoutEffect(() => {
    const target = box.current
    if (!target || !shown) return
    const isRight = shown.right + GAP + WIDTH <= FRAME.width
    target.style.left = `${isRight ? shown.right + GAP : Math.max(shown.left - GAP - WIDTH, 0)}px`
    const lowest = FRAME.height - target.offsetHeight
    target.style.top = `${Math.max(Math.min(shown.top, lowest), 0)}px`
  })
  return (
    content && (
      <div class="tidy-tip" ref={box} role="tooltip">
        {content}
      </div>
    )
  )
}

const isCell = (target: HTMLElement) => target.classList.contains('cell')
const isPicked = (target: HTMLElement) => target.getAttribute('aria-pressed') === 'true'

/** 상자의 내용. 적을 것이 없으면 null이다 */
function tipOf(tip: string, props: TidyProps): ComponentChildren {
  const cut = tip.indexOf(' ')
  const id = tip.slice(cut + 1)
  switch (tip.slice(0, cut)) {
    case 'say':
      return <p>{sayIfAny(id)}</p>
    case 'stat':
      return <StatTip {...props} id={id as SheetStatId} />
    case 'spot':
      return <SpotTip {...props} spot={JSON.parse(id)} />
    case 'good':
      return <GoodTip {...props} good={id as GoodId} />
    case 'growth': {
      const { growth, skills } = props.run
      if (id.startsWith('passive.')) {
        return <PassiveCard id={id as PassiveId} rank={growth?.passives[id as PassiveId] ?? 0} />
      }
      const skill = id as SkillId
      const rank = skills.includes(skill) ? (growth?.ranks[skill] ?? 1) : 0
      return <SkillCard {...props} id={skill} rank={rank} brief />
    }
    case 'rattle':
      return (
        <>
          <CardHead
            glyph={RATTLE_GLYPHS[id as RattleId]?.()}
            name={sayIfAny(id) ?? id}
            kind={say('rattles.kind')}
          />
          <p>{sayIfAny(`${id}.effect`)}</p>
        </>
      )
    case 'foe':
      return <FoeTip id={id as ListedFoe} />
    case 'unique':
      return (
        <>
          <h3 class="tier-named">{say(id as UniqueId)}</h3>
          <p class="kind">{say(UNIQUES[id as UniqueId].slot)}</p>
          <UniqueEffect id={id as UniqueId} />
          {sayIfAny(`quote.${id}`) && <p class="quote">“{sayIfAny(`quote.${id}`)}”</p>}
          <Haunts id={id as UniqueId} found={foundUniques(props.run).has(id as UniqueId)} />
        </>
      )
    case 'set':
      return <SetCard set={id as SetId} />
    case 'piece':
      return <PieceTip run={props.run} piece={id} />
  }
  return null
}

function StatTip({ run, id }: TidyProps & { id: SheetStatId }) {
  const line = run.growth?.sheet.find((each) => each.id === id)
  if (!line) return null
  const points = run.growth?.attributes
  return (
    <>
      <h3>{say(id)}</h3>
      <p class="kind">{statText(line)}</p>
      <p>{say(`${id}.about`)}</p>
      {line.parts.length > 0 && (
        <dl class="parts">
          {partsOf(line).map((part) => (
            <div key={JSON.stringify(part.source)}>
              <dt>{sourceText(part.source, (each) => points?.[each] ?? 0)}</dt>
              <dd>{signed(line, part.amount)}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}

function SpotTip({ spot, ...props }: TidyProps & { spot: Spot }) {
  const { run } = props
  const item =
    spot.in === 'bag'
      ? run.bag[spot.index]
      : spot.in === 'stash'
        ? run.growth?.stash[spot.index]
        : spot.in === 'worn'
          ? wornAt(run, spot.slot)
          : null
  if (!item) return null
  return (
    <ItemCard item={item}>
      {spot.in !== 'worn' && <Compare {...props} item={item} worn={false} />}
    </ItemCard>
  )
}

function GoodTip({ run, good }: TidyProps & { good: GoodId }) {
  const have = run.growth?.goods[good] ?? 0
  const kind = good.startsWith('good.')
    ? say('goods.count', have, goodLimit(good as Extract<GoodId, `good.${string}`>, run))
    : `${say('goods.materials')} · ${have}`
  return (
    <>
      <CardHead glyph={GOOD_GLYPHS[good]()} name={say(good)} kind={kind} />
      <p>{say(`${good}.effect`)}</p>
    </>
  )
}
