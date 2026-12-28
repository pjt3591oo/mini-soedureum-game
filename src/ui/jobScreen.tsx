// 직업 고르기. 제목에서 새 회차를 열기 전에 거친다. 여기서는 고르기만 하고, 저장을 지우는 것은 마지막 단추다.
// 네 사람은 render의 한 장면(jobStage)에 서 있고, 여기서는 그 몸 위에 보이지 않는 단추를 얹고 아래에 글을 적는다.
import type { RefObject } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { STRINGS_KO } from '../data/strings.ko.ts'
import type { JobSpot, JobStage, OpenJobStage } from '../shared/jobStage.ts'
import { DEFAULT_JOB, JOB_IDS, JOB_SKILL_LEVELS, JOB_SKILLS, type JobId } from '../shared/jobs.ts'
import { SKILL_GLYPHS } from './icons.tsx'
import './jobScreen.css'
import { JobBars, JobEmblem } from './jobs.tsx'
import { Menu } from './menu.tsx'
import { say } from './pondStrings.ko.ts'

interface Props {
  /** 시작하면 지워질 저장이 있다 */
  erases: boolean
  backCodes: readonly string[]
  /** 네 사람이 선 장면을 연다. 없으면 이름만으로 고른다 */
  openStage?: OpenJobStage
  onGo(job: JobId): void
  onBack(): void
}

export function JobScreen({ erases, backCodes, openStage, onGo, onBack }: Props) {
  const [job, choose] = useState<JobId>(DEFAULT_JOB)
  const screen = useRef<HTMLElement>(null)
  const stage = useJobStage(screen, openStage, job)
  return (
    <main class="screen jobs" ref={screen}>
      <div class="jobs-veil" />
      <h2>{say('job.pickTitle')}</h2>
      <Menu
        items={[
          {
            label: say(erases ? 'job.startErase' : 'job.start', say(job)),
            onSelect: () => onGo(job),
          },
          { label: STRINGS_KO['ui.back'].text, onSelect: onBack },
        ]}
        onBack={onBack}
        backCodes={backCodes}
        above={
          <>
            {/* biome-ignore lint/a11y/useSemanticElements: fieldset은 배치와 테두리를 되돌려야 한다 */}
            <div class="job-bodies" data-row="jobs" role="group" aria-label={say('job.pickTitle')}>
              {JOB_IDS.map((id) => (
                <button
                  type="button"
                  key={id}
                  class="job-body"
                  aria-pressed={id === job}
                  aria-description={say(`${id}.about`)}
                  onMouseEnter={() => stage.current?.point(id)}
                  onMouseLeave={() => stage.current?.point(null)}
                  // 화살표로 옮기면 그 사람이 앞으로 나선다
                  onFocus={() => choose(id)}
                  onClick={(event) => {
                    choose(id)
                    // 키로 누르면 시작 단추로 간다. 거기서 한 번 더 눌러야 시작한다
                    if (event.detail === 0) goButton(event.currentTarget)?.focus()
                  }}
                >
                  <span>{say(id)}</span>
                </button>
              ))}
            </div>
            <JobAbout key={job} job={job} />
            {erases && <p class="job-erase">{say('job.pickErase')}</p>}
          </>
        }
      >
        <p class="small">{say('job.pickHelp')}</p>
      </Menu>
    </main>
  )
}

const goButton = (body: HTMLElement) =>
  body.closest('.menu')?.querySelector<HTMLButtonElement>(':scope > button')

/** 이름과 한 줄의 싸움, 타고난 몫, 견줌, 고유 스킬 셋. 스킬의 설명은 고른 하나만 적는다 */
function JobAbout({ job }: { job: JobId }) {
  const [at, show] = useState(0)
  const skills = JOB_SKILLS[job]
  return (
    <section class="job-about">
      <div class="job-who" aria-live="polite">
        <h3>
          <JobEmblem job={job} />
          {say(job)}
        </h3>
        <p class="job-line">{say(`${job}.line`)}</p>
        <p class="job-trait">
          <b>{say('job.traitTitle')}</b>
          {say(`${job}.trait`)}
        </p>
      </div>
      <JobBars job={job} />
      <div class="job-skills">
        {/* biome-ignore lint/a11y/useSemanticElements: fieldset은 배치와 테두리를 되돌려야 한다 */}
        <div data-row="skills" role="group" aria-label={say('job.skillsTitle')}>
          {skills.map((id, i) => (
            <button
              type="button"
              key={id}
              aria-pressed={i === at}
              onMouseEnter={() => show(i)}
              onFocus={() => show(i)}
              onClick={() => show(i)}
            >
              <i>{SKILL_GLYPHS[id]?.()}</i>
              <span>{say(id)}</span>
            </button>
          ))}
        </div>
        <p aria-live="polite">
          <small>
            {at === 0 ? say('job.skillFirst') : say('skills.needLevel', JOB_SKILL_LEVELS[at])}
          </small>
          {say(`${skills[at]}.effect`)}
        </p>
      </div>
    </section>
  )
}

/** 글이 덮어도 되는 아래쪽의 몫. 넘으면 글을 줄인다 */
const MOST = 0.43
const SMALLEST = 0.6

/**
 * 장면을 열고, 그릴 때마다 단추를 몸 위로 옮긴다. 초마다 예순 번 바뀌므로 Preact를 거치지 않는다.
 * 글이 덮는 높이를 재어 알려 발이 그 위에 오게 한다.
 */
function useJobStage(
  screen: RefObject<HTMLElement | null>,
  open: OpenJobStage | undefined,
  job: JobId,
) {
  const stage = useRef<JobStage | null>(null)
  const latest = useRef(job)
  latest.current = job

  const measure = () => {
    const main = screen.current
    const menu = main?.querySelector<HTMLElement>('.menu')
    if (!main || !menu) return
    const share = () => menu.getBoundingClientRect().height / window.innerHeight
    const set = (fit: number) => main.style.setProperty('--fit', String(fit))
    // 줄이면 글이 덜 접혀 높이가 뚝 떨어진다. 비율로 나누면 너무 줄어 반씩 좁혀 찾는다
    let [low, high] = [SMALLEST, 1]
    set(high)
    if (share() > MOST) {
      for (let i = 0; i < 6; i++) {
        const middle = (low + high) / 2
        set(middle)
        if (share() > MOST) high = middle
        else low = middle
      }
      set(low)
    }
    stage.current?.reserve(share())
  }
  const measured = useRef(measure)
  measured.current = measure
  useLayoutEffect(measure)
  useEffect(() => {
    const again = () => measured.current()
    document.fonts?.ready.then(again)
    window.addEventListener('resize', again)
    return () => window.removeEventListener('resize', again)
  }, [])

  useEffect(() => {
    if (!open) return
    // 형상을 짓는 동안 화면이 멎는다. 어두운 덮개를 먼저 그린 뒤에 짓는다
    const timer = window.setTimeout(() => {
      const main = screen.current
      if (!main) return
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
      stage.current = open({ job: latest.current, calm })
      measured.current()
      const bodies = [...main.querySelectorAll<HTMLElement>('.job-body')]
      stage.current.follow((spots) => {
        main.classList.add('is-lit')
        bodies.forEach((body, i) => {
          layOver(body, spots[i])
        })
      })
    }, 30)
    return () => {
      window.clearTimeout(timer)
      stage.current?.close()
      stage.current = null
    }
  }, [open, screen])

  useEffect(() => stage.current?.choose(job), [job])
  return stage
}

function layOver({ style }: HTMLElement, { x, top, bottom, half }: JobSpot): void {
  style.left = `${100 * (x - half)}%`
  style.width = `${200 * half}%`
  style.top = `${100 * top}%`
  style.height = `${100 * (bottom - top)}%`
}
