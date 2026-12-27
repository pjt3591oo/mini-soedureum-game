// 도편수의 계기(04의 14.2절 8·9번)와 고비를 넘길 때의 두 줄. 이름은 제목 서체로 한 번만 적는다.
import './bossHud.css'
import type { PondHud } from './pondBridge.ts'
import { LockGlyph } from './pondIcons.tsx'
import { say, sayIfAny } from './pondStrings.ko.ts'

interface HudProps {
  hud: PondHud
}

export function BossGauge({ hud }: HudProps) {
  const boss = hud.boss.value
  if (boss === null) return null
  const scar = hud.bossScar.value
  return (
    <div class="boss">
      <p class="boss-name plate">
        <b>{sayIfAny(boss)}</b>
        {/* 거듭 쓰러져 약해졌다. 까닭 없이 막대가 줄어 있지 않게 적는다 */}
        {scar > 0 && <span>{say('boss.scar', scar)}</span>}
      </p>
      {hud.bellHeat.value !== null ? (
        <BellHeat hud={hud} />
      ) : (
        <>
          <div class="boss-life cut">
            <i style={{ '--fill': hud.bossHealth.value }} />
            {/* 막이 바뀌는 절반. 지나면 지운다 */}
            {hud.bossPhase.value === 0 && <b />}
          </div>
          <BossPlates hud={hud} />
        </>
      )}
      <BossTimer hud={hud} />
      {hud.ringer.value && (
        <p class={`ringer-note plate ${hud.ringer.value}`}>
          {say(hud.ringer.value === 'ready' ? 'hud.ringerReady' : 'hud.ringerBells')}
        </p>
      )}
    </div>
  )
}

/** 종의 혀 2막. 생명 막대 자리에 열기 쇠자와 같은 평평한 쇠자로 뜬다(04의 14.2절 10번) */
function BellHeat({ hud }: HudProps) {
  return (
    <div class="bell-heat">
      <span class="plate">{say('boss.bell')}</span>
      <div class="iron" style={{ '--fill': hud.bellHeat.value ?? 0 }}>
        <div class="bar">
          <div class="hot" />
        </div>
        {BELL_TICKS.map((at) => (
          <i key={at} class="tick" style={{ '--at': at }} />
        ))}
      </div>
    </div>
  )
}
const BELL_TICKS = [0.25, 0.5, 0.75]

/** 칸은 셋이다(04의 14.2절 9번) */
const PLATES = ['left', 'middle', 'right']

/** 남은 외피판은 찬 칸, 깨진 판은 점선 윤곽이다 */
function BossPlates({ hud }: HudProps) {
  const left = hud.bossPlates.value
  // 다시 덮인 뒤 얼마 동안은 마지막 한 장이 깨지지 않는다
  const firm = hud.bossGuard.value > 0
  return (
    <div class="boss-plates">
      {PLATES.slice(0, hud.bossPlatesMax.value).map((place, i) => (
        <i key={place} class={i >= left ? 'broken' : i === 0 && firm ? 'firm' : ''} />
      ))}
    </div>
  )
}

/** 재바람은 차오르고, 주저앉은 시간은 줄어든다. 둘이 겹치면 열기를 잃는 쪽을 먼저 알린다 */
function BossTimer({ hud }: HudProps) {
  const wind = hud.bossWind.value
  const groggy = hud.bossGroggy.value
  const stage = hud.bellows.value
  if (wind > 0) return <Timer kind="wind" label={say('boss.wind')} fill={wind} />
  if (groggy > 0) return <Timer kind="groggy" label={say('boss.groggy')} fill={groggy} />
  // 마지막 판만 남았는데 담가도 깨지지 않는 까닭을 적는다
  const guard = hud.bossGuard.value
  if (guard > 0 && hud.bossPlates.value === 1) {
    return <Timer kind="guard" label={say('boss.guard')} fill={guard} />
  }
  if (stage === null) return null
  // 모으는 바람은 차오르고, 부는 바람과 담글 틈은 줄어든다
  const passed = hud.bellows01.value
  const fill = stage === 'lead' ? passed : 1 - passed
  return <Timer key={stage} kind={stage} label={say(`bellows.${stage}`)} fill={fill} />
}

function Timer({ kind, label, fill }: { kind: string; label: string; fill: number }) {
  return (
    <div class={`boss-timer ${kind}`}>
      <span class="plate">
        {kind === 'blow' && <LockGlyph />}
        {label}
      </span>
      <div>
        <i style={{ '--fill': fill }} />
      </div>
    </div>
  )
}

/** 놀이를 멈추지 않고 위쪽에 잠깐 뜬다 */
export function PassageLine({ hud }: HudProps) {
  const passage = hud.passage.value
  const values = hud.passageValues.value
  if (passage === null) return null
  return (
    <div key={passage} class="passage plate">
      <b>{say(`passage.${passage}`, ...values)}</b>
      <span>{say(`passage.${passage}.next`, ...values)}</span>
    </div>
  )
}
