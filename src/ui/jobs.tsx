// 직업을 화면에 적을 때 쓰는 것: 지금 직업, 직업마다의 무기 이름과 그림, 초상과 문장, 견줌 막대.
// 장비의 이름과 그림은 저장이 아니라 지금 직업을 따른다. 부르는 곳이 많아 여기의 신호 하나로 알린다.
import { signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import type { HeadId } from '../shared/ids.ts'
import { DEFAULT_JOB, type JobId } from '../shared/jobs.ts'
import { Art, artOf } from './art.tsx'
import { HEAD_GLYPHS } from './icons.tsx'
import './jobs.css'
import { say } from './pondStrings.ko.ts'

/** 지금 하는 회차의 직업. pondGame이 맞춘다 */
export const jobNow = signal<JobId>(DEFAULT_JOB)
/** 직업이 생기기 전의 회차는 담금장이다 */
export const jobOf = (run: { readonly job?: JobId }): JobId => run.job ?? DEFAULT_JOB

export const headName = (head: HeadId, job = jobNow.value): string =>
  job === 'job.quencher' ? say(head) : say(`${job}.${head}`)
export const headEffect = (head: HeadId, job = jobNow.value): string =>
  job === 'job.quencher' ? say(`${head}.effect`) : say(`${job}.${head}.effect`)
/** 그 직업이 드는 무기의 그림 이름. 등급까지 붙인다 */
export const headArt = (head: HeadId, tier: string, job = jobNow.value): string =>
  job === 'job.quencher' ? `${head}.${tier}` : `${job}.${head}.${tier}`
export function headGlyph(head: HeadId, job = jobNow.value): ComponentChildren {
  const id = headArt(head, 'blackIron', job)
  return artOf(id) ? <Art id={id} class="glyph" /> : HEAD_GLYPHS[head]()
}

/** 이름은 둘레의 글이 알린다 */
export const JobEmblem = ({ job }: { job: JobId }) => (
  <Art id={`emblem.${job}`} class="job-emblem" />
)

/** 고르는 한 장. 고르기 화면과 바꾸기가 함께 쓴다 */
export const JobCard = ({
  job,
  chosen,
  note,
  onFocus,
  onClick,
}: {
  job: JobId
  chosen: boolean
  /** 이름 곁에 작게 적는 말 */
  note?: string
  onFocus?(): void
  onClick(event: MouseEvent & { currentTarget: HTMLElement }): void
}) => (
  <button type="button" class="job-card" aria-pressed={chosen} onFocus={onFocus} onClick={onClick}>
    <Art id={`portrait.${job}`} class="portrait" />
    <b>
      <JobEmblem job={job} />
      {say(job)}
      {note && <small>{note}</small>}
    </b>
    <span>{say(`${job}.line`)}</span>
    <JobBars job={job} />
  </button>
)

export const JOB_BARS = ['power', 'reach', 'speed', 'endure'] as const
/** 다섯 가운데 몇인가. 셈이 아니라 견주어 고르라고 적은 어림이다 */
const BARS: Readonly<Record<JobId, readonly [number, number, number, number]>> = {
  'job.quencher': [4, 2, 3, 3],
  'job.bellows': [3, 5, 3, 1],
  'job.chain': [4, 3, 1, 5],
  'job.edge': [3, 1, 5, 2],
}
const PIPS = [1, 2, 3, 4, 5]
export const JobBars = ({ job }: { job: JobId }) => (
  <dl class="job-bars">
    {JOB_BARS.map((bar, i) => (
      <div key={bar}>
        <dt>{say(`job.bar.${bar}`)}</dt>
        <dd>
          <span class="spoken">{BARS[job][i]}</span>
          {PIPS.map((pip) => (
            <i key={pip} class={pip <= BARS[job][i] ? 'on' : undefined} />
          ))}
        </dd>
      </div>
    ))}
  </dl>
)
