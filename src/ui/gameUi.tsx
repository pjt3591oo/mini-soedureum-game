// 계기와 화면(01의 17절). 무엇을 띄울지는 app이 정하고, 여기서는 고른 것을 app에 알리기만 한다.
import type { ReadonlySignal } from '@preact/signals'
import type { ComponentType } from 'preact'
import { useState } from 'preact/hooks'
import { STRINGS_KO, type StringKey } from '../data/strings.ko.ts'
import type { OpenJobStage } from '../shared/jobStage.ts'
import type { Hud } from './bridge.ts'
import { EndingPrompt } from './ending/endingScreens.tsx'
import { HudLayer } from './hud.tsx'
import { ColorAidFilter } from './hudDetail.tsx'
import { JobScreen } from './jobScreen.tsx'
import { LoadoutNow, type LoadoutProps, LoadoutScreen } from './loadout.tsx'
import { Menu } from './menu.tsx'
import { BlockLine, LevelUpLine, OfferLine, PondHudLayer, UseLine } from './pondHud.tsx'
import {
  Cover,
  isPondScreen,
  PondScreens,
  PondTitleMenu,
  type PondUi,
  SaveNoteLine,
} from './pondUi.tsx'
import { OptionsLayer } from './settings/optionsLayer.tsx'
import type { OptionsUi } from './settings/settingsTypes.ts'
import { useContentFit } from './settings/useScreenFit.ts'
import { SoundControl, type SoundControlProps } from './soundControl.tsx'
import { format, type KeyLabels } from './text.tsx'
import './frame.css'
import './ui.css'
import { WhereTo } from './whereTo.tsx'
import './pause.css'

/**
 * `none`은 싸우는 중이고, `waiting`은 싸우다가 땅을 기다리는 것이다. 나머지는 모두 sim이 멈춘 화면이다.
 * `inventory`부터는 못골에만 있다. `ritual`은 쐐기를 박은 뒤, `ending`은 먼동종을 친 뒤 도면으로 물러난 것이다
 */
export type Screen =
  | 'title'
  | 'loading'
  | 'none'
  | 'waiting'
  | 'pause'
  | 'dead'
  | 'lost'
  | 'inventory'
  | 'choice'
  | 'plate'
  | 'npc'
  | 'clear'
  | 'ending'
  | 'ritual'
  | 'echoClear'
  | 'delve'
  | 'delveResult'
  | 'quests'
  | 'blessing'

export interface GameUiProps extends LoadoutProps {
  hud: Hud
  screen: ReadonlySignal<Screen>
  imeNotice: ReadonlySignal<boolean>
  /** 그래픽 연결이 오래 돌아오지 않는다 */
  contextLate: ReadonlySignal<boolean>
  fullscreen: ReadonlySignal<boolean>
  options: OptionsUi
  sound: SoundControlProps['sound']
  MiniMap: ComponentType
  GuideLights: ComponentType
  HitNumbers: ComponentType
  /** 곁에 온 마을 사람의 이름표 */
  NpcTags?: ComponentType
  /** 바닥 장비의 이름표와 몰아치기의 계기 */
  LootTags?: ComponentType
  Spree?: ComponentType
  /** 직업 고르기의 장면을 연다 */
  openJobs?: OpenJobStage
  keyLabels: KeyLabels
  /** 못골이 아니라 전투장이면 null이다 */
  pond: PondUi | null
  /** 일시 정지에서 계속으로 돌아가는 키 */
  backCodes: readonly string[]
  onStart(): void
  onResume(): void
  onRevive(): void
  onFullscreen(): void
  onSound: SoundControlProps['onChange']
  onTitle(): void
  onReload(): void
}

const text = (key: StringKey) => STRINGS_KO[key].text

export function GameUi(props: GameUiProps) {
  const screen = props.screen.value
  const { pond, hud, keyLabels, options, MiniMap, GuideLights, HitNumbers, NpcTags } = props
  const { LootTags, Spree } = props
  const covered = options.panel.value !== 'none'
  return (
    <>
      {screen !== 'title' && screen !== 'loading' && (
        <>
          {pond?.ending.value && <i class="hush" />}
          <GuideLights />
          {LootTags && <LootTags />}
          {NpcTags && <NpcTags />}
          <HudLayer hud={hud} labels={keyLabels} pond={pond ?? undefined}>
            {pond && <UseLine hud={pond.hud} labels={keyLabels} />}
            {pond && <BlockLine hud={pond.hud} />}
            {pond && <OfferLine hud={pond.hud} labels={keyLabels} />}
            {pond && <LevelUpLine hud={pond.hud} labels={keyLabels} growth={pond.growth} />}
          </HudLayer>
          {pond && <PondHudLayer hud={pond.hud} labels={keyLabels} growth={pond.growth} />}
          <div class="hud map-hud">
            <MiniMap />
            {Spree && <Spree />}
          </div>
          <HitNumbers />
          <ColorAidFilter values={options.values} />
        </>
      )}
      {pond && <Cover pond={pond} />}
      {pond?.ending.value && (screen === 'none' || screen === 'waiting') && (
        <EndingPrompt step={pond.ending.value} labels={keyLabels} />
      )}
      {props.imeNotice.value && <p class="notice plate">{text('ui.imeNotice')}</p>}
      {covered && <OptionsLayer options={options} labels={keyLabels} />}
      {!covered && (screen === 'title' || screen === 'loading') && (
        <TitleScreen {...props} loading={screen === 'loading'} />
      )}
      {!covered && screen === 'pause' && <PauseScreen {...props} />}
      {screen === 'dead' && !pond && <DeadScreen {...props} />}
      {pond && isPondScreen(screen) && <PondScreens {...props} pond={pond} screen={screen} />}
      {screen === 'lost' && <LostScreen {...props} />}
    </>
  )
}

/** 월드를 만들기 전에 먼저 그리는 화면. 제목 화면과 글의 자리가 같다 */
export function OpeningScreen() {
  return (
    <main class="screen title solid">
      <h1>{text('ui.title')}</h1>
      <p class="subtitle">{text('ui.subtitle')}</p>
      <p class="goal">{text('ui.goal')}</p>
      <p class="menu loading">{text('ui.loading')}</p>
    </main>
  )
}

function TitleScreen({
  loading,
  fullscreen,
  keyLabels,
  backCodes,
  loadout,
  onLoadout,
  pond,
  onStart,
  onFullscreen,
  onTitle,
  options,
  openJobs,
}: GameUiProps & { loading: boolean }) {
  const fit = useContentFit()
  const [picking, pick] = useState(false)
  if (picking && pond && !loading) {
    return (
      <JobScreen
        erases={pond.save !== null}
        backCodes={backCodes}
        openStage={openJobs}
        onGo={pond.onNew}
        onBack={() => pick(false)}
      />
    )
  }
  // 전투장은 제목에서 '연습장'으로 들어온다. 고르는 화면이 곧 첫 화면이다
  if (!pond && !loading) {
    return (
      <LoadoutScreen
        loadout={loadout}
        onLoadout={onLoadout}
        go={text('ui.startWith')}
        onGo={onStart}
        onBack={onTitle}
        backCodes={backCodes}
        note={text('ui.practiceNote')}
      />
    )
  }
  const full = text(fullscreen.value ? 'ui.windowed' : 'ui.fullscreen')
  return (
    <main class="screen title" ref={fit}>
      <h1>{text('ui.title')}</h1>
      <p class="subtitle">{text('ui.subtitle')}</p>
      <p class="goal">{text('ui.goal')}</p>
      {loading || !pond ? (
        <p class="menu loading">{text('ui.loading')}</p>
      ) : (
        <PondTitleMenu
          pond={pond}
          last={[
            { label: text('ui.settings'), onSelect: () => options.open('settings') },
            { label: full, onSelect: onFullscreen },
          ]}
          onStart={onStart}
          onPickJob={() => pick(true)}
        />
      )}
      <Controls labels={keyLabels} world={pond !== null} />
      <SmallViewport />
      <p class="small">{text('ui.photosensitive')}</p>
    </main>
  )
}

function PauseScreen({
  pond,
  fullscreen,
  sound,
  keyLabels,
  backCodes,
  onResume,
  onFullscreen,
  onSound,
  onTitle,
  options,
}: GameUiProps) {
  const fit = useContentFit()
  return (
    <main class="screen paused" ref={fit}>
      <div class="pause-side">
        <h2>{text('ui.paused')}</h2>
        <Menu
          items={[
            { label: text('ui.resume'), onSelect: onResume },
            { label: text('ui.settings'), onSelect: () => options.open('settings') },
            {
              label: text(fullscreen.value ? 'ui.windowed' : 'ui.fullscreen'),
              onSelect: onFullscreen,
            },
            { label: text('ui.toTitle'), onSelect: onTitle },
          ]}
          onBack={onResume}
          backCodes={backCodes}
        >
          {pond && pond.hud.delve.value === null && <WhereTo pond={pond} />}
          <SoundControl brief sound={sound} onChange={onSound} />
        </Menu>
        {pond && <SaveNoteLine note={pond.saveNote.value} />}
      </div>
      <Controls labels={keyLabels} world={pond !== null} />
      <SmallViewport />
    </main>
  )
}

function DeadScreen({ hud, loadout, onLoadout, backCodes, onRevive, onTitle }: GameUiProps) {
  const [choosing, choose] = useState(false)
  if (choosing) {
    return (
      <LoadoutScreen
        loadout={loadout}
        onLoadout={onLoadout}
        go={text('ui.reviveWith')}
        onGo={onRevive}
        onBack={() => choose(false)}
        backCodes={backCodes}
      />
    )
  }
  return (
    <main class="screen">
      <h2>{text('ui.died')}</h2>
      {hud.wave.value > 0 && <p>{format('ui.runSummary', hud.wave.value, hud.kills.value)}</p>}
      <p>{text('ui.reviveAt')}</p>
      <Menu
        guarded
        items={[
          { label: text('ui.revive'), onSelect: onRevive },
          { label: text('ui.loadout'), onSelect: () => choose(true) },
          { label: text('ui.toTitle'), onSelect: onTitle },
        ]}
        above={<LoadoutNow loadout={loadout} />}
      />
    </main>
  )
}

function LostScreen({ contextLate, onReload }: GameUiProps) {
  return (
    <main class="screen">
      <h2>{text('error.contextLost')}</h2>
      <p>{text(contextLate.value ? 'error.contextLate' : 'error.contextWait')}</p>
      <Menu items={[{ label: text('error.reload'), onSelect: onReload }]} />
    </main>
  )
}

/** 표시 영역이 작으면 전체 화면을 권한다(01의 17.4절). 조작을 막지 않는 한 줄이다 */
function SmallViewport() {
  if (window.innerWidth >= 1280 && window.innerHeight >= 720) return null
  return <p class="small">{text('ui.smallViewport')}</p>
}

interface Control {
  keys: readonly string[]
  label: StringKey
  /** 못골에서 달라지는 말 */
  world?: StringKey
  worldKeys?: readonly string[]
}
const CONTROLS: readonly Control[] = [
  { keys: ['moveUp', 'moveLeft', 'moveDown', 'moveRight'], label: 'control.move' },
  { keys: ['aim'], label: 'control.aim' },
  { keys: ['light'], label: 'control.light' },
  { keys: ['heavy'], label: 'control.heavy' },
  { keys: ['roll'], label: 'control.roll' },
  { keys: ['use'], label: 'control.use', world: 'control.useWorld' },
  {
    ...{ keys: ['skill0', 'skill1'], label: 'control.skill' },
    ...{ worldKeys: ['skill0', 'skill1', 'skill2', 'skill3'], world: 'control.skillWorld' },
  },
  { keys: ['flask'], label: 'control.flask' },
  { keys: ['escape', 'pause'], label: 'control.pause' },
]
/** 전투장에는 없는 것 */
const WORLD_ONLY: readonly Control[] = [
  { keys: ['quick0', 'quick1', 'quick2', 'quick3'], label: 'control.quick' },
  { keys: ['bag'], label: 'control.bag' },
  { keys: ['tabAttributes', 'tabSkills', 'tabEngravings', 'map'], label: 'control.tabs' },
  { keys: ['lootFilter'], label: 'control.lootFilter' },
]

function Controls({ labels, world }: { labels: KeyLabels; world: boolean }) {
  return (
    <dl class="controls plate">
      {(world ? [...CONTROLS.slice(0, -1), ...WORLD_ONLY, ...CONTROLS.slice(-1)] : CONTROLS).map(
        (each) => (
          <div key={each.label}>
            <dt>
              {((world && each.worldKeys) || each.keys).map((id) => (
                <kbd key={id}>{labels[id]}</kbd>
              ))}
            </dt>
            <dd>{text((world && each.world) || each.label)}</dd>
          </div>
        ),
      )}
    </dl>
  )
}
