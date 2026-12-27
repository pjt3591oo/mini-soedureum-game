// 직업 바꾸기(jobs.md의 3절). 스킬 탭의 자리에 열린다. 울린 곁종 곁에서만 정하고, 멀면 까닭을 적는다.
import { useState } from 'preact/hooks'
import type { SkillId } from '../../shared/ids.ts'
import { JOB_IDS, JOB_SKILLS, type JobId } from '../../shared/jobs.ts'
import { HoldButton } from '../holdButton.tsx'
import { JobCard, jobOf } from '../jobs.tsx'
import { opened } from '../openTabs.ts'
import { LockGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'
import type { TabProps } from '../tidyTypes.ts'

const names = (ids: readonly SkillId[]) => ids.map((id) => say(id)).join(', ')

export function JobPane({ run, send, onBack }: TabProps & { onBack(): void }) {
  const now = jobOf(run)
  const [picked, choose] = useState<JobId>(now)
  const lock = lockOf(run)
  const [first] = JOB_SKILLS[picked]
  const same = picked === now
  return (
    <section class="pane job-pane">
      <h3>
        <span>{say('job.change')}</span>
        <button type="button" class="plain" onClick={onBack}>
          {say('job.changeBack')}
        </button>
      </h3>
      <div class="job-cards">
        {JOB_IDS.map((id) => (
          <JobCard
            key={id}
            job={id}
            chosen={id === picked}
            note={id === now ? say('job.now') : undefined}
            onClick={() => choose(id)}
          />
        ))}
      </div>
      <div class="job-foot">
        <dl class="job-deal">
          <div>
            <dt>{say('job.traitTitle')}</dt>
            <dd>{say(`${picked}.trait`)}</dd>
          </div>
          {!same && (
            <>
              <div>
                <dt>{say('job.gains')}</dt>
                <dd>{say('job.gainsAll', say(first))}</dd>
              </div>
              <div>
                <dt>{say('job.forgets')}</dt>
                <dd>
                  {say(
                    'job.forgetsAll',
                    names(JOB_SKILLS[now].filter((id) => run.skills.includes(id))),
                  )}
                </dd>
              </div>
              <div>
                <dt>{say('job.keeps')}</dt>
                <dd>{say('job.keepsAll')}</dd>
              </div>
            </>
          )}
        </dl>
        <div class="acts">
          {lock && (
            <p class="foe-near">
              <LockGlyph />
              {lock}
            </p>
          )}
          <HoldButton
            class="wide"
            locked={same || lock !== null}
            onHold={() => {
              send({ type: 'changeJob', job: picked })
              onBack()
            }}
          >
            {same ? say('job.changeSame') : say('job.changeHold', say(picked))}
          </HoldButton>
        </div>
      </div>
    </section>
  )
}

/** 지금 바꾸지 못하는 까닭. 규칙의 정본은 sim의 changeJob이다 */
function lockOf(run: TabProps['run']): string | null {
  if (run.skillLock === 'boss') return say('job.inBoss')
  if (run.skillLock === 'foe' || run.threatened) return say('ui.locked')
  return run.growth?.atBell && opened(run).bell ? null : say('job.notAtBell')
}
