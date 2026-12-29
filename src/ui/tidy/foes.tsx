// 적 도감(기록 탭). 만난 것은 칠한 그림으로, 아직인 것은 어둡게 보인다. 싸우는 법은 가리키면 뜬다.
import type { BossId, EnemyId, RegionId } from '../../shared/ids.ts'
import { Art } from '../art.tsx'
import { placeName } from '../map/mapStrings.ko.ts'
import { say } from '../pondStrings.ko.ts'
import './foes.css'

/** 사는 곳마다 묶는다. 작은 바퀴는 굴림바퀴에 딸린 것이라 뺀다 */
const HOMES = [
  {
    at: 'region.pondVillage',
    foes: ['enemy.mudHopper', 'enemy.gaffer', 'enemy.mireLurker', 'enemy.netCaster'],
  },
  {
    at: 'region.charWood',
    foes: [
      ...(['enemy.charHound', 'enemy.logThrower', 'enemy.stumpling'] as const),
      ...(['enemy.branchHorn', 'boss.charMother'] as const),
    ],
  },
  {
    at: 'region.slagFlat',
    foes: [
      ...(['enemy.slagCrab', 'enemy.spewer', 'enemy.oilLeech'] as const),
      ...(['enemy.slagRoller', 'boss.cauldronKeeper'] as const),
    ],
  },
  {
    at: 'region.coldRidge',
    foes: [
      ...(['enemy.frostBell', 'enemy.galeKite', 'enemy.icicleBack'] as const),
      ...(['enemy.rimeStilt', 'boss.greatBellows'] as const),
    ],
  },
  {
    at: 'region.greatFoundry',
    foes: [
      ...(['enemy.castGuard', 'enemy.sledger', 'enemy.craneHook'] as const),
      ...(['enemy.moldMaw', 'boss.bellTongue'] as const),
    ],
  },
  { at: 'foes.at.deep', foes: ['boss.anvilBack', 'boss.millWheel'] },
  {
    at: 'region.sunkenStreet',
    foes: [
      ...(['enemy.crucibleRat', 'enemy.lampBearer', 'enemy.wallHand'] as const),
      ...(['enemy.sootSweep', 'enemy.sootSheet', 'boss.oldRinger'] as const),
    ],
  },
  {
    at: 'foes.at.many',
    foes: [
      ...(['enemy.shambler', 'enemy.lidbearer', 'enemy.lunger', 'enemy.needler'] as const),
      ...(['enemy.sootMoths', 'enemy.lump', 'enemy.sparker', 'enemy.kindler'] as const),
      ...(['enemy.ashUrn', 'enemy.ironCart', 'enemy.scrapThief'] as const),
    ],
  },
] as const satisfies readonly {
  at: RegionId | `foes.at.${string}`
  foes: readonly (EnemyId | BossId)[]
}[]
export type ListedFoe = (typeof HOMES)[number]['foes'][number]
type Home = (typeof HOMES)[number]['at']
const homeName = (at: Home) =>
  at === 'foes.at.deep' || at === 'foes.at.many' ? say(at) : placeName(at)
export const FOES: readonly ListedFoe[] = HOMES.flatMap(({ foes }) => [...foes])

export function FoeList({ met }: { met: readonly string[] }) {
  return (
    <div class="foe-list">
      <h4>{say('foes.title', FOES.filter((id) => met.includes(id)).length, FOES.length)}</h4>
      <div class="foe-homes">
        {HOMES.map(({ at, foes }) => (
          <section key={at} class={foes.length > 5 ? 'broad' : undefined}>
            <h5>{homeName(at)}</h5>
            <div>
              {foes.map((id) => {
                const known = met.includes(id)
                const look = [known ? 'met' : 'unmet', id.startsWith('boss.') ? 'boss-foe' : '']
                return (
                  <span
                    key={id}
                    class={look.join(' ').trim()}
                    data-tip={known ? `foe ${id}` : 'say foes.unknown'}
                  >
                    <Art id={id} />
                  </span>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

const homeOf = (id: ListedFoe) =>
  HOMES.find(({ foes }) => (foes as readonly string[]).includes(id))?.at ?? 'foes.at.many'
const kindOf = (id: ListedFoe) => (id.startsWith('boss.') ? 'foes.boss' : 'foes.enemy')

export function FoeTip({ id }: { id: ListedFoe }) {
  return (
    <div class="foe-tip">
      <Art id={id} />
      <h3>{say(id)}</h3>
      <p class="kind">
        {id === 'boss.anvilBack' || id === 'boss.millWheel'
          ? say('foes.deep')
          : say('foes.where', say(kindOf(id)), homeName(homeOf(id)))}
      </p>
      <p>{say(`${id}.about`)}</p>
    </div>
  )
}
