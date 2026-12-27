// 굴의 진행과 들판의 사건의 계기(04의 14.2절). 왼쪽 위에서 할 일의 자리를 쓴다. 넓은 면을 켜지 않는다.

import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { FieldEventGrade, FieldEventId } from '../../shared/delve.ts'
import type { SimEvent } from '../../shared/types.ts'
import type { SimView } from '../../sim/view.ts'
import { Art } from '../art.tsx'
import { say } from '../pondStrings.ko.ts'
import { clock, type DelveNow, endName, straightWay } from './delveNow.ts'
import './fieldHud.css'
import '../endless/endless.css'

export const eventArt = (id: FieldEventId) => (id === 'event.thief' ? 'enemy.scrapThief' : id)

/** 사건의 계기에 쓰는 값. 막대는 잘게 나눈 단이다 */
export interface EventNow {
  id: FieldEventId
  seconds: number
  left01: number
  /** 가는 쪽과 거리. 가까우면 빈 글이다 */
  way: string
  kills: number
  marks: readonly number[]
  cart01: number
  wave: number
  waves: number
}
export interface EventOver {
  id: FieldEventId
  won: boolean
  grade: FieldEventGrade
  kills: number
}

/** 사건이 지금 있는 자리. 도둑이면 도둑을 따른다 */
export function eventSpot({ run, enemies }: SimView): { x: number; z: number } | null {
  const now = run?.fieldEvent
  if (now?.stage !== 'run') return null
  const thief = now.thief && enemies[now.thief.index]
  return thief?.alive ? thief : now
}

export function eventNow(view: SimView): EventNow | null {
  const now = view.run?.fieldEvent
  const at = eventSpot(view)
  if (!now || !at) return null
  const { id, left, total, kills, marks, health01, wave, waves } = now
  return {
    ...{ id, kills, marks: [...marks], waves },
    wave: Math.max(wave, 1),
    seconds: Math.ceil(left / TICKS_PER_SEC),
    left01: Math.ceil((left / total) * 60) / 60,
    way: straightWay(at, view.player),
    cart01: Math.ceil(health01 * 50) / 50,
  }
}

/** 멀어져 그만둔 것은 알리지 않는다 */
export function eventOver(events: readonly SimEvent[]): EventOver | null {
  const ended = events.findLast((event) => event.type === 'fieldEventEnded')
  if (!ended || ended.outcome === 'left') return null
  const { event: id, outcome, grade, kills } = ended
  return { id, won: outcome === 'won', grade, kills }
}

export function EventPanel({ now, over }: { now: EventNow | null; over: EventOver | null }) {
  if (over) return <OverPanel {...over} />
  if (!now) return null
  const { id, seconds, left01, way, kills, marks, cart01, wave, waves } = now
  const [angle, far] = way.split(':')
  const next = marks.find((mark) => mark > kills)
  return (
    <div class="field-event plate" key={id}>
      <Art id={eventArt(id)} />
      <div>
        <p class="name">
          <b>{say(id)}</b>
          <span class={seconds <= 10 ? 'soon' : undefined}>{clock(seconds)}</span>
        </p>
        <p class="do">
          {say(`${id}.do`)}
          {way !== '' && (
            <span class="goal-way">
              <i style={{ '--turn': `${angle}deg` }} />
              {say('hud.far', far)}
            </span>
          )}
        </p>
        {id === 'event.siege' && (
          <p class="count">
            {say('event.wave', wave, waves)}
            <span class="cart fr-gauge" role="img" aria-label={say('event.cart')}>
              <i style={{ '--fill': cart01 }} />
            </span>
          </p>
        )}
        {id === 'event.surge' && (
          <p class="count">
            {say('event.kills', kills)}
            <span class="marks">
              {marks.map((mark) => (
                <i key={mark} class={kills >= mark ? 'on' : undefined} />
              ))}
            </span>
            <small>
              {next === undefined ? say('event.topMark') : say('event.nextMark', next - kills)}
            </small>
          </p>
        )}
        <div class="time">
          <i style={{ '--fill': left01 }} />
        </div>
      </div>
    </div>
  )
}

function OverPanel({ id, won, grade, kills }: EventOver) {
  return (
    <div class={`field-event over plate ${won ? 'won' : 'lost'}`} key={`${id}.over`}>
      <Art id={eventArt(id)} />
      <div>
        <p class="name">
          <b>{say(id)}</b>
        </p>
        <p class="do">{say(`${id}.${won ? 'won' : 'lost'}`)}</p>
        {id === 'event.surge' && (
          <p class="count">
            {say('event.kills', kills)}
            <span class="marks">
              {[1, 2, 3].map((each) => (
                <i key={each} class={grade >= each ? 'on' : undefined} />
              ))}
            </span>
            <small>{say(`event.grade${grade}`)}</small>
          </p>
        )}
      </div>
    </div>
  )
}

const TASKS = {
  toRoom: 'delve.toRoom',
  toDoor: 'delve.toDoor',
  toLast: 'delve.toLast',
  toChest: 'delve.toChest',
  toPick: 'endless.toPick',
  toExit: 'delve.toExit',
} as const

export function DelvePanel({
  now,
  way,
  pickKey,
}: {
  now: DelveNow
  way: string
  /** 덕을 고르는 화면을 여는 키 */
  pickKey?: string
}) {
  const { level, hard, help, end, rooms, task, left, seconds, par, won, endless } = now
  const [angle, far] = way.split(':')
  const isLate = !won && seconds >= par
  return (
    <div class="delve-panel plate">
      <p class="name">
        <b>{say(endless ? 'endless.name' : 'delve.title')}</b>
        <span>{say('delve.foeLevel', level)}</span>
      </p>
      {endless && (
        <p class="floor">
          <b>{say('endless.floor', endless.floor)}</b>
          <span class={endless.bossIn === 0 ? 'boss-next' : undefined}>
            {endless.bossIn === 0
              ? say('endless.bossFloor')
              : say('endless.bossIn', endless.bossIn)}
          </span>
          {endless.best > 0 && <span>{say('endless.bestNow', endless.best)}</span>}
        </p>
      )}
      <ol class="pips">
        {rooms.map((state, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: 방은 차례가 곧 이름이다
            key={i}
            class={`${state}${i === rooms.length - 1 ? ' last' : ''}`}
          />
        ))}
      </ol>
      <p class={task === 'toPick' ? 'do boon-go' : 'do'}>
        {task === 'toPick' && <kbd>{pickKey}</kbd>}
        {task === 'fight' ? say('delve.foesLeft', left) : say(TASKS[task])}
        {way !== '' && (
          <span class="goal-way">
            <i style={{ '--turn': `${angle}deg` }} />
            {say('hud.far', far)}
          </span>
        )}
      </p>
      {rooms[rooms.length - 1] === 'fight' && <p class="end">{say(endName(end))}</p>}
      {!endless && (
        <p class={`par${isLate ? ' late' : ''}`}>
          <Art id="delve.haste" />
          <span>
            {clock(seconds)} / {clock(par)}
          </span>
          <span class="par-bar">
            <i style={{ '--fill': Math.max(0, Math.ceil((1 - seconds / par) * 100) / 100) }} />
          </span>
        </p>
      )}
      <p class="conds">
        <span class="hard">
          <Art id={hard} />
          {say(hard)}
        </span>
        {!endless && (
          <span class="help">
            <Art id={help} />
            {say(help)}
          </span>
        )}
      </p>
      {endless && endless.blessings.length > 0 && (
        <ul class="boon-strip">
          {endless.blessings.map(({ id, stack }) => (
            <li key={id}>
              <Art id={id} />
              {stack > 1 && <b>{stack}</b>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
