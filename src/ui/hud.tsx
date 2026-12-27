// 싸우는 동안의 계기(04의 14.2절 배치). 마우스와 포커스를 받지 않는다.
import type { ComponentChildren } from 'preact'
import { BASE_RULES } from '../data/rules.ts'
import { STRINGS_KO, type StringKey } from '../data/strings.ko.ts'
import type { Hud, PromptKind } from './bridge.ts'
import type { GrowthHud } from './growthBridge.ts'
import { Barrier, EffectsRow, GrowthLineNow, QuickRow } from './growthHud.tsx'
import { FlaskGlyph, HeatGlyph, LifeGlyph, RollGlyph, TEMPER_GLYPHS } from './icons.tsx'
import { SkillCells } from './skillCells.tsx'
import { format, KeyedText, type KeyLabels } from './text.tsx'

/** 열색이 바뀌는 자리 */
const TICKS = [25, 50, 75]
const PROMPTS = {
  quench: 'hud.quench',
  execute: 'hud.execute',
  perfect: 'hud.perfectQuench',
} as const satisfies Record<Exclude<PromptKind, 'none'>, StringKey>
/** 달군 형이 쓰는 열기. 눈금이 떨어질 자리를 미리 알린다 */
const HEATED_COST = BASE_RULES.heatedCost / 10
const text = (key: StringKey) => STRINGS_KO[key].text

interface LayerProps {
  hud: Hud
  labels: KeyLabels
}
interface HudLayerProps extends LayerProps {
  /** 발밑 가운데에 더 놓을 줄. 담금 안내의 아래, 한 줄 안내의 위다 */
  children?: ComponentChildren
  /** 회차의 상태 줄과 빠른 칸. 전투장에는 없다 */
  growth?: GrowthHud
}

/** 묶음마다 제가 읽은 시그널이 바뀔 때만 다시 그린다 */
export function HudLayer({ hud, labels, children, growth }: HudLayerProps) {
  return (
    <div class="hud">
      <Hurt hud={hud} />
      <Offscreen hud={hud} />
      <Wave hud={hud} />
      <div class="vitals">
        {growth?.on.value ? <EffectsRow hud={growth} /> : <Tempers hud={hud} />}
        <Boil hud={hud} />
        <Heat hud={hud} />
        <Health hud={hud} growth={growth} />
        <Stock hud={hud} labels={labels} />
      </div>
      <div class="foot">
        <Prompt hud={hud} labels={labels} />
        {children}
        {growth && <GrowthLineNow hud={growth} labels={labels} />}
        <Hint hud={hud} labels={labels} />
      </div>
      {growth && <QuickRow hud={growth} labels={labels} />}
      <SkillCells hud={hud} labels={labels} growth={growth} />
    </div>
  )
}

/** 맞은 쪽의 화면 가장자리가 잠깐 붉다 */
function Hurt({ hud }: { hud: Hud }) {
  if (hud.hurt.value === 0) return null
  const { x, y } = hud.hurtFrom
  return (
    <em key={hud.hurt.value} class="hurt" style={{ '--x': `${x.value}%`, '--y': `${y.value}%` }} />
  )
}

/** 화면 밖의 적이 있는 쪽. 남은 적을 찾아 헤매지 않게 한다 */
function Offscreen({ hud }: { hud: Hud }) {
  const packed = hud.offscreen.value
  if (packed === '') return null
  return (
    <>
      {packed.split(',').map((each, i) => {
        const [x, y, angle] = each.split(':')
        const style = { '--x': `${x}%`, '--y': `${y}%`, '--turn': `${angle}deg` }
        // biome-ignore lint/suspicious/noArrayIndexKey: 가까운 순서가 곧 이름이다
        return <i key={i} class="offscreen" style={style} />
      })}
    </>
  )
}

function Wave({ hud }: { hud: Hud }) {
  const { wave, waveOf, waveLeft, waveRest, kills } = hud
  if (wave.value === 0) return null
  return (
    <p class="wave plate cut">
      <b>
        {waveOf.value > 0
          ? format('hud.altarWave', wave.value, waveOf.value)
          : format('hud.wave', wave.value)}
      </b>
      <span>
        {waveRest.value === null
          ? format('hud.waveLeft', waveLeft.value)
          : format('hud.waveNext', waveRest.value)}
      </span>
      {waveOf.value === 0 && <span>{format('hud.kills', kills.value)}</span>}
    </p>
  )
}

/** 달궈지는 쇠막대. 왼쪽 끝부터 벌겋게 타올라, 끝날의 흰 선이 지금의 열기다 */
function Heat({ hud }: { hud: Hud }) {
  const heat = hud.heat.value
  return (
    <div class={`row heat ${hud.band.value}`}>
      <HeatGlyph />
      <div class="iron" style={{ '--fill': clamp01(heat / 100) }}>
        <div class="bar">
          <i class="hot" />
        </div>
        {TICKS.map((at) => (
          <u key={at} class={heat >= at ? 'tick reached' : 'tick'} style={{ '--at': at / 100 }} />
        ))}
        {hud.heatedReady.value && (
          <s
            class="drop"
            style={{ '--at': clamp01((heat - HEATED_COST) / 100) }}
            aria-hidden="true"
          />
        )}
        {heat > 0 && <b class="tip" />}
        {hud.lowHeat.value > 0 && <em key={hud.lowHeat.value} class="denied" />}
      </div>
      <span class="amount">{Math.floor(heat)}</span>
    </div>
  )
}

function Boil({ hud }: { hud: Hud }) {
  const left = hud.boilLeft.value
  if (left === null) return null
  return (
    <div class={hud.boilHeld.value ? 'boil held' : 'boil'}>
      <i style={{ '--fill': clamp01(left / hud.boilSeconds) }} />
    </div>
  )
}

function Health({ hud, growth }: { hud: Hud; growth?: GrowthHud }) {
  const share = clamp01(hud.health.value / hud.healthMax.value)
  return (
    <div class={share <= 0.35 ? 'row life low' : 'row life'}>
      <LifeGlyph />
      <div class="gauge cut">
        {/* 잃은 만큼이 잠깐 남았다가 따라 줄어든다 */}
        <em class="lost" style={{ '--fill': share }} />
        <i class="left" style={{ '--fill': share }} />
        {growth && <Barrier hud={growth} />}
      </div>
      <span class="amount">
        {hud.health.value} / {hud.healthMax.value}
      </span>
    </div>
  )
}

function Stock({ hud, labels }: LayerProps) {
  const { flask, flaskMax, roll, rollMax, rollNext } = hud
  return (
    <div class="stock">
      <span key={hud.flaskEmpty.value} class={hud.flaskEmpty.value > 0 ? 'cells shake' : 'cells'}>
        {cells(flaskMax.value).map((i) => (
          <FlaskGlyph key={i} full={i < flask.value} />
        ))}
        <kbd>{labels.flask}</kbd>
      </span>
      <span class="cells">
        {cells(rollMax.value).map((i) => (
          <RollGlyph key={i} fill={i < roll.value ? 1 : i === roll.value ? rollNext.value : 0} />
        ))}
        <kbd>{labels.roll}</kbd>
      </span>
    </div>
  )
}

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
            style={{ '--fill': clamp01(Number(left) / hud.temperSeconds) }}
          >
            {TEMPER_GLYPHS[kind]?.()}
            <u class="stage">
              {cells(Number(stage)).map((i) => (
                <i key={i} class="stage-mark" />
              ))}
            </u>
          </span>
        )
      })}
    </div>
  )
}

function Prompt({ hud, labels }: LayerProps) {
  const kind = hud.prompt.value
  if (kind === 'none') return null
  return (
    <p class={`prompt plate ${kind}`}>
      <kbd>{labels.use}</kbd>
      {text(PROMPTS[kind])}
    </p>
  )
}

function Hint({ hud, labels }: LayerProps) {
  const id = hud.hint.value
  if (id === null) return null
  return (
    <p key={id} class="hint plate">
      <KeyedText id={id} labels={labels} />
    </p>
  )
}

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1)
const cells = (count: number) => Array.from({ length: count }, (_, i) => i)
