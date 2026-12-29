// 여섯 스테이지를 잇는 길. 큰 지도의 왼쪽 가장자리를 따라 굽이치며 내려간다. 고르면 옆의 판에 갈 곳이 나온다.
import { useState } from 'preact/hooks'
import { STAGES, stageNo } from '../../data/stages.ts'
import { STAGE_MAPS } from '../../data/world/stages/index.ts'
import type { PoiId } from '../../shared/ids.ts'
import { STAGE_IDS, type StageData, type StageId } from '../../shared/stages.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { HoldButton } from '../holdButton.tsx'
import { LockGlyph } from '../pondIcons.tsx'
import { type PondKey, say } from '../pondStrings.ko.ts'
import { placeName, sayMap } from './mapStrings.ko.ts'
import { StageGlyph } from './stageGlyphs.tsx'
import './stagePath.css'

export type StageMark = 'now' | 'cleared' | 'open' | 'locked'
type Stages = DeepReadonly<StageData>

export function stageMark(
  id: StageId,
  { now, cleared, open }: Pick<Stages, 'now' | 'cleared' | 'open'>,
): StageMark {
  if (id === now) return 'now'
  if (!open.includes(id)) return 'locked'
  return cleared.includes(id) ? 'cleared' : 'open'
}

/** 그 스테이지에서 울린 곁종. 마을의 종이 먼저다 */
export function rungIn(stage: StageId, bells: readonly PoiId[]): PoiId[] {
  const { village } = STAGES[stage]
  return STAGE_MAPS[stage].layout.pois
    .filter(({ id, kind }) => kind === 'sideBell' && bells.includes(id))
    .map(({ id }) => id)
    .sort((a, b) => Number(b === village) - Number(a === village))
}

/** 마을의 이름. `stage.pond`의 마을은 `village.pond`다 */
export const villageName = (id: StageId): string => say(id.replace('stage.', 'village.') as PondKey)

/** 표식이 놓이는 자리(%). 좌우로 번갈아 비켜 길이 굽는다 */
const SPOTS = STAGE_IDS.map((_, i) => ({ x: i % 2 === 0 ? 15 : 27, y: 8 + i * 16.8 }))
/** 앞의 표식에서 `i`번째까지의 굽은 길 */
const bend = (i: number): string => {
  const [a, b] = [SPOTS[i - 1], SPOTS[i]]
  const middle = (a.y + b.y) / 2
  return `M${a.x} ${a.y} C${a.x} ${middle} ${b.x} ${middle} ${b.x} ${b.y}`
}

export function StagePath({
  stages,
  picked,
  onPick,
}: {
  stages: Stages
  picked: StageId | null
  onPick(id: StageId): void
}) {
  return (
    <nav class="stage-path" aria-label={say('path.title')}>
      <svg class="stage-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {STAGE_IDS.map((id, i) => {
          if (i === 0) return null
          const isOpen = stages.open.includes(id)
          return (
            <g key={id} class={isOpen ? undefined : 'shut'}>
              <path d={bend(i)} class="under" />
              <path d={bend(i)} />
            </g>
          )
        })}
      </svg>
      {STAGE_IDS.map((id, i) => {
        const mark = stageMark(id, stages)
        return (
          <button
            type="button"
            key={id}
            class={`stage-spot mark-${mark}${picked === id ? ' chosen' : ''}`}
            style={{ '--x': `${SPOTS[i].x}%`, '--y': `${SPOTS[i].y}%` }}
            aria-pressed={picked === id}
            aria-current={mark === 'now' ? 'location' : undefined}
            onClick={() => onPick(id)}
          >
            <span class="stage-emblem">
              <StageGlyph id={id} />
              {mark === 'locked' && <LockGlyph />}
            </span>
            <span class="stage-name">
              {placeName(id)}
              <small>{say(`path.${mark}`)}</small>
            </span>
          </button>
        )
      })}
    </nav>
  )
}

/** 고른 스테이지의 판. 울린 종이 있으면 그 앞으로, 없으면 어귀로 간다 */
export function StagePane({
  id,
  stages,
  bells,
  onBell,
  onEntry,
  onBack,
}: {
  id: StageId
  stages: Stages
  bells: readonly PoiId[]
  onBell(bell: PoiId): void
  onEntry(): void
  onBack(): void
}) {
  const rung = rungIn(id, bells)
  const [chosen, choose] = useState<PoiId | null>(null)
  const bell = chosen && rung.includes(chosen) ? chosen : (rung[0] ?? null)
  const mark = stageMark(id, stages)
  const isShut = mark === 'locked'
  const before = STAGE_IDS[stageNo(id) - 2]
  return (
    <>
      <h3>{placeName(id)}</h3>
      <p class="dim">
        {say(`stageNo.${stageNo(id) as 1}`)} · {villageName(id)}
      </p>
      {isShut ? (
        <p class="stage-why">
          <LockGlyph />
          {say('path.lockedWhy', placeName(before))}
        </p>
      ) : (
        <>
          <p>{say(`path.${mark}`)}</p>
          {rung.length > 0 ? (
            <>
              <h4>{say('path.bells')}</h4>
              <div class="map-bells">
                {rung.map((each) => (
                  <button
                    type="button"
                    class={`map-line${each === bell ? ' chosen' : ''}`}
                    key={each}
                    aria-pressed={each === bell}
                    onClick={() => choose(each)}
                  >
                    <span>{placeName(each)}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p class="dim">{say('path.fresh')}</p>
          )}
          <div class="map-travel">
            <p class="dim">{sayMap(stages.lock ? `map.lock.${stages.lock}` : 'map.travelHold')}</p>
            <HoldButton
              ms={600}
              locked={stages.lock !== null}
              onHold={() => (bell ? onBell(bell) : onEntry())}
            >
              {say(bell ? 'path.toBell' : 'path.toEntry')}
            </HoldButton>
          </div>
        </>
      )}
      <button type="button" class="map-line" onClick={onBack}>
        {say('path.back')}
      </button>
    </>
  )
}
