// 의뢰, 현상범, 공적, 바닥 없는 거푸집의 층이 바뀌는 연출(04의 12.3절). 화면 전체를 밝히는 섬광은 없다.
import type { SimEvent } from '../../shared/types.ts'
import type { RenderView } from '../types.ts'
import { feltFrom, type PuffTools } from './streetPuffs.ts'

/** 이 층부터는 내려설 때의 불씨가 더 늘지 않는다 */
const DEEPEST = 30

/** 이 사건의 효과를 다 했으면 true다 */
export function playTask(event: SimEvent, view: RenderView, tools: PuffTools): boolean {
  const { burst, heightAt, marks, push, ripple } = tools
  if (!('x' in event)) return false
  const { tick, x, z } = event
  const { player } = view
  const y = heightAt(x, z)
  const felt = feltFrom(player, x, z)
  switch (event.type) {
    // 마친 사건의 자리가 어디든 플레이어의 발밑에서 울린다
    case 'questReady':
    case 'favorReady': {
      const floor = heightAt(player.x, player.z)
      marks?.ring('toll', tick, player.x, player.z, 2.8)
      burst('spark', tick, player.x, floor + 0.9, player.z, 1, 12, 48, 1.3)
      push(0, 0.6, 0.3)
      return true
    }
    case 'questPaid':
    case 'favorDone':
      marks?.ring('toll', tick, x, z, 3.6)
      burst('spark', tick, x, y + 0.8, z, 1.2, 24, 62, 1.4)
      burst('dust', tick, x, y + 0.1, z, 1.7, 12, 50)
      push(0, 0.6, 0.35)
      return true
    case 'helpGained':
      marks?.ring('toll', tick, x, z, 3.6)
      marks?.ring('toll', tick + 16, x, z, 5.4)
      burst('spark', tick, x, y + 0.8, z, 1.4, 28, 74, 1.5)
      return true
    case 'bountyStood':
      // 땅이 낮게 울리고 먼지가 그의 자리에서 밀려 나온다
      marks?.ring('toll', tick, x, z, 6)
      burst('dust', tick, x, y + 0.12, z, 3, 26, 74, 1.5)
      burst('smoke', tick + 4, x, y + 0.6, z, 1.4, 8, 90, 1.5)
      ripple(x, z)
      push(0, 1, felt(0.6))
      return true
    case 'bountySlain':
      marks?.ring('toll', tick, x, z, 5)
      marks?.jobs.dent('quake', tick, x, z, 2.6, 0.4)
      burst('spark', tick, x, y + 1, z, 1.7, 30, 64, 1.6)
      burst('rustChip', tick, x, y + 1.1, z, 1.5, 18, 56, 1.7)
      burst('dust', tick, x, y + 0.12, z, 2.2, 18, 60, 1.3)
      ripple(x, z)
      push(0, 1, felt(1))
      return true
    case 'questItemDropped':
      burst('spark', tick, x, y + 0.6, z, 0.7, 10, 48, 1.2)
      return true
    case 'questItemTaken':
      marks?.ring('gather', tick, x, z, 1.9)
      burst('spark', tick, x, y + 0.6, z, 0.7, 12, 44, 1.2)
      return true
    case 'goalDone': {
      const isGrand = event.last || !!event.title || !!event.glow
      marks?.ring('gather', tick, player.x, player.z, isGrand ? 3 : 2)
      const floor = heightAt(player.x, player.z)
      burst('spark', tick + 12, player.x, floor + 1, player.z, 1, isGrand ? 22 : 10, 60, 1.3)
      return true
    }
    case 'floorEntered': {
      // 한 층 더 내려앉았다. 위에서 그을음이 뒤따라 쏟아지고, 발밑의 울림이 새 바닥의 끝까지 번진다
      const deep = Math.min(event.floor, DEEPEST) / DEEPEST
      marks?.jobs.dent('quake', tick, x, z, 3.4, 0.3 + 0.7 * deep)
      marks?.ring('toll', tick, x, z, 6)
      marks?.ring('toll', tick + 14, x, z, event.boss ? 13 : 10)
      burst('dust', tick, x, y + 0.12, z, 3.6, 38, 84, 1.7)
      burst('rustChip', tick, x, y + 0.4, z, 2.6, 18, 56, 1.6)
      for (const [late, up] of [
        [0, 4.4],
        [10, 5],
        [22, 5.4],
      ]) {
        burst('ash', tick + late, x, y + up, z, 5, 26, 120, 1.6)
      }
      // 깊을수록 바닥의 틈에서 불씨가 많이 오른다
      burst('spark', tick + 8, x, y + 0.2, z, 4, 8 + Math.round(34 * deep), 90, 1.4)
      ripple(x, z)
      push(0, 1, 1.3)
      return true
    }
    case 'floorCleared':
      if (event.chest) burst('spark', tick + 20, x, y + 0.6, z, 2, 24, 84, 1.5)
      return true
    case 'blessingTaken':
      marks?.jobs.blessings.taken(tick, x, z, burst)
      return true
  }
  return false
}
