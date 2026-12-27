// 결과 화면 둘(01의 17.1절 9번). 쓰러지면 마지막 곁종이나 터의 어귀에서 일어나고, 쐐기 셋을 다 박으면 마무리다.
import type { BossId, HeadId, PoiId } from '../shared/ids.ts'
import { headGlyph } from './jobs.tsx'
import { Menu } from './menu.tsx'
import { WedgeGlyph } from './pondIcons.tsx'
import { gainedLines, type PondSummary, reviveLine, scarLine, summaryLines } from './pondResult.ts'
import './pondScreens.css'
import { say } from './pondStrings.ko.ts'

export interface FallenProps {
  /** 다시 일어날 곁종. 아직 울린 종이 없으면 null이다 */
  bell: PoiId | null
  /** 이 보스와 싸우다 쓰러졌다 */
  boss: BossId | null
  /** 종의 혀의 2막에서 쓰러졌다. 1막은 다시 하지 않는다 */
  second: boolean
  /** 다음 싸움에서 도편수가 깎인 채 시작할 생명(%) */
  scar: number
  head: HeadId
  /** 굴 안에서 쓰러졌다 */
  delve: boolean
  onRevive(): void
  onTitle(): void
}

export function FallenScreen({
  bell,
  boss,
  second,
  scar,
  head,
  delve,
  onRevive,
  onTitle,
}: FallenProps) {
  const weak = scarLine(boss, scar)
  return (
    <main class="screen result">
      <div class="emblem cold">{headGlyph(head)}</div>
      <h2>{say('ui.died')}</h2>
      <p>{delve ? say('fallen.delve') : reviveLine(bell, boss)}</p>
      {second && <p>{say('fallen.act')}</p>}
      {weak && <p class="weak">{weak}</p>}
      <p class="dim">{say(delve ? 'fallen.delveKeeps' : 'fallen.keeps')}</p>
      <Menu
        guarded
        items={[
          { label: say('ui.revive'), onSelect: onRevive },
          { label: say('ui.toTitle'), onSelect: onTitle },
        ]}
      />
    </main>
  )
}

export interface PondClearProps {
  summary: PondSummary
  onStay(): void
  onTitle(): void
}

export function PondClearScreen({ summary, onStay, onTitle }: PondClearProps) {
  return (
    <main class="screen result cleared">
      <div class="emblem">
        <WedgeGlyph />
      </div>
      <h2>{say('clear.title')}</h2>
      <p>{say('clear.help')}</p>
      <div class="sheet summary">
        <dl class="totals">
          {summaryLines(summary).map(({ key, text }) => (
            <div key={key}>
              <dt>{say(key)}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <h3>{say(summary.ordered ? 'clear.order' : 'clear.beaten')}</h3>
        <ol class={summary.ordered ? 'order' : 'order unordered'}>
          {summary.bosses.map((boss) => (
            <li key={boss}>{say(boss)}</li>
          ))}
        </ol>
        <h3>{say('clear.gained')}</h3>
        <ul>
          {gainedLines(summary).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      <Menu
        guarded
        items={[
          { label: say('clear.stay'), onSelect: onStay },
          { label: say('ui.toTitle'), onSelect: onTitle },
        ]}
      />
    </main>
  )
}
