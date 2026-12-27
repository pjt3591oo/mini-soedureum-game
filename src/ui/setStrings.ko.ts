// 벌 여섯, 걸러 보기, 모음집의 글(02의 12.7절). 벌의 수는 data/sets.ts에서 읽는다.
import { SET } from '../data/sets.ts'
import type { StringEntry } from '../data/strings.ko.ts'
import type { SetId } from '../shared/growthIds.ts'

const text = (it: string): StringEntry => ({ text: it })
const seconds = (ticks: number) => Math.round((ticks / 60) * 10) / 10
const percent = (share: number) => Math.round(share * 100)

export const SET_STRINGS = {
  'set.twiceQuenched': text('두 번 담근 벌'),
  'set.twiceQuenched.piece': text('두 번 담근 {0}'),
  'set.twiceQuenched.2': text(
    `담금을 꽂은 자리에 끓는 웅덩이가 ${seconds(SET.twiceQuenched.pool.ticks)}초 남는다`,
  ),
  'set.twiceQuenched.4': text(
    `담금마다 식힌 힘이 ${SET.twiceQuenched.again.charges} 찬다. 고유 스킬이 닿을 때 하나씩 터져 둘레 ${SET.twiceQuenched.again.radius} m를 친다`,
  ),
  'set.twiceQuenched.store': text('식힌 힘'),
  'set.liveEmber': text('산 불씨의 벌'),
  'set.liveEmber.piece': text('산 불씨 {0}'),
  'set.liveEmber.2': text('불붙은 적이 죽으면 가까운 적에게 불이 옮아 붙는다'),
  'set.liveEmber.4': text('불덩이가 불담이나 불비 위에서 터지면 그 자리가 통째로 터진다'),
  'set.longChain': text('긴 사슬의 벌'),
  'set.longChain.piece': text('긴 사슬 {0}'),
  'set.longChain.2': text('굳거나 묶인 적이 죽으면 곁의 적이 이어 묶인다'),
  'set.longChain.4': text(
    `추 끌기와 쇠그물 뒤에 빈 사슬이 둘레를 ${SET.longChain.ghost.count}번 돌며 친다`,
  ),
  'set.pastEdge': text('지나온 날의 벌'),
  'set.pastEdge.piece': text('지나온 날 {0}'),
  'set.pastEdge.2': text('치명타로 죽인 적에게서 날 하나가 튀어 가까운 적을 벤다'),
  'set.pastEdge.4': text(
    `베어 지나온 길이 ${seconds(SET.pastEdge.path.ticks)}초 남는다(${SET.pastEdge.path.most}까지). 끌날 뿌리기나 열두 번 벼림을 쓰면 그 길이 다시 벤다`,
  ),
  'set.pastEdge.store': text('남은 길'),
  'set.hundredRings': text('백 번 울린 벌'),
  'set.hundredRings.piece': text('백 번 울린 {0}'),
  'set.hundredRings.2': text(
    `${SET.hundredRings.sparks.kills}마리를 쓰러뜨릴 때마다 불똥이 가까운 적 ${SET.hundredRings.sparks.count}에게 튄다`,
  ),
  'set.hundredRings.4': text('고유 스킬이 닿아도 튀고, 맞은 적에게서 한 번 더 튄다'),
  'set.hundredRings.store': text('처치'),
  'set.standingAnvil': text('버티는 모루의 벌'),
  'set.standingAnvil.piece': text('버티는 모루 {0}'),
  'set.standingAnvil.2': text(
    `생명의 ${percent(SET.standingAnvil.guard.hurt)}% 넘게 맞으면 둘레를 밀쳐 내고 방벽을 두른다. ${seconds(SET.standingAnvil.guard.everyTicks)}초에 한 번이다`,
  ),
  'set.standingAnvil.4': text(
    `방벽이 있는 동안 강공격이 둘레 ${SET.standingAnvil.ring.radius} m를 울린다. 고유 스킬이 방벽을 다시 세운다`,
  ),

  'tier.set': text('벌'),
  'set.kind': text('벌 · {0} · 레벨 {1}'),
  'set.worn': text('{0}/4 낌'),
  'set.two': text('둘'),
  'set.four': text('넷'),
  'set.owner': text('{0}의 벌'),
  'set.ownerOther': text('{0}의 벌. 지금 직업에는 벌의 효과가 듣지 않는다'),
  'set.gain': text('{0} {1} 부위의 효과: {2}'),
  'set.storeOf': text('{0} {1}/{2}'),

  // 바닥 장비를 거르는 것
  'loot.show': text('바닥 장비'),
  'loot.showNow': text('바닥 장비: {0}'),
  'loot.all': text('모두'),
  'loot.brass': text('황동부터'),
  'loot.high': text('담금강부터'),
  'loot.all.told': text('바닥 장비를 모두 보인다'),
  'loot.brass.told': text('바닥 장비를 황동부터 보인다. 지금 낀 것보다 나은 것은 늘 보인다'),
  'loot.high.told': text(
    '바닥 장비를 담금강, 벌, 이름쇠만 보인다. 지금 낀 것보다 나은 것은 늘 보인다',
  ),
  'loot.help': text(
    '바닥 장비의 이름표와 빛기둥을 거른다. 지금 낀 것보다 나은 것(▲)은 걸러도 보인다. 싸우는 화면에서는 {0} 키로 바꾼다',
  ),
  'loot.offer': text('가방이 가득 찼다. 흑철과 적동은 줍자마자 분해하기'),
  'loot.better': text('나음'),
  'loot.first': text('모음집에 적었다'),

  // 모음집
  'codex.title': text('모음집'),
  'codex.uniques': text('이름쇠 {0}/{1}'),
  'codex.sets': text('벌 {0}/{1}'),
  'codex.help': text('그림자를 가리키면 나오는 곳이 뜬다'),
  'codex.found': text('찾았다'),
  'codex.missing': text('아직 못 찾았다. 잘 나오는 곳부터'),
  'haunt.firstFall': text('{0}: 처음 꺾으면 반드시'),
  'haunt.echoFall': text('되울림의 {0}'),
  'haunt.anyFall': text('도편수: 둘을 꺾은 뒤부터 잘 나온다'),
  'haunt.elite': text('정예'),
  'haunt.chest': text('상자'),
  'haunt.delve': text('깊은 거푸집의 끝 상자'),
} as const satisfies Record<string, StringEntry> &
  Record<SetId | `${SetId}.piece` | `${SetId}.${2 | 4}`, StringEntry>
