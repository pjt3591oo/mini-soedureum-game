// 싸움을 바꾸는 이름쇠 24와 그것이 거는 상태의 글(02의 12.5절). 숫자는 data/uniques.ts를 옮긴 것이다. 모두 본문 서체다.
import type { StringEntry } from '../data/strings.ko.ts'

export const UNIQUE_STRINGS = {
  'unique.owner': { text: '{0}의 것' },
  'unique.ownerOther': { text: '{0}의 것. 지금 직업에는 효과가 듣지 않는다' },

  // ── 담금장이 ──
  'unique.craterHead': { text: '구덩이 메' },
  'unique.craterHead.effect': {
    text: '뛰어 내리치기가 떨어지면 둘레 세 곳이 45%의 힘으로 한 번씩 더 내려앉는다',
  },
  'quote.unique.craterHead': { text: '바닥값은 따로 받는다.' },
  'unique.lingeringSteam': { text: '가시지 않는 김' },
  'unique.lingeringSteam.effect': {
    text: '김 터뜨리기가 그 자리에 3초 동안 김 고리를 남긴다. 0.5초마다 35%의 힘으로 데운다',
  },
  'quote.unique.lingeringSteam': { text: '널어도 마르지 않음.' },
  'unique.chainQuench': { text: '이어 담그는 장갑' },
  'unique.chainQuench.effect': {
    text: '담금으로 적을 쓰러뜨리면 가까운 달군 적에게 60%의 힘으로 이어진다. 한 번에 셋까지다',
  },
  'quote.unique.chainQuench': { text: '물통 하나로 넷을 식힌 날부터 씀.' },
  'unique.endlessForge': { text: '꺼지지 않는 앞치마' },
  'unique.endlessForge.effect': {
    text: '온 불 벼림 동안 처치할 때마다 0.3초 길어진다. 많아야 8초 더다',
  },
  'quote.unique.endlessForge': { text: '벗어서 걸어 두지 말 것. 벽이 탄다.' },
  'unique.anvilSeal': { text: '모루 인장' },
  'unique.anvilSeal.effect': {
    text: '강공격이 맞으면 앞 6 m로 충격이 뻗어 80%의 힘으로 친다. 2초에 한 번이다',
  },
  'quote.unique.anvilSeal': { text: '찍은 자리보다 그 앞이 더 패었다.' },

  // ── 풀무잡이 ──
  'unique.threeMouths': { text: '세 입 불대' },
  'unique.threeMouths.effect': {
    text: '약공격의 불줄기가 세 갈래로 나간다. 양옆의 것은 45%의 힘이다',
  },
  'quote.unique.threeMouths': { text: '가운데 입부터 닦을 것.' },
  'unique.splitCoal': { text: '갈라지는 숯주머니' },
  'unique.splitCoal.effect': {
    text: '불덩이가 터지면 작은 덩이 넷으로 갈라져 40%의 힘으로 다시 터진다',
  },
  'quote.unique.splitCoal': { text: '흔들지 말 것. 이미 금이 가 있다.' },
  'unique.walkingWall': { text: '걷는 불담' },
  'unique.walkingWall.effect': { text: '불담이 앞으로 1초에 2.5 m씩 나아간다' },
  'quote.unique.walkingWall': { text: '앞서 걷지 말 것.' },
  'unique.rainFollower': { text: '비를 이끄는 두건' },
  'unique.rainFollower.effect': { text: '불비가 커서를 따라 옮겨 간다. 불비의 재사용 -25%' },
  'quote.unique.rainFollower': { text: '챙이 탄 쪽이 앞이다.' },
  'unique.deepLung': { text: '깊은 허파' },
  'unique.deepLung.effect': {
    text: '열기가 75 이상일 때 공격 스킬을 쓰면 열기를 20 더 쓰고 피해가 40% 크다',
  },
  'quote.unique.deepLung': { text: '숨을 다 들이쉰 뒤에 찍는다.' },

  // ── 사슬꾼 ──
  'unique.twinWeights': { text: '두 추' },
  'unique.twinWeights.effect': { text: '약공격이 반대쪽도 50%의 힘으로 휩쓴다' },
  'quote.unique.twinWeights': { text: '무게를 맞추느라 하루. 뒷사람을 물리느라 이틀.' },
  'unique.roamingChain': { text: '맴도는 사슬띠' },
  'unique.roamingChain.effect': {
    text: '사슬 돌리기 동안 이동 속도 +30%. 처치할 때마다 0.25초 길어진다. 많아야 3초 더다',
  },
  'quote.unique.roamingChain': { text: '멈추면 발에 감긴다.' },
  'unique.gatheredForce': { text: '모아 치는 장갑' },
  'unique.gatheredForce.effect': {
    text: '추 끌기에 끌려온 적 하나마다 5초 안의 다음 강공격 피해 +15%. 많아야 150%다',
  },
  'quote.unique.gatheredForce': { text: '당긴 만큼 돌려줄 것.' },
  'unique.nailedNet': { text: '못 박은 그물옷' },
  'unique.nailedNet.effect': { text: '쇠그물에 묶인 적이 0.5초마다 40%의 힘으로 찔린다' },
  'quote.unique.nailedNet': { text: '못 끝이 밖을 보게 입는다.' },
  'unique.ironStep': { text: '무쇠 걸음' },
  'unique.ironStep.effect': {
    text: '구르기가 끝나는 자리의 둘레 3 m를 울려 친다. 1.5초에 한 번이다',
  },
  'quote.unique.ironStep': { text: '마루에서는 벗을 것.' },

  // ── 날벼림이 ──
  'unique.mirrorEdge': { text: '거울 끌날' },
  'unique.mirrorEdge.effect': {
    text: '치명타마다 0.3초 뒤에 그림자 날이 35%의 힘으로 한 번 더 벤다',
  },
  'quote.unique.mirrorEdge': { text: '비친 쪽이 조금 늦다.' },
  'unique.thinCrack': { text: '실금 장갑' },
  'unique.thinCrack.effect': {
    text: '베어 지나기가 실금을 남긴다. 실금 간 적이 치명타를 맞으면 120%의 힘으로 터진다',
  },
  'quote.unique.thinCrack': { text: '손끝으로 짚어 보고 두드릴 것.' },
  'unique.splitReturn': { text: '되튀는 날집' },
  'unique.splitReturn.effect': {
    text: '끌날 뿌리기의 날이 끝이나 벽에서 둘로 갈라져 40%의 힘으로 되튄다',
  },
  'quote.unique.splitReturn': { text: '열둘을 넣고 스물넷을 꺼냄.' },
  'unique.lastForge': { text: '마지막 벼림쇠' },
  'unique.lastForge.effect': {
    text: '열두 번 벼림이 적을 쓰러뜨릴 때마다 그 재사용이 0.5초 준다',
  },
  'quote.unique.lastForge': { text: '열두 번째 금은 긋지 않고 남겨 둔다.' },
  'unique.nightSoles': { text: '밤을 디딘 밑창' },
  'unique.nightSoles.effect': { text: '완벽 회피 뒤 2초 동안 약공격이 반드시 치명타다' },
  'quote.unique.nightSoles': { text: '낮에 신으면 제 발소리가 들린다.' },

  // ── 함께 쓰는 것 ──
  'unique.bellHood': { text: '종을 인 두건' },
  'unique.bellHood.effect': {
    text: '몰아치기의 단이 오를 때마다 둘레 7 m를 150%의 힘으로 울린다',
  },
  'quote.unique.bellHood': { text: '고개를 숙이면 울린다.' },
  'unique.scrapEater': { text: '쇳조각 먹는 앞치마' },
  'unique.scrapEater.effect': { text: '다섯을 처치할 때마다 최대 생명의 2%가 찬다' },
  'quote.unique.scrapEater': { text: '주머니에 손을 넣지 말 것.' },
  'unique.oldName': { text: '옛 이름패' },
  'unique.oldName.effect': { text: '정예를 꺾으면 10초 동안 피해 +20%, 이동 속도 +10%' },
  'quote.unique.oldName': { text: '앞 글자는 닳았고 뒤 글자는 뜨겁다.' },
  'unique.fourthRing': { text: '넷째 울림' },
  'unique.fourthRing.effect': { text: '네 번째로 쓰는 스킬마다 재사용이 돌지 않는다' },
  'quote.unique.fourthRing': { text: '셋을 세고 나서 놓는다.' },

  'boon.gatheredForce': { text: '모은 힘' },
  'boon.gatheredForce.effect': { text: '다음 강공격의 피해가 겹마다 15% 크다' },
  'boon.oldName': { text: '옛 이름' },
  'boon.oldName.effect': { text: '피해가 20% 크고 10% 빨리 걷는다' },
  'boon.nightSoles': { text: '밤걸음' },
  'boon.nightSoles.effect': { text: '약공격이 반드시 치명타다' },
  'boon.fourthRing': { text: '넷째 울림' },
  'boon.fourthRing.effect': { text: '세 겹이 쌓이면 다음 스킬의 재사용이 돌지 않는다' },
} as const satisfies Record<string, StringEntry>
