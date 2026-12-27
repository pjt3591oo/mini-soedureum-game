// 무대와 화면에서 소리에 넘길 것을 뽑는다(06의 15절).
import type { GameAudio, Tap } from '../audio/audio.ts'
import type { SoundPlaces } from '../audio/soundscape.ts'
import type { Structure } from '../data/world/structures.ts'
import type { DeepReadonly } from '../shared/types.ts'
import { TAP_EVENT } from '../ui/tapSound.ts'

/** 타는 화로와 가마, 가로등의 자리 */
export function soundPlacesOf(structures: DeepReadonly<Structure[]>): SoundPlaces {
  const spots = (test: (each: DeepReadonly<Structure>) => boolean) =>
    structures.filter(test).map(({ x, z }) => ({ x, z }))
  return {
    fires: spots(
      ({ kind, state }) => kind === 'brazier' || (kind === 'charKiln' && state === 'lit'),
    ),
    lamps: spots(({ kind }) => kind === 'lamp'),
  }
}

const TAPS: readonly Tap[] = ['move', 'pick', 'back']
/** sim의 사건이 제 소리를 내는 단추 */
const QUIET = ['none', 'wear', 'engrave']

/**
 * 어느 화면이든 단추를 옮기고 누르고 닫는 소리를 낸다. 화면마다 부르지 않아도 된다.
 * 다른 소리가 어울리는 단추는 `data-tap`에 `back`(취소)을 적는다. 소리가 따로 있는 단추는 `none`이다.
 * `wear`(장비를 걸침)와 `engrave`(문양)도 여기서는 울리지 않는다. 받아들여지면 `gearWorn`, `engraved`가 낸다
 */
export function listenTaps(
  ui: HTMLElement,
  isMenu: () => boolean,
  tap: GameAudio['tap'],
  /** 화면을 닫는 키. 설정에서 바뀐다 */
  backCodes: () => readonly string[],
): void {
  let byKey = false
  const buttonOf = (target: EventTarget | null) =>
    target instanceof Element
      ? target.closest<HTMLElement>('button, [role="button"], [data-tap]')
      : null
  window.addEventListener(
    'keydown',
    ({ code, repeat }) => {
      byKey = true
      if (!repeat && isMenu() && backCodes().includes(code)) tap('back')
    },
    true,
  )
  window.addEventListener(
    'pointerdown',
    () => {
      byKey = false
    },
    true,
  )
  ui.addEventListener('focusin', ({ target, relatedTarget }) => {
    // 화면이 열리며 잡힌 첫 포커스와, 누르며 옮겨 온 포커스는 옮긴 것이 아니다
    const from = relatedTarget instanceof Node && ui.contains(relatedTarget)
    if (byKey && from && isMenu() && buttonOf(target)) tap('move')
  })
  // 끌어 놓기나 길게 누르기처럼 단추의 click이 아닌 일은 화면이 직접 알린다
  window.addEventListener(TAP_EVENT, (event) => {
    const kind = TAPS.find((each) => each === (event as CustomEvent).detail)
    if (kind && isMenu()) tap(kind)
  })
  // 화면이 바뀌기 전에 듣는다
  ui.addEventListener(
    'click',
    ({ target }) => {
      const button = buttonOf(target)
      if (!button || button.matches(':disabled, [aria-disabled="true"]')) return
      const kind = button.dataset.tap
      if (kind && QUIET.includes(kind)) return
      tap(TAPS.find((each) => each === kind) ?? 'pick')
    },
    true,
  )
}
