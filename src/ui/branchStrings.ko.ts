// 스킬의 짧은 이름과 셋째 갈래. 갈래의 수는 data/branches.ts에서 읽어 넣는다(`branchEffect`).
import { BRANCH_C } from '../data/branches.ts'
import type { StringEntry } from '../data/strings.ko.ts'
import type { SkillBranch } from '../shared/growthIds.ts'
import type { SkillId } from '../shared/ids.ts'

const text = (it: string): StringEntry => ({ text: it })
const seconds = (ticks: number) => Math.round((ticks / 60) * 10) / 10
const percent = (share: number) => Math.round(share * 100)
const C = BRANCH_C

export const BRANCH_STRINGS = {
  // 싸우는 화면의 칸 아래에 늘 적는다. 넉 자를 넘지 않는다
  'skill.ringIron.short': text('울림쇠'),
  'skill.bellowsBreath.short': text('풀무'),
  'skill.sparkCast.short': text('불똥'),
  'skill.anvilStance.short': text('모루'),
  'skill.runnerHook.short': text('갈고리'),
  'skill.echoStake.short': text('말뚝'),
  'skill.hammerRush.short': text('메몰이'),
  'skill.pinNail.short': text('못박기'),
  'skill.slagThrow.short': text('쇳물'),
  'skill.quenchSplash.short': text('담금물'),
  'skill.emberCloak.short': text('불씨'),
  'skill.addedTemper.short': text('덧뜨임'),
  'skill.leapSlam.short': text('내리치기'),
  'skill.steamBurst.short': text('김'),
  'skill.fullForge.short': text('온 불'),
  'skill.fireball.short': text('불덩이'),
  'skill.fireWall.short': text('불담'),
  'skill.emberRain.short': text('불비'),
  'skill.chainWhirl.short': text('사슬'),
  'skill.weightPull.short': text('추 끌기'),
  'skill.ironBind.short': text('쇠그물'),
  'skill.edgeDash.short': text('베기'),
  'skill.bladeFan.short': text('끌날'),
  'skill.edgeFlurry.short': text('벼림'),

  'branch.skill.ringIron.c': text('뻗는 울림'),
  'branch.skill.ringIron.c.effect': text(
    `둘레 대신 앞으로 ${C.ringIron.length} m를 달려가는 물결이 된다`,
  ),
  'branch.skill.bellowsBreath.c': text('들숨'),
  'branch.skill.bellowsBreath.c.effect': text(
    `밀지 않고 앞 ${C.bellowsBreath.radius} m의 적을 코앞까지 빨아들인다`,
  ),
  'branch.skill.sparkCast.c': text('도는 불똥'),
  'branch.skill.sparkCast.c.effect': text(
    `불똥 다섯이 ${seconds(C.sparkCast.ticks)}초 동안 내 둘레를 돌며 친다`,
  ),
  'branch.skill.anvilStance.c': text('버티고 부르기'),
  'branch.skill.anvilStance.c.effect': text(
    `둘레 ${C.anvilStance.call} m의 적을 부르고, 막은 수만큼 세게 터진다`,
  ),
  'branch.skill.runnerHook.c': text('끌려가기'),
  'branch.skill.runnerHook.c.effect': text(
    `내가 적에게 날아가 둘레 ${C.runnerHook.radius} m를 내려친다`,
  ),
  'branch.skill.echoStake.c': text('맺은 말뚝'),
  'branch.skill.echoStake.c.effect': text(
    `말뚝이 둘까지 선다. ${C.echoStake.most} m 안이면 사이의 쇠줄이 적을 태운다`,
  ),
  'branch.skill.hammerRush.c': text('밀어붙이기'),
  'branch.skill.hammerRush.c.effect': text(
    '앞의 적을 모두 밀고 가 끝에서 부딪힌다. 많이 밀수록 세다',
  ),
  'branch.skill.pinNail.c': text('터지는 못'),
  'branch.skill.pinNail.c.effect': text(
    `못이 잠시 뒤 터지고, 금 간 적에게 ${C.pinNail.most}번까지 옮는다`,
  ),
  'branch.skill.slagThrow.c': text('튀는 쇳물'),
  'branch.skill.slagThrow.c.effect': text('앞으로 세 번 튀며 닿는 자리마다 터진다'),
  'branch.skill.quenchSplash.c': text('얼음 마당'),
  'branch.skill.quenchSplash.c.effect': text(
    `땅이 ${seconds(C.quenchSplash.ticks)}초 언다. 그 위에서 죽은 적은 얼음 조각으로 터진다`,
  ),
  'branch.skill.emberCloak.c': text('익는 불씨'),
  'branch.skill.emberCloak.c.effect': text(
    `끝날 때 크게 터진다. 쓰러뜨린 수(${C.emberCloak.most}까지)만큼 세다`,
  ),
  'branch.skill.addedTemper.c': text('털어 내기'),
  'branch.skill.addedTemper.c.effect': text('걸린 뜨임을 모두 써서 하나마다 둘레를 터뜨린다'),
  'branch.skill.leapSlam.c': text('세 번 뛰기'),
  'branch.skill.leapSlam.c.effect': text(
    `${seconds(C.leapSlam.ticks)}초 안에 다시 누르면 세 번까지 잇따라 뛴다`,
  ),
  'branch.skill.steamBurst.c': text('두른 김'),
  'branch.skill.steamBurst.c.effect': text(
    `김이 ${seconds(C.steamBurst.ticks)}초 동안 나를 따라다니며 데운다`,
  ),
  'branch.skill.fullForge.c': text('타오르는 화덕'),
  'branch.skill.fullForge.c.effect': text(
    `쓰러뜨릴 때마다 ${seconds(C.fullForge.ticks)}초 는다. ${seconds(C.fullForge.most)}초까지`,
  ),
  'branch.skill.fireball.c': text('갈라지는 불'),
  'branch.skill.fireball.c.effect': text('터진 자리에서 작은 불덩이 넷이 튀어 나간다'),
  'branch.skill.fireWall.c': text('밀려가는 담'),
  'branch.skill.fireWall.c.effect': text(
    `담이 ${seconds(C.fireWall.ticks)}초 동안 앞으로 나아가며 적을 민다`,
  ),
  'branch.skill.emberRain.c': text('따라오는 비'),
  'branch.skill.emberRain.c.effect': text('비가 한자리에 머물지 않고 나를 따라온다'),
  'branch.skill.chainWhirl.c': text('던진 회오리'),
  'branch.skill.chainWhirl.c.effect': text(
    `커서 자리로 날아가 ${seconds(C.chainWhirl.ticks)}초 돈다. 나는 그동안 자유롭다`,
  ),
  'branch.skill.weightPull.c': text('메어치기'),
  'branch.skill.weightPull.c.effect': text(
    `끌어온 적을 뒤로 ${C.weightPull.away} m 던져 떨어진 자리를 친다`,
  ),
  'branch.skill.ironBind.c': text('얽힌 그물'),
  'branch.skill.ironBind.c.effect': text(
    `묶인 적 하나를 치면 나머지도 피해의 ${percent(C.ironBind.share)}%를 받는다`,
  ),
  'branch.skill.edgeDash.c': text('세 걸음'),
  'branch.skill.edgeDash.c.effect': text(
    `${seconds(C.edgeDash.ticks)}초 안에 다시 누르면 세 번까지 잇따라 벤다`,
  ),
  'branch.skill.bladeFan.c': text('맴도는 날'),
  'branch.skill.bladeFan.c.effect': text(
    `날 여섯이 ${seconds(C.bladeFan.ticks)}초 동안 내 둘레를 돌며 벤다`,
  ),
  'branch.skill.edgeFlurry.c': text('끝없는 춤'),
  'branch.skill.edgeFlurry.c.effect': text(
    `쓰러뜨릴 때마다 한 번 더 벤다. ${C.edgeFlurry.most}번까지`,
  ),
} as const satisfies Record<`skill.${string}.short` | `branch.${string}`, StringEntry> &
  Record<`${SkillId}.short` | `branch.${SkillId}.${Extract<SkillBranch, 'c'>}`, StringEntry>
