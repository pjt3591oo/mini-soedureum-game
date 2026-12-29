// 적의 이름과 적 도감의 글(01의 17·18절, 02의 9절). 도편수의 이름은 제목 서체라 strings.ko.ts에 있다.
import type { StringEntry } from '../data/strings.ko.ts'

export const FOE_STRINGS = {
  'enemy.shambler': { text: '비틀쇠' },
  'enemy.lidbearer': { text: '뚜껑지기' },
  'enemy.lunger': { text: '튐쇠' },
  'enemy.needler': { text: '쇠침꾼' },
  'enemy.sootMoths': { text: '그을음나방' },
  'enemy.lump': { text: '덩이쇠' },
  'enemy.sparker': { text: '부싯돌이' },
  'enemy.kindler': { text: '불돋이' },
  'enemy.ashUrn': { text: '재항아리' },
  'enemy.ironCart': { text: '무쇠 수레' },
  'enemy.scrapThief': { text: '쇳조각 도둑' },
  'enemy.wheelet': { text: '작은 바퀴' },
  'enemy.mudHopper': { text: '진흙뜀이' },
  'enemy.gaffer': { text: '갈고리꾼' },
  'enemy.charHound': { text: '숯개' },
  'enemy.logThrower': { text: '장작꾼' },
  'enemy.slagCrab': { text: '찌끼게' },
  'enemy.spewer': { text: '쇳물뱉이' },
  'enemy.frostBell': { text: '서리방울' },
  'enemy.galeKite': { text: '바람연' },
  'enemy.castGuard': { text: '거푸집 병사' },
  'enemy.sledger': { text: '큰메꾼' },
  'enemy.mireLurker': { text: '물밑이' },
  'enemy.stumpling': { text: '그루터기' },
  'enemy.oilLeech': { text: '기름거머리' },
  'enemy.icicleBack': { text: '고드름등' },
  'enemy.craneHook': { text: '기중쇠' },
  'enemy.netCaster': { text: '그물꾼' },
  'enemy.branchHorn': { text: '가지뿔이' },
  'enemy.slagRoller': { text: '찌끼굴림이' },
  'enemy.rimeStilt': { text: '성에다리' },
  'enemy.moldMaw': { text: '입거푸집' },
  'enemy.crucibleRat': { text: '도가니쥐' },
  'enemy.lampBearer': { text: '등지기' },
  'enemy.wallHand': { text: '벽손' },
  'enemy.sootSweep': { text: '그을음꾼' },
  'enemy.sootSheet': { text: '그을음보' },

  'foes.title': { text: '만난 쇳것 {0}/{1}' },
  'foes.unknown': { text: '아직 만나지 않았다' },
  'foes.enemy': { text: '쇳것' },
  'foes.boss': { text: '도편수' },
  'foes.deep': { text: '깊은 거푸집의 주인' },
  'foes.at.many': { text: '여러 지역' },
  'foes.at.deep': { text: '깊은 거푸집' },

  'foes.where': { text: '{0} · {1}' },

  'enemy.shambler.about': { text: '느리게 다가와 굳은 팔로 내리친다. 떼로 몰려온다' },
  'enemy.lidbearer.about': { text: '둥근 뚜껑으로 앞을 막는다. 옆이나 뒤를 친다' },
  'enemy.lunger.about': { text: '엎드렸다가 곧게 뛰어든다. 뛰는 길에서 비켜선다' },
  'enemy.needler.about': { text: '멀리서 쇠침을 쏜다. 먼저 다가가 쓰러뜨린다' },
  'enemy.sootMoths.about': { text: '흩어져 날며 몸에 그을음을 묻힌다. 넓게 쓸어 친다' },
  'enemy.lump.about': { text: '쇠판 석 장을 둘렀다. 달궈서 담가야 판이 깨진다' },
  'enemy.sparker.about': {
    text: '떼로 달려들어 터진다. 터짐은 다른 쇳것에게도 크게 듣는다. 멀리서 쓰러뜨리면 사슬이 된다',
  },
  'enemy.kindler.about': {
    text: '뒤에 서서 둘레의 쇳것을 달군다. 쓰러지면 바로 식는다. 먼저 노린다',
  },
  'enemy.ashUrn.about': { text: '느리고 단단하다. 깨지면 작은 것들이 쏟아진다' },
  'enemy.ironCart.about': {
    text: '곧게 돌진한다. 벽에 박으면 잠깐 묶여 두 배로 맞는다. 지나는 길의 쇳것도 치인다',
  },
  'enemy.scrapThief.about': { text: '쇳조각을 흘리며 달아난다. 땅으로 꺼지기 전에 잡는다' },
  'enemy.wheelet.about': { text: '굴림바퀴에서 갈라져 나온다. 구르다 벽에서 튕긴다' },
  'enemy.mudHopper.about': {
    text: '폴짝폴짝 뛰어와 내려앉으며 찍는다. 바닥의 원에서 벗어났다가 내려앉은 틈을 친다',
  },
  'enemy.gaffer.about': {
    text: '떼의 뒤에서 긴 갈고리를 곧게 찌른다. 옆으로 비켜서 안쪽으로 파고든다',
  },
  'enemy.charHound.about': {
    text: '둘레를 돌다가 차례로 파고들어 물고 빠진다. 들어올 때 맞받는다',
  },
  'enemy.logThrower.about': {
    text: '멀리서 불붙은 장작을 던진다. 떨어질 자리에 원이 뜬다. 다가가 쓰러뜨린다',
  },
  'enemy.slagCrab.about': {
    text: '옆걸음으로 다가와 집게로 넓게 후린다. 쓰러진 자리가 곧 끓어오르니 비켜선다',
  },
  'enemy.spewer.about': { text: '배가 부풀면 앞으로 쇳물을 넓게 뿜는다. 옆이나 뒤로 돈다' },
  'enemy.frostBell.about': {
    text: '떠서 다가와 둥근 고리로 울린다. 맞으면 열기가 식는다. 바싹 붙거나 멀리 떨어진다',
  },
  'enemy.galeKite.about': {
    text: '낮게 가로질러 날며 벤다. 날아올 길에서 비켜섰다가 지나간 뒤를 친다',
  },
  'enemy.castGuard.about': {
    text: '줄을 지어 걸어와 함께 창을 내지른다. 줄의 끝을 돌아 옆을 친다',
  },
  'enemy.sledger.about': {
    text: '느리게 두 번 내리친다. 두 번째가 더 넓다. 다 친 뒤에 다가간다',
  },
  'enemy.mireLurker.about': {
    text: '얕은 물에 잠겨 있다가 다가가면 솟아 앞을 넓게 후린다. 솟는 동안 뒤로 돈다',
  },
  'enemy.stumpling.about': {
    text: '탄 그루터기인 척 서 있다가 깨어나 뿌리를 길게 내리친다. 먼저 쳐서 깨우고 옆으로 비킨다',
  },
  'enemy.oilLeech.about': {
    text: '떼로 기어와 문다. 쓰러진 자리에 기름이 남아 밟으면 느려진다. 기름 밖에서 싸운다',
  },
  'enemy.icicleBack.about': {
    text: '등의 고드름을 세 줄기로 내쏜다. 줄기 사이로 비켜서거나 옆으로 돌아 다가간다',
  },
  'enemy.craneHook.about': {
    text: '떠 있다가 서 있던 자리에 떨어진다. 맞으면 끌려간다. 원에서 벗어났다가 박힌 틈을 친다',
  },
  'enemy.netCaster.about': {
    text: '멀리서 젖은 그물을 서 있던 자리에 덮는다. 걸리면 걸음이 무겁다. 원에서 벗어나 다가간다',
  },
  'enemy.branchHorn.about': {
    text: '뿔을 낮추고 곧게 들이받는다. 빗나가면 뿔이 박혀 오래 멈춘다. 비켜섰다가 그 틈을 친다',
  },
  'enemy.slagRoller.about': {
    text: '달군 찌끼 덩이를 곧게 굴린다. 덩이는 느리니 옆으로 비켜서 다가가 쓰러뜨린다',
  },
  'enemy.rimeStilt.about': {
    text: '긴 다리로 성큼 다가와 앞 다리 둘을 내리찍는다. 맞으면 열기가 식는다. 옆으로 돈다',
  },
  'enemy.moldMaw.about': {
    text: '빈 거푸집이 뛰어와 앞을 덥석 문다. 벌린 입 앞에서 비켜섰다가 다물린 틈을 친다',
  },
  'enemy.crucibleRat.about': {
    text: '떼로 몰려와 문다. 달린 자리에 불씨가 남으니 밟지 않고 쓸어 친다',
  },
  'enemy.lampBearer.about': {
    text: '등불 안의 쇳것은 덜 다치고 빠르다. 세게 쳐서 등을 깨면 쏟아진 불에 함께 탄다',
  },
  'enemy.wallHand.about': {
    text: '다가가면 솟아 움켜쥐고 끌어당긴 뒤 내리친다. 곧은 띠에서 옆으로 비킨다',
  },
  'enemy.sootSweep.about': {
    text: '위에서 떨어져 그을음을 남긴다. 그을음 안에서는 열기가 식는다. 원 밖에서 맞는다',
  },
  'enemy.sootSheet.about': {
    text: '느리게 떠오다가 가까우면 빨라져 둘레를 감싼다. 걸리면 걸음이 무겁다. 원 밖으로 물러선다',
  },
  'boss.charMother.about': { text: '숯막 숲의 도편수. 재 자락으로 휩쓸고 숯덩이를 던진다' },
  'boss.cauldronKeeper.about': { text: '찌끼벌의 도편수. 끓는 솥을 지고 기름을 쏟는다' },
  'boss.greatBellows.about': {
    text: '식은 능선의 도편수. 찬바람을 모아 분다. 바람이 멎을 때 담근다',
  },
  'boss.bellTongue.about': { text: '대주조당의 종을 치던 추. 마지막에는 종이 함께 달아오른다' },
  'boss.anvilBack.about': {
    text: '뛰어올라 등의 모루로 내리찍는다. 모루가 땅에 박히면 등이 드러난다',
  },
  'boss.oldRinger.about': {
    text: '박자에 맞춰 고리를 울린다. 마당의 종을 적열로 치면 소리가 되돌아가 흔들린다',
  },
  'boss.millWheel.about': {
    text: '방을 가로질러 구르고 벽에서 튕긴다. 세 번 튕기면 넘어져 헛돈다',
  },
} as const satisfies Record<string, StringEntry>
