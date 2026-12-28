// 아래 가운데의 조작부(04의 14.2절). 생명 그릇과 열기 도가니 사이에 누를 것이 한 줄로 놓이고, 그 아래가 경험치다.
import type { ComponentChildren } from 'preact'
import type { Hud } from './bridge.ts'
import './deck.css'
import type { GrowthHud } from './growthBridge.ts'
import { EffectsRow, QuickRow } from './growthHud.tsx'
import { FlaskGlyph, RollGlyph, TEMPER_GLYPHS } from './icons.tsx'
import type { PondHud } from './pondBridge.ts'
import { LevelGauge } from './pondHud.tsx'
import { say } from './pondStrings.ko.ts'
import { SkillCells } from './skillCells.tsx'
import type { KeyLabels } from './text.tsx'
import { HeatCrucible, LifeBowl } from './vessels.tsx'

interface Props {
  hud: Hud
  labels: KeyLabels
  /** 회차의 계기. 전투장에는 없다 */
  pond?: { hud: PondHud; growth: GrowthHud }
}

export function Deck({ hud, labels, pond }: Props) {
  const growth = pond?.growth
  return (
    <div class="deck">
      <LifeBowl hud={hud} growth={growth} />
      <div class="bench">
        <div class="held">
          {growth?.on.value ? <EffectsRow hud={growth} /> : <Tempers hud={hud} />}
        </div>
        <div class="cells-row">
          <Flask hud={hud} labels={labels} />
          <Roll hud={hud} labels={labels} />
          <i class="seam" />
          <SkillCells hud={hud} labels={labels} growth={growth} />
          {growth && <i class="seam" />}
          {growth && <QuickRow hud={growth} labels={labels} />}
        </div>
        {pond && <LevelGauge hud={pond.hud} growth={pond.growth} />}
      </div>
      <HeatCrucible hud={hud} />
    </div>
  )
}

/** 칸 하나: 그림, 키, 남은 수, 짧은 이름 */
function Cell({
  kind,
  label,
  name,
  count,
  children,
}: {
  kind: string
  label: string | undefined
  name: string
  count: number
  children: ComponentChildren
}) {
  return (
    <div class={`slot-cell tool ${kind}${count > 0 ? '' : ' empty'}`}>
      <div class="cut">{children}</div>
      <b class="count">{count}</b>
      <kbd>{label}</kbd>
      <small>{name}</small>
    </div>
  )
}

function Flask({ hud, labels }: Props) {
  const { flask, flaskEmpty } = hud
  return (
    <div key={flaskEmpty.value} class={flaskEmpty.value > 0 ? 'shake' : undefined}>
      <Cell kind="of-flask" label={labels.flask} name={say('cell.flask')} count={flask.value}>
        <FlaskGlyph full={flask.value > 0} />
      </Cell>
    </div>
  )
}

/** 다음 한 번이 차오르는 만큼 아래에서부터 진해진다 */
function Roll({ hud, labels }: Props) {
  const { roll, rollMax, rollNext } = hud
  const fill = roll.value >= rollMax.value ? 1 : rollNext.value
  return (
    <Cell kind="of-roll" label={labels.roll} name={say('cell.roll')} count={roll.value}>
      <RollGlyph fill={fill} />
    </Cell>
  )
}

/** 전투장의 뜨임 줄. 회차에서는 상태 줄이 함께 보인다 */
function Tempers({ hud }: { hud: Hud }) {
  const packed = hud.tempers.value
  if (packed === '') return null
  return (
    <div class="tempers">
      {packed.split(',').map((each) => {
        const [kind, stage, left] = each.split(':')
        return (
          // 단계가 오르면 다시 그려 새로 새겨진 것을 알린다
          <span
            key={`${kind}${stage}`}
            class="temper"
            style={{ '--fill': Math.min(Number(left) / hud.temperSeconds, 1) }}
          >
            {TEMPER_GLYPHS[kind]?.()}
            <u class="stage">
              {Array.from({ length: Number(stage) }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: 똑같은 눈금이다
                <i key={i} class="stage-mark" />
              ))}
            </u>
          </span>
        )
      })}
    </div>
  )
}
