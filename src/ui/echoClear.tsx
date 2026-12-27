// 되울림의 종의 혀를 꺾은 뒤의 짧은 결과(01의 17·18절). 엔딩의 연출은 처음 한 번뿐이고 되울림에서는 이것으로 갈음한다.
import type { UniqueId } from '../shared/growthIds.ts'
import type { JobId } from '../shared/jobs.ts'
import { Art } from './art.tsx'
import { Menu } from './menu.tsx'
import { echoClock } from './pondResult.ts'
import './pondScreens.css'
import './echoClear.css'
import { say } from './pondStrings.ko.ts'
import { UniqueGlyph } from './tidy/foremenGive.tsx'

export interface EchoResult {
  tier: number
  /** 새로 연 단계. 이미 열려 있었거나 마지막 단계면 null이다 */
  opened: number | null
  /** 고를 수 있는 끝과 단계의 수 */
  open: number
  most: number
  ticks: number
  kills: number
  named: readonly UniqueId[]
  /** 벼린 단. 아직 없으면 null이다 */
  rank: number | null
  job: JobId
  /** 이 자리에서 바로 울릴 수 있는 다음 단계. 곁종이 멀면 null이다 */
  next: number | null
}

export function EchoClearScreen({
  result,
  onNext,
  onStay,
  onTitle,
}: {
  result: EchoResult
  onNext(tier: number): void
  onStay(): void
  onTitle(): void
}) {
  const { tier, opened, open, most, ticks, kills, named, rank, next } = result
  const line =
    opened !== null
      ? say('echoClear.opened', opened)
      : tier === most
        ? say('echoClear.last')
        : say('echoClear.kept', open)
  return (
    <main class="screen result echo-clear">
      <div class="emblem">
        <Art id="echo.bell" class="glyph" />
      </div>
      <h2>{say('echoClear.title', tier)}</h2>
      <p class="opened">{line}</p>
      <div class="sheet summary">
        <dl class="totals">
          <div>
            <dt>{say('echoClear.time')}</dt>
            <dd>{echoClock(ticks)}</dd>
          </div>
          <div>
            <dt>{say('echoClear.kills')}</dt>
            <dd>{kills.toLocaleString('ko-KR')}</dd>
          </div>
          {rank !== null && (
            <div>
              <dt>{say('echoClear.mastery')}</dt>
              <dd>{say('mastery.rank', rank)}</dd>
            </div>
          )}
        </dl>
        <h3>{say('echoClear.named')}</h3>
        {named.length === 0 ? (
          <p class="dim">{say('echo.namedNone')}</p>
        ) : (
          <ul class="named">
            {named.map((id, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: 같은 이름쇠를 두 번 얻을 수 있다
              <li key={`${id}${i}`} class="tier-named">
                <UniqueGlyph id={id} />
                <span>{say(id)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Menu
        guarded
        items={[
          ...(next !== null
            ? [{ label: say('echoClear.go', next), onSelect: () => onNext(next) }]
            : []),
          { label: say('echoClear.stay'), onSelect: onStay },
          { label: say('ui.toTitle'), onSelect: onTitle },
        ]}
      />
      {next === null && <p class="small">{say('echoClear.help')}</p>}
    </main>
  )
}
