// 길잡이 빛(01의 14.8절, 04의 8.5절). 60 m 안의 아직 끝내지 않은 곳을 화면 가장자리의 달빛으로 알린다.
// 표식은 계기의 바깥 여백(40 px)에만 놓여 작은 지도와 겹치지 않는다. 화면에 비친 것은 모두 지금 갈 수 있는 곳이다.
import { type ReadonlySignal, signal } from '@preact/signals'
import { WEDGE_SOCKETS } from '../data/journey.ts'
import { VALLEY_LAYOUT } from '../data/world/valleyLayout.ts'
import type { PoiDef } from '../data/world/worldDef.ts'
import type { SimView } from '../sim/view.ts'
import { edgeMark, overDeck } from './bridge.ts'
import { eventSpot } from './delve/fieldHud.tsx'
import { lookOf } from './gear.ts'
import { say } from './pondStrings.ko.ts'
import './guideLights.css'

/** 이 안의 지점을 알린다(m) */
const SIGHT = 60
/** 한꺼번에 띄우는 수. 가까운 것이 먼저다 */
const MOST = 4
/** 앞의 표식에서 이만큼 떨어지지 않으면 겹치므로 뺀다(%) */
const APART = 4
/** 가장 먼 것의 진하기 */
const FAINTEST = 0.55

/** 떨어진 이름쇠와 벌은 멀어도, 담금강은 화면 바로 밖까지만 알린다(m). 다른 표식과 따로 센다 */
const LOOT = { sight: { named: 90, set: 90, quenchSteel: 24 }, most: 3 } as const
export type LootShape = keyof typeof LOOT.sight

export type GuideShape = LootShape | 'event' | 'bell' | 'main' | 'side' | 'wedge'
export interface GuideMark {
  shape: GuideShape
  /** 화면 가장자리의 자리(%) */
  x: number
  y: number
  /** 가리키는 쪽(°). 오른쪽이 0이고 시계 방향이다 */
  angle: number
  /** 진하기 0~1 */
  level: number
}

const shapeOf = ({ kind, main }: PoiDef): GuideShape =>
  kind === 'sideBell' ? 'bell' : main ? 'main' : 'side'

/** 닫힌 둑과 닫힌 문 너머가 아니다. 쐐기를 들면 다른 도편수 터의 문이 닫힌다 */
const isOpen = ({ id, behind }: PoiDef, { world }: SimView): boolean =>
  (!behind || world.banks[behind]) &&
  VALLEY_LAYOUT.gates.every((gate) => gate.yard !== id || world.gates[gate.id])

/** 가장자리에 띄울 것. 지도와 함께 쐐기문 종을 울린 뒤부터다. 싸움터가 정해진 동안에는 비운다 */
export function guideMarks(view: SimView, aspect: number, distance?: number): GuideMark[] {
  const { run, player, boss, ending } = view
  // 굴은 골짜기의 좌표와 겹친다. 안에서는 바깥의 것을 비추지 않는다
  if (!run || ending) return []
  const marks: GuideMark[] = []
  let most: number = LOOT.most
  const add = (shape: GuideShape, at: Readonly<{ x: number; z: number }>, level: number) => {
    const edge = edgeMark(at.x - player.x, at.z - player.z, aspect, distance)
    if (!edge || marks.length >= most) return
    // `edgeMark`가 안쪽으로 들인 자리를 가장자리까지 편다
    const [right, down] = [edge.x - 50, edge.y - 50]
    const share = 50 / Math.max(Math.abs(right), Math.abs(down))
    const x = Math.round((50 + right * share) * 2) / 2
    const y = Math.round((50 + down * share) * 2) / 2
    if (marks.some((each) => Math.hypot(each.x - x, each.y - y) < APART)) return
    marks.push({ shape, x, y, angle: edge.angle, level })
  }
  // 떨어진 것은 싸우는 동안에도, 굴 안에서도 알린다
  for (const { shape, at } of farLoot(view)) add(shape, at, shape === 'quenchSteel' ? 0.75 : 1)
  if (boss || run.delve) return marks
  most = marks.length + MOST
  // 들판의 사건은 다른 것보다 먼저다. 종을 울리기 전에도 알린다
  const happening = eventSpot(view)
  if (happening) add('event', happening, 1)
  if (run.altar || !run.bells.includes('poi.gateBell')) return marks
  const socket = run.wedge === 'none' ? undefined : WEDGE_SOCKETS[run.wedgesDriven]
  if (socket) add('wedge', socket, 1)
  VALLEY_LAYOUT.pois
    .map((poi) => ({ poi, far: Math.hypot(poi.at.x - player.x, poi.at.z - player.z) }))
    .filter(({ poi, far }) => far <= SIGHT && !run.done.includes(poi.id) && isOpen(poi, view))
    .sort((a, b) => a.far - b.far)
    .forEach(({ poi, far }) => {
      const level = 1 - (1 - FAINTEST) * (far / SIGHT)
      add(shapeOf(poi), poi.at, Math.round(level * 20) / 20)
    })
  return marks
}

/** 알릴 만한 장비. 드문 것부터, 가까운 것부터다 */
function farLoot({ drops, player }: SimView) {
  return drops
    .flatMap(({ alive, hidden, item, x, z }) => {
      if (!alive || hidden || !item) return []
      const shape = lookOf(item)
      if (shape !== 'named' && shape !== 'set' && shape !== 'quenchSteel') return []
      const far = Math.hypot(x - player.x, z - player.z)
      return far <= LOOT.sight[shape] ? [{ shape, far, at: { x, z } }] : []
    })
    .sort(
      (a, b) =>
        Number(a.shape === 'quenchSteel') - Number(b.shape === 'quenchSteel') || a.far - b.far,
    )
}

/** 24 px 칸의 모양. 쐐기는 끝이 오른쪽을 보고, 가리키는 쪽으로 돌린다 */
const SHAPES: Readonly<Record<GuideShape, string>> = {
  event: 'M22 12 L4 3.4 L7.4 12 L4 20.6 Z',
  bell: 'M10 4 A2 2 0 1 1 14 4 C17 5 17.6 8 18 12 L21 18 L3 18 L6 12 C6.4 8 7 5 10 4 Z M9.6 19.4 L14.4 19.4 A2.4 2.4 0 0 1 9.6 19.4 Z',
  main: 'M22 12 L4 3.4 L7.4 12 L4 20.6 Z',
  side: 'M12 1.8 L20 12 L12 22.2 L4 12 Z M12 7.4 L8.4 12 L12 16.6 L15.6 12 Z',
  wedge: 'M22 12 L4 3.4 L7.4 12 L4 20.6 Z',
  named: 'M22 12 L4 3.4 L7.4 12 L4 20.6 Z',
  set: 'M22 12 L4 3.4 L7.4 12 L4 20.6 Z',
  quenchSteel: 'M22 12 L4 3.4 L7.4 12 L4 20.6 Z',
}
const turns = (shape: GuideShape) => shape !== 'bell' && shape !== 'side'
const isLoot = (shape: GuideShape): shape is LootShape => Object.hasOwn(LOOT.sight, shape)

/** 이름이 놓이는 쪽. 가장자리를 따라 곁에 두어 다른 계기의 자리(40 px 안쪽)로 들어가지 않는다 */
export const besideOf = (x: number, y: number): 'left' | 'right' | 'above' | 'below' =>
  y <= 0 || y >= 100 ? (x > 50 ? 'left' : 'right') : y > 50 ? 'above' : 'below'

export interface GuideLights {
  /** 프레임마다 부른다 */
  update(view: SimView, aspect: number, distance?: number): void
  /** 지난 프레임에 띄운 것이 있다. 첫 안내가 읽는다 */
  shown(): boolean
  View(): preact.JSX.Element | null
}

export function createGuideLights(on: ReadonlySignal<boolean>): GuideLights {
  /** 표식을 이은 글이라, 달라질 때만 다시 그린다 */
  const packed = signal('[]')
  return {
    update(view, aspect, distance) {
      packed.value = on.value ? JSON.stringify(guideMarks(view, aspect, distance)) : '[]'
    },
    shown: () => packed.peek() !== '[]',
    View() {
      const marks: GuideMark[] = JSON.parse(packed.value)
      if (marks.length === 0) return null
      return (
        <div class="hud guide-lights" aria-hidden="true">
          {marks.map(({ shape, x, y, angle, level }, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: 가까운 순서가 곧 이름이다
              key={i}
              class={shape}
              style={{ '--x': `${x}%`, '--y': `${overDeck(x, y)}%`, '--level': level }}
            >
              <i />
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                style={turns(shape) ? { transform: `rotate(${angle}deg)` } : undefined}
              >
                <defs>
                  <linearGradient id="guide-metal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#c3cad0" />
                    <stop offset="0.48" stop-color="#8796ad" />
                    <stop offset="0.52" stop-color="#8796ad" />
                    <stop offset="1" stop-color="#3f4a5e" />
                  </linearGradient>
                </defs>
                <path fill-rule="evenodd" d={SHAPES[shape]} />
              </svg>
              {isLoot(shape) && (
                <small class={`tier-${shape} ${besideOf(x, y)}`}>{say(`tier.${shape}`)}</small>
              )}
            </div>
          ))}
        </div>
      )
    },
  }
}
