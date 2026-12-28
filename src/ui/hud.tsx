// 싸우는 동안의 계기(04의 14.2절 배치). 마우스와 포커스를 받지 않는다.
import type { ComponentChildren } from 'preact'
import { STRINGS_KO, type StringKey } from '../data/strings.ko.ts'
import type { Hud, PromptKind } from './bridge.ts'
import { Deck } from './deck.tsx'
import type { GrowthHud } from './growthBridge.ts'
import { GrowthLineNow } from './growthHud.tsx'
import type { PondHud } from './pondBridge.ts'
import { AimedFoe, PondTop } from './pondHud.tsx'
import { format, KeyedText, type KeyLabels } from './text.tsx'

const PROMPTS = {
  quench: 'hud.quench',
  execute: 'hud.execute',
  perfect: 'hud.perfectQuench',
} as const satisfies Record<Exclude<PromptKind, 'none'>, StringKey>
const text = (key: StringKey) => STRINGS_KO[key].text

interface LayerProps {
  hud: Hud
  labels: KeyLabels
}
interface HudLayerProps extends LayerProps {
  /** 발밑 가운데에 더 놓을 줄. 담금 안내의 아래, 한 줄 안내의 위다 */
  children?: ComponentChildren
  /** 회차의 계기. 전투장에는 없다 */
  pond?: { hud: PondHud; growth: GrowthHud }
}

/** 묶음마다 제가 읽은 시그널이 바뀔 때만 다시 그린다 */
export function HudLayer({ hud, labels, children, pond }: HudLayerProps) {
  return (
    <div class="hud">
      <Hurt hud={hud} />
      <Offscreen hud={hud} />
      <div class="topline">
        {pond ? <PondTop foe={hud} {...pond} /> : <AimedFoe foe={hud} />}
        <Wave hud={hud} />
      </div>
      <div class="foot">
        <Prompt hud={hud} labels={labels} />
        {children}
        {pond && <GrowthLineNow hud={pond.growth} labels={labels} />}
        <Hint hud={hud} labels={labels} />
      </div>
      <Deck hud={hud} labels={labels} pond={pond} />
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
    <p class="wave plate">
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
