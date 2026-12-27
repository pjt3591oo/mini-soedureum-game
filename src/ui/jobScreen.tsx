// 직업 고르기. 제목에서 새 회차를 열기 전에 거친다. 여기서는 고르기만 하고, 저장을 지우는 것은 마지막 단추다.
import { useState } from 'preact/hooks'
import { STRINGS_KO } from '../data/strings.ko.ts'
import { DEFAULT_JOB, JOB_IDS, JOB_SKILL_LEVELS, JOB_SKILLS, type JobId } from '../shared/jobs.ts'
import { SKILL_GLYPHS } from './icons.tsx'
import './jobScreen.css'
import { JobCard } from './jobs.tsx'
import { Menu } from './menu.tsx'
import { say } from './pondStrings.ko.ts'
import { useContentFit } from './settings/useScreenFit.ts'

interface Props {
  /** 시작하면 지워질 저장이 있다 */
  erases: boolean
  backCodes: readonly string[]
  onGo(job: JobId): void
  onBack(): void
}

export function JobScreen({ erases, backCodes, onGo, onBack }: Props) {
  const [job, choose] = useState<JobId>(DEFAULT_JOB)
  const fit = useContentFit()
  return (
    <main class="screen jobs" ref={fit}>
      <h2>{say('job.pickTitle')}</h2>
      <p class="small">{say('job.pickHelp')}</p>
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
            {/* biome-ignore lint/a11y/useSemanticElements: fieldset은 grid 배치와 테두리를 되돌려야 한다 */}
            <div class="job-cards" data-row="jobs" role="group" aria-label={say('job.pickTitle')}>
              {JOB_IDS.map((id) => (
                <JobCard
                  key={id}
                  job={id}
                  chosen={id === job}
                  // 화살표로 옮기면 바로 아래의 설명이 바뀐다
                  onFocus={() => choose(id)}
                  onClick={(event) => {
                    choose(id)
                    // 키로 누르면 시작 단추로 내려간다. 거기서 한 번 더 눌러야 시작한다
                    if (event.detail === 0) goButton(event.currentTarget)?.focus()
                  }}
                />
              ))}
            </div>
            <JobAbout job={job} />
            {erases && <p class="job-erase">{say('job.pickErase')}</p>}
          </>
        }
      />
    </main>
  )
}

const goButton = (card: HTMLElement) =>
  card.closest('.menu')?.querySelector<HTMLButtonElement>(':scope > button')

/** 타고난 몫과 고유 스킬 셋 */
function JobAbout({ job }: { job: JobId }) {
  return (
    <section class="job-about plate" aria-live="polite">
      <div class="job-trait">
        <p>{say(`${job}.about`)}</p>
        <p>
          <b>{say('job.traitTitle')}</b> {say(`${job}.trait`)}
        </p>
      </div>
      <ul>
        {JOB_SKILLS[job].map((id, i) => (
          <li key={id}>
            <i class="fr-slot">{SKILL_GLYPHS[id]?.()}</i>
            <p>
              <b>
                {say(id)}
                <small>
                  {i === 0 ? say('job.skillFirst') : say('skills.needLevel', JOB_SKILL_LEVELS[i])}
                </small>
              </b>
              <span>{say(`${id}.effect`)}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
