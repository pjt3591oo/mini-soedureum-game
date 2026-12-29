import type { EntityRef } from '../shared/types.ts'
import type { PooledData } from './view.ts'

/**
 * 시작할 때 최대 크기로 만들어 두는 개체 풀(06의 6.3절). 번호 순서로 돌고 `alive`가 아닌 칸은 건너뛴다.
 * 칸을 다시 쓸 때 앞 개체의 값이 남아 있으므로, 받은 쪽이 모든 필드를 채운다.
 */
export class Pool<T extends PooledData> {
  readonly items: readonly T[]

  constructor(capacity: number, create: () => T) {
    this.items = Array.from({ length: capacity }, create)
  }

  /** 가장 작은 번호의 빈 칸을 살리고 그 번호를 돌려준다. 가득 찼으면 -1 */
  acquire(): number {
    for (let index = 0; index < this.items.length; index++) {
      const item = this.items[index]
      if (item && !item.alive) {
        item.alive = true
        item.gen += 1
        return index
      }
    }
    return -1
  }

  release(index: number): void {
    const item = this.items[index]
    if (item) item.alive = false
  }

  /** 가리키던 개체가 사라졌으면 null */
  get(ref: Readonly<EntityRef>): T | null {
    const item = this.items[ref.index]
    return item?.alive && item.gen === ref.gen ? item : null
  }
}

/** 풀의 크기(06의 6.3절) */
export const POOL_SIZES = { enemies: 240, hazards: 32, fields: 64, projectiles: 64 } as const
