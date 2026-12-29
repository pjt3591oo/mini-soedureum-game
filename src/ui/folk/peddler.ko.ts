// 뭇돌은 여섯 마을을 모두 돈다. 물목 밖에서 하는 말이다. 엔딩 뒤에는 어디서나 `TALKS`의 `end`를 한다.
import type { StageId } from '../../shared/stages.ts'
import type { TownTalk } from './townTalk.ts'

export const PEDDLER_TALKS: Readonly<
  Record<Exclude<StageId, 'stage.pond'>, Pick<TownTalk, 'first' | 'cleared'>>
> = {
  'stage.charWood': {
    first: [
      '먼저 와 있었다. 짐이 무거운 사람은 지름길을 안다.',
      '여기 꾸러미는 불에 그을렸다. 매듭이 탄 것이 속은 멀쩡하다.',
    ],
    cleared: [
      '숯어미의 터를 지나왔다. 재가 무릎까지 쌓였고 발자국은 네 것뿐이다.',
      '가마 뒤에서 꾸러미 넷을 주웠다. 셋은 판다.',
    ],
  },
  'stage.slagFlat': {
    first: [
      '수레 하나를 여기서 잃었다. 바퀴 자국은 아직 있다.',
      '기름 밴 꾸러미는 불 곁에서 풀지 마라. 값은 안 물어 준다.',
    ],
    cleared: [
      '굳은 기름을 밟고 건너왔다. 신이 하나 남았다.',
      '더미에서 고른 것이다. 버린 사람과 파는 사람은 늘 다르다.',
    ],
  },
  'stage.coldRidge': {
    first: [
      '바람을 등지고 걸었더니 저절로 왔다. 돌아갈 때가 걱정이다.',
      '묶음을 두 번 맸다. 풀 때 손이 시리다.',
    ],
    cleared: [
      '바람이 없으니 짐이 제 무게다. 전에는 반을 바람이 들어 줬다.',
      '단 밑에서 언 꾸러미를 캤다. 녹이면 알겠지만 나는 안 녹였다.',
    ],
  },
  'stage.sunkenStreet': {
    first: [
      '이 거리에서 처음 장사를 배웠다. 그때는 천장이 하늘이었다.',
      '등불 아래서는 꾸러미가 다 좋아 보인다. 그래서 여기 값이 같다.',
    ],
    cleared: [
      '종루 밑에서 내 옛 좌판을 찾았다. 다리가 셋이다.',
      '묻힌 집에서 나온 것은 따로 싼다. 찾는 사람이 있으면 그냥 준다.',
    ],
  },
  'stage.greatFoundry': {
    first: [
      '수비대는 꾸러미를 안 산다. 안을 봐야 들인다고 한다.',
      '짐은 여기까지만 진다. 네가 나오면 빈 등으로 같이 내려가겠다.',
    ],
  },
}
