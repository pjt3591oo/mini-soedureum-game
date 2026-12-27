// 거푸집 굴의 무리(02의 8.1·8.3절). 다시 나오지 않고 보상도 자리마다 회차에 한 번뿐이라, 쓰러진 자리를 제단의
// 파도처럼 `spentSpawns`에 `<파도 ID>:<칸>:<순번>`으로 적는다. 불러오면 그것으로 죽은 구성원을 되짚는다.
import { PIT_RACKS } from '../../data/chimes.ts'
import type { PoiId } from '../../shared/ids.ts'
import type { PackSpawn } from './packs.ts'

/** 손으로 놓은 굴의 무리는 이름 끝이 칸의 번호다 */
const ROOM = /^pack\.(\w+Pit)(\d)$/

export const isPit = (poi: string): poi is PoiId => PIT_RACKS.some((each) => each === poi)

/** 이 구성원을 저장에 적는 이름. 굴의 무리가 아니면 null이다 */
export function pitMark({ place, pack }: PackSpawn, member: number): string | null {
  if (!isPit(place)) return null
  const room = ROOM.exec(pack)
  return room && `wave.${room[1]}:${Number(room[2]) - 1}:${member}`
}

/** 저장에 적힌 만큼 이미 쓰러진 구성원의 비트 */
export function deadInPit(spawn: PackSpawn, spent: readonly string[] = []): number {
  if (!isPit(spawn.place)) return 0
  let dead = 0
  spawn.members.forEach((_, member) => {
    const mark = pitMark(spawn, member)
    if (mark && spent.includes(mark)) dead |= 1 << member
  })
  return dead
}
