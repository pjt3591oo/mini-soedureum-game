// 못골의 화면을 한데 잇는다. 제목, 계기, 가방, 방울 고르기, 쓰러짐, 결과. 무엇을 띄울지는 app이 정한다.

import type { ReadonlySignal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import type { JourneyRegionId } from '../data/journey.ts'
import { STRINGS_KO, type StringKey } from '../data/strings.ko.ts'
import { VILLAGE_BELL } from '../data/village.ts'
import type { DelveResult } from '../shared/delve.ts'
import type { EndlessData } from '../shared/goals.ts'
import type { GoodId } from '../shared/growthIds.ts'
import type { BossId, HeadId, NpcId, PoiId, RattleId } from '../shared/ids.ts'
import type { JobId } from '../shared/jobs.ts'
import type { DeepReadonly, EndingStep } from '../shared/types.ts'
import type { DelveOfferView } from '../sim/view.ts'
import { DelveResultScreen } from './delve/delveResult.tsx'
import { DelveScreen } from './delve/delveScreen.tsx'
import { EchoClearScreen, type EchoResult } from './echoClear.tsx'
import type { DrawingPlan } from './ending/drawing.ts'
import { ALL_BELLS } from './ending/drawingTime.ts'
import { type EndingResult, EndingScreen, RitualScreen } from './ending/endingScreens.tsx'
import { BlessingScreen } from './endless/blessingScreen.tsx'
import type { GrowthHud } from './growthBridge.ts'
import { Menu, type MenuItem } from './menu.tsx'
import { NpcScreen } from './npcScreen.tsx'
import { opened } from './openTabs.ts'
import { PlateScreen } from './plateScreen.tsx'
import type { PondHud } from './pondBridge.ts'
import type { PondSummary } from './pondResult.ts'
import { FallenScreen, PondClearScreen } from './pondResultScreens.tsx'
import { say, sayIfAny } from './pondStrings.ko.ts'
import { QuestsScreen } from './quests/questsScreen.tsx'
import { RattleChoiceScreen } from './rattleChoice.tsx'
import { format, type KeyLabels } from './text.tsx'
import { TidyScreen } from './tidy/tidyScreen.tsx'
import type { TidyProps } from './tidyTypes.ts'
import { WhereTo } from './whereTo.tsx'

/** 제목에 한 줄로 보일 저장 */
export interface SaveBrief {
  job: JobId
  /** 되살아날 곁종. 없으면 시작 못이다 */
  bell: PoiId | null
  level: number
  minutes: number
  /** 박은 쐐기 */
  wedges: number
  /** 엔딩을 봤으면 함께 운 곁종의 가장 큰 수. 아니면 null이다 */
  ending: number | null
  /** 되울림. 한 번도 울리지 않았으면 null이다 */
  echo: { tier: number; open: number } | null
}

const TROUBLES = {
  secondTab: 'ui.secondTab',
  prev: 'ui.savePrev',
  broken: 'ui.saveBroken',
  newer: 'ui.saveNewer',
  unavailable: 'ui.saveUnavailable',
} as const satisfies Record<string, StringKey>
export type SaveTrouble = keyof typeof TROUBLES

/** 제목으로 가면 어디까지 남는가. 숫자는 마지막 저장 뒤에 지난 초다 */
export type SaveNote = number | 'never' | 'off' | 'failed' | 'stopped'

export interface PondUi {
  hud: PondHud
  growth: GrowthHud
  save: SaveBrief | null
  trouble: SaveTrouble | null
  saveNote: ReadonlySignal<SaveNote>
  /** 정비 화면이 그릴 것 */
  tidy: ReadonlySignal<Omit<TidyProps, 'labels' | 'places' | 'onClose'> | null>
  offer: ReadonlySignal<readonly RattleId[]>
  /** 읽는 비문 */
  plate: ReadonlySignal<PoiId | null>
  /** 말을 건 마을 사람 */
  npc: ReadonlySignal<NpcId | null>
  fallen: ReadonlySignal<{
    bell: PoiId | null
    boss: BossId | null
    second: boolean
    scar: number
    head: HeadId
    /** 굴 안에서 쓰러졌다. 굴 밖에서 일어난다 */
    delve: boolean
  }>
  summary: ReadonlySignal<PondSummary | null>
  /** 엔딩의 지금 단계. 종이 백열에 닿기 전에는 null이다 */
  ending: ReadonlySignal<EndingStep | null>
  /** 물러난 도면. 엔딩과 쐐기 의식이 함께 쓴다 */
  drawing: ReadonlySignal<DrawingPlan | null>
  result: ReadonlySignal<EndingResult | null>
  /** 되울림의 한 단계를 마친 결과 */
  echoResult: ReadonlySignal<EchoResult | null>
  /** 굴의 입구가 내놓은 길 셋과 들어가지 못한 까닭, 굴에서 나온 결과 */
  delveOffer: ReadonlySignal<DelveOfferView | null>
  delveRefused: ReadonlySignal<string | null>
  delveResult: ReadonlySignal<DeepReadonly<DelveResult> | null>
  onDelve(pick: number, depth: number): void
  /** 입구 곁이면 고르는 화면을 다시 연다 */
  onDelveAgain(): void
  /** 바닥 없는 거푸집의 첫 층으로 내려간다 */
  onEndless(): void
  /** 덕을 고르고 다음 층으로 내려간다 */
  onBlessing(index: number): void
  /** 바닥 없는 거푸집을 그만두고 나간다 */
  onLeaveDelve(): void
  /** 고를 덕이 있는 층. 없으면 null이다 */
  endless(): DeepReadonly<EndlessData> | null
  canDelveAgain(): boolean
  /** 지킨 수레의 덤으로 방금 받은 것. 없으면 빈 배열이다 */
  gift: ReadonlySignal<readonly { good: GoodId; amount: number }[]>
  /** 땅을 기다리는 동안의 덮개. late는 잠깐 뒤에 서서히, now는 바로 덮는다. closing과 lift는 빠른 이동이 덮고 걷는 것이다 */
  cover: ReadonlySignal<'off' | 'late' | 'now' | 'closing' | 'lift'>
  backCodes: readonly string[]
  /** 그 직업으로 새 회차를 연다. 있던 저장은 첫 저장이 덮는다 */
  onNew(job: JobId): void
  onPractice(): void
  /** 엔딩 뒤에 저장된 데서 다시 연다 */
  onAgain(): void
  /** 엔딩 뒤에 저장된 데서 다시 열고 되울림 1단계를 울린다 */
  onEcho(): void
  /** 결과 화면에서 바로 다음 단계를 울린다 */
  onEchoNext(tier: number): void
  /** 갈 지역을 고른다 */
  onPick(region: JourneyRegionId): void
  onTake(id: RattleId): void
  /** 정비 화면의 장비 탭을 연다. 마을 사람의 화면에서 벼림과 보관함으로 넘어간다 */
  onGear(): void
}

const text = (key: StringKey) => STRINGS_KO[key].text

/** 제목의 단추들. 저장이 있으면 이어 하기가 먼저고, 새로 시작은 한 번 더 묻는다. 직업은 `onPickJob`의 화면에서 고른다 */
export function PondTitleMenu({
  pond,
  last,
  onStart,
  onPickJob,
}: {
  pond: PondUi
  last: readonly MenuItem[]
  onStart(): void
  onPickJob(): void
}) {
  const [asking, ask] = useState(false)
  const { save, trouble, backCodes, onPractice } = pond
  if (asking) {
    return (
      <Menu
        key="ask"
        // 되돌릴 수 없는 쪽에 포커스를 두지 않는다
        first={1}
        items={[
          { label: text('ui.newGameConfirm'), onSelect: onPickJob },
          { label: text('ui.back'), onSelect: () => ask(false) },
        ]}
        onBack={() => ask(false)}
        backCodes={backCodes}
        above={<p>{text('ui.newGameWarn')}</p>}
      />
    )
  }
  const items = [
    save
      ? { label: text('ui.continue'), onSelect: onStart }
      : { label: text('ui.newGame'), onSelect: onPickJob },
    ...(save ? [{ label: text('ui.newGame'), onSelect: () => ask(true) }] : []),
    { label: text('ui.practice'), onSelect: onPractice },
    ...last,
  ]
  return (
    <Menu
      key="menu"
      items={items}
      above={
        <>
          {trouble && <p class="trouble plate">{text(TROUBLES[trouble])}</p>}
          {save && <p class="small">{briefLine(save)}</p>}
          {save && save.ending !== null && (
            <p class="small ending-record">{say('ending.record', save.ending, ALL_BELLS)}</p>
          )}
          {save && save.ending !== null && (
            <p class="small ending-record">
              {save.echo
                ? say('ui.echoBrief', save.echo.tier, save.echo.open)
                : say('ui.echoReady')}
            </p>
          )}
        </>
      }
    />
  )
}

function briefLine({ job, bell, level, minutes, wedges }: SaveBrief): string {
  const at = `${say(job)} · ${(bell && sayIfAny(bell)) ?? say('poi.start')}`
  return wedges > 0
    ? format('ui.continueWedges', at, level, minutes, wedges)
    : format('ui.continueAt', at, level, minutes)
}

/** 일시 정지에서 제목으로 가기 전에 읽을 줄 */
export function SaveNoteLine({ note }: { note: SaveNote }) {
  return <p class="small">{noteText(note)}</p>
}
function noteText(note: SaveNote): string {
  if (note === 'never') return text('ui.savedNever')
  if (note === 'off') return text('ui.saveOff')
  if (note === 'failed') return text('ui.saveFailed')
  if (note === 'stopped') return say('hud.saveStopped')
  if (note < 5) return text('ui.savedNow')
  const ago = note < 60 ? format('ui.seconds', note) : format('ui.minutes', Math.floor(note / 60))
  return format('ui.savedAgo', ago)
}

export type PondScreen =
  | 'inventory'
  | 'choice'
  | 'plate'
  | 'npc'
  | 'dead'
  | 'clear'
  | 'ending'
  | 'ritual'
  | 'echoClear'
  | 'delve'
  | 'delveResult'
  | 'quests'
  | 'blessing'
export const isPondScreen = (screen: string): screen is PondScreen =>
  [
    'inventory',
    'choice',
    'plate',
    'npc',
    'dead',
    'clear',
    'ending',
    'ritual',
    'echoClear',
    'delve',
    'delveResult',
    'quests',
    'blessing',
  ].includes(screen)

/** 게임 위에 여는 화면. 닫으면 싸움으로 돌아간다 */
export function PondScreens({
  screen,
  pond,
  keyLabels,
  onResume,
  onRevive,
  onTitle,
}: {
  screen: PondScreen
  pond: PondUi
  keyLabels: KeyLabels
  onResume(): void
  onRevive(): void
  onTitle(): void
}): ComponentChildren {
  if (screen === 'dead') {
    return <FallenScreen {...pond.fallen.value} onRevive={onRevive} onTitle={onTitle} />
  }
  if (screen === 'choice') {
    return (
      <RattleChoiceScreen
        offer={pond.offer.value}
        backCodes={pond.backCodes}
        onTake={pond.onTake}
        onClose={onResume}
      />
    )
  }
  if (screen === 'delve') {
    const offer = pond.delveOffer.value
    return (
      offer && (
        <DelveScreen
          offer={offer}
          refused={pond.delveRefused.value}
          backCodes={pond.backCodes}
          onEnter={pond.onDelve}
          onEndless={pond.onEndless}
          onClose={onResume}
        />
      )
    )
  }
  if (screen === 'blessing') {
    const endless = pond.endless()
    return (
      endless && (
        <BlessingScreen
          endless={endless}
          backCodes={[...pond.backCodes, ...questCodes(pond)]}
          onTake={pond.onBlessing}
          onLeave={pond.onLeaveDelve}
          onClose={onResume}
        />
      )
    )
  }
  if (screen === 'delveResult') {
    const result = pond.delveResult.value
    return (
      result && (
        <DelveResultScreen
          result={result}
          onAgain={pond.canDelveAgain() ? pond.onDelveAgain : null}
          onStay={onResume}
        />
      )
    )
  }
  if (screen === 'plate') {
    const plate = pond.plate.value
    return plate && <PlateScreen plate={plate} backCodes={pond.backCodes} onClose={onResume} />
  }
  if (screen === 'clear') {
    const summary = pond.summary.value
    return summary && <PondClearScreen summary={summary} onStay={onResume} onTitle={onTitle} />
  }
  if (screen === 'echoClear') {
    const result = pond.echoResult.value
    return (
      result && (
        <EchoClearScreen
          result={result}
          onNext={pond.onEchoNext}
          onStay={onResume}
          onTitle={onTitle}
        />
      )
    )
  }
  const drawing = pond.drawing.value
  if (screen === 'ending') {
    const result = pond.result.value
    return (
      drawing &&
      result && (
        <EndingScreen
          plan={drawing}
          result={result}
          onEcho={pond.onEcho}
          onAgain={pond.onAgain}
          onTitle={onTitle}
        />
      )
    )
  }
  if (screen === 'ritual') return drawing && <RitualScreen plan={drawing} onClose={onResume} />
  const now = pond.tidy.value
  if (screen === 'quests') {
    return (
      now && (
        <QuestsScreen
          run={now.run}
          send={now.send}
          rejected={now.rejected}
          revision={now.revision}
          labels={keyLabels}
          backCodes={[...pond.backCodes, ...questCodes(pond)]}
          onClose={onResume}
        />
      )
    )
  }
  if (screen === 'npc') {
    const npc = pond.npc.value
    return (
      now &&
      npc && (
        <NpcScreen
          npc={npc}
          gift={pond.gift.value}
          run={now.run}
          trade={now.run.trade ?? null}
          progress={{
            wedges: now.run.wedgesDriven,
            pondDone: opened(now.run).forge,
            ended: pond.save !== null && pond.save.ending !== null,
            bellRung: now.run.bells.includes(VILLAGE_BELL),
          }}
          send={now.send}
          previewSheet={now.previewSheet}
          rejected={now.rejected}
          revision={now.revision}
          labels={keyLabels}
          backCodes={pond.backCodes}
          onForge={pond.onGear}
          onStash={pond.onGear}
          onClose={onResume}
        />
      )
    )
  }
  return (
    now && (
      <TidyScreen
        {...now}
        labels={keyLabels}
        places={
          pond.hud.regions.value.length > 0 ? <WhereTo pond={pond} /> : <GoalNow pond={pond} />
        }
        onClose={onResume}
      />
    )
  )
}

/** 연 키로 닫는다 */
const questCodes = (pond: PondUi) => [pond.tidy.value?.codes.quests ?? 'KeyG']

/** 지역을 고르기 전에는 할 일 한 줄이다 */
function GoalNow({ pond }: { pond: PondUi }) {
  const goal = pond.hud.goal.value
  return <p>{goal ? say(`goal.${goal}`) : say('records.goalNone')}</p>
}

/** 늘 붙어 있고 밝기만 바뀐다. 걷힐 때도 서서히 걷힌다 */
export function Cover({ pond }: { pond: PondUi }) {
  const now = pond.cover.value
  return (
    <div class={`cover ${now}`} aria-hidden={now === 'off' || now === 'lift'}>
      <p>{text('ui.loading')}</p>
    </div>
  )
}
