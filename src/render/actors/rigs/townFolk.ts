// 숯막, 더미, 바람막이, 등불, 문앞 마을 사람들의 몸(04의 10.6절). 옷과 소품은 build/townFolkMesh.ts에 있다.
import type { NpcId } from '../../../shared/ids.ts'
import type { FavorNpc } from '../../../shared/quests.ts'
import { times } from '../../build/finishes.ts'
import type { ShapeId } from '../../build/partMesh.ts'
import { FOLK_PAINTS as C } from '../../materials/palette.ts'
import type { Rgb } from '../../post/toneMap.ts'
import {
  type Clothes,
  dressedLimbs,
  elderMove,
  type Folk,
  grocerMove,
  guardMove,
  guideMove,
  keeperMove,
  later,
  smithMove,
  stirMove,
  visual,
  warmMove,
} from './folkKit.ts'
import { part, type RigPart } from './visual.ts'

export type TownNpc = Exclude<NpcId, FavorNpc>

interface Look extends Clothes {
  coat: ShapeId
  torso: ShapeId
  face: ShapeId
  hair: Rgb
  hat: ShapeId
  /** 어깨에 두른 것 */
  over?: ShapeId
  /** 손에 들거나 등에 진 것 */
  held: readonly RigPart[]
  /** 어깨뼈에서 가운데까지(m) */
  shoulder: number
  height: number
  size: number
  move: Folk['move']
}
const onChest = (shape: ShapeId) => part(shape, 'chest', 'none', true)
const inHand = (shape: ShapeId) => part(shape, 'tool')
const onWrist = (shape: ShapeId) => part(shape, 'handL')

const dress = (look: Look): Folk => ({
  visual: visual(
    look.shoulder,
    [
      part(look.coat, 'hips'),
      onChest(look.torso),
      part(look.face, 'head', 'none', true, { color: look.hair, rough: 0.84 }),
      part(look.hat, 'head', 'none', true),
      ...(look.over ? [onChest(look.over)] : []),
      ...dressedLimbs(look),
      ...look.held,
    ],
    look.height,
  ),
  size: look.size,
  radius: 0.4,
  move: look.move,
})

// 같은 일을 하는 사람은 뼈대와 동작이 같고, 마을이 옷과 소품을 바꾼다
const SMITH = { shoulder: 0.33, height: 1.85, size: 1.03, thick: 1.26 }
const ELDER = { shoulder: 0.215, height: 1.62, size: 0.94, thick: 0.94 }
const GROCER = { shoulder: 0.22, height: 1.66, size: 0.93, thick: 0.9 }
const KEEPER = { shoulder: 0.24, height: 1.84, size: 1.01 }

export const TOWN_FOLK: Record<TownNpc, Folk> = {
  // ── 숯막 ───────────────────────────────────────
  'npc.kilnElder': dress({
    ...ELDER,
    ...{ coat: 'folkKilnLongCoat', torso: 'folkKilnTorso', over: 'folkKilnCape' },
    ...{ face: 'folkFaceLong', hair: C.hairWhite, hat: 'folkKilnVeil' },
    ...{ sleeve: times(C.soot, 0.9), cuff: times(C.soot, 0.9), legs: C.soot },
    held: [inHand('folkAshRake')],
    move: later(elderMove, 2.7, 0.9),
  }),
  'npc.kilnSmith': dress({
    ...SMITH,
    ...{ coat: 'folkKilnShortCoat', torso: 'folkKilnSmithTorso' },
    ...{ face: 'folkFaceBeard', hair: C.hairDark, hat: 'folkKilnHood' },
    ...{ sleeve: times(C.soot, 0.75), cuff: times(C.skin, 0.75), legs: times(C.soot, 0.7) },
    held: [inHand('folkHammer')],
    move: later(smithMove, 0.6, 0.94),
  }),
  'npc.kilnGrocer': dress({
    ...GROCER,
    ...{ coat: 'folkKilnLongCoat', torso: 'folkKilnGrocerTorso' },
    ...{ face: 'folkFaceLong', hair: C.hairDark, hat: 'folkKilnMask' },
    ...{ sleeve: times(C.moss, 0.7), cuff: C.skin, legs: C.soot },
    held: [onWrist('folkBasket')],
    move: later(grocerMove, 2.2),
  }),
  'npc.kilnKeeper': dress({
    ...KEEPER,
    ...{ coat: 'folkKilnShortCoat', torso: 'folkKilnTorso', over: 'folkKilnCape' },
    ...{ face: 'folkFaceShort', hair: C.hairDark, hat: 'folkKilnPeak' },
    ...{ sleeve: times(C.umber, 0.6), cuff: times(C.hide, 0.5), legs: times(C.soot, 0.8) },
    held: [onChest('folkCharPack')],
    move: later(warmMove, 0),
  }),

  // ── 더미 ───────────────────────────────────────
  'npc.heapElder': dress({
    ...ELDER,
    ...{ shoulder: 0.24, height: 1.7, size: 0.97, thick: 1.05 },
    ...{ coat: 'folkHeapShortCoat', torso: 'folkHeapTorso', over: 'folkHeapPlates' },
    ...{ face: 'folkFaceElder', hair: C.hairGray, hat: 'folkHeapLid' },
    ...{ sleeve: times(C.umber, 0.8), cuff: times(C.hide, 0.8), legs: times(C.umber, 0.6) },
    held: [inHand('folkGaugeRod')],
    move: guideMove,
  }),
  'npc.heapSmith': dress({
    ...SMITH,
    ...{ coat: 'folkHeapShortCoat', torso: 'folkHeapSmithTorso', over: 'folkHeapShoulder' },
    ...{ face: 'folkFaceBeard', hair: times(C.rust, 0.7), hat: 'folkHeapVisor' },
    ...{ sleeve: C.skin, cuff: times(C.hide, 0.8), legs: C.soot },
    held: [inHand('folkHammer')],
    move: later(smithMove, 3.1, 1.06),
  }),
  'npc.heapGrocer': dress({
    ...GROCER,
    ...{ coat: 'folkHeapLongCoat', torso: 'folkHeapGrocerTorso' },
    ...{ face: 'folkFaceLong', hair: times(C.rust, 0.8), hat: 'folkHeapKerchief' },
    ...{ sleeve: times(C.ochre, 0.75), cuff: C.skin, legs: C.umber },
    held: [onChest('folkOilCask')],
    move: later(grocerMove, 4.1),
  }),
  'npc.heapKeeper': dress({
    ...KEEPER,
    ...{ shoulder: 0.29, thick: 1.24, size: 1.05 },
    ...{ coat: 'folkHeapShortCoat', torso: 'folkHeapTorso', over: 'folkHeapPlates' },
    ...{ face: 'folkFaceElder', hair: C.hairDark, hat: 'folkHeapCap' },
    ...{ sleeve: times(C.slate, 0.8), cuff: times(C.iron, 0.5), legs: times(C.slate, 0.7) },
    held: [onWrist('folkKeys')],
    move: later(keeperMove, 2.4),
  }),

  // ── 바람막이 ─────────────────────────────────────
  'npc.leeElder': dress({
    ...ELDER,
    ...{ shoulder: 0.23, height: 1.74, size: 0.98, thick: 1 },
    ...{ coat: 'folkLeeLongCoat', torso: 'folkLeeTorso', over: 'folkLeeCloak' },
    ...{ face: 'folkFaceElder', hair: C.hairGray, hat: 'folkLeeTall' },
    ...{ sleeve: times(C.slate, 0.9), cuff: times(C.wool, 0.8), legs: C.slate },
    held: [inHand('folkWindPole')],
    move: later(guideMove, 3.3),
  }),
  'npc.leeSmith': dress({
    ...SMITH,
    ...{ coat: 'folkLeeShortCoat', torso: 'folkLeeSmithTorso', over: 'folkLeeRuff' },
    ...{ face: 'folkFaceLong', hair: times(C.straw, 0.75), hat: 'folkLeeBand' },
    ...{ sleeve: C.skin, cuff: times(C.wool, 0.7), legs: times(C.hide, 0.7) },
    held: [inHand('folkHammer')],
    move: later(smithMove, 5.2, 0.98),
  }),
  'npc.leeGrocer': dress({
    ...GROCER,
    thick: 1.2,
    ...{ coat: 'folkLeeLongCoat', torso: 'folkLeeGrocerTorso' },
    ...{ face: 'folkFaceShort', hair: C.hairDark, hat: 'folkLeeHood' },
    ...{ sleeve: times(C.wool, 0.68), cuff: times(C.madder, 0.85), legs: C.slate },
    held: [onChest('folkSaltPack')],
    move: later(warmMove, 1.7),
  }),
  'npc.leeKeeper': dress({
    ...KEEPER,
    ...{ shoulder: 0.27, thick: 1.15 },
    ...{ coat: 'folkLeeShortCoat', torso: 'folkLeeTorso', over: 'folkLeeMantle' },
    ...{ face: 'folkFaceBeard', hair: times(C.rust, 0.75), hat: 'folkLeeCap' },
    ...{ sleeve: times(C.umber, 0.85), cuff: times(C.wool, 0.65), legs: times(C.hide, 0.6) },
    held: [onWrist('folkKeys')],
    move: later(keeperMove, 5),
  }),

  // ── 등불 ───────────────────────────────────────
  'npc.lampElder': dress({
    ...ELDER,
    ...{ coat: 'folkLampLongCoat', torso: 'folkLampTorso', over: 'folkLampShawl' },
    ...{ face: 'folkFaceLong', hair: C.hairWhite, hat: 'folkLampBonnet' },
    ...{ sleeve: times(C.indigo, 0.55), cuff: times(C.linen, 0.7), legs: C.soot },
    held: [inHand('folkLampPole')],
    move: later(guideMove, 1.4, 0.85),
  }),
  'npc.lampSmith': dress({
    ...SMITH,
    ...{ shoulder: 0.29, thick: 1.12, size: 1 },
    ...{ coat: 'folkLampShortCoat', torso: 'folkLampSmithTorso' },
    ...{ face: 'folkFaceBeard', hair: C.hairDark, hat: 'folkLampRound' },
    ...{ sleeve: times(C.linen, 0.55), cuff: C.skin, legs: times(C.indigo, 0.5) },
    held: [inHand('folkHammer')],
    move: later(smithMove, 1.9, 1.1),
  }),
  'npc.lampGrocer': dress({
    ...GROCER,
    ...{ coat: 'folkLampShortCoat', torso: 'folkLampGrocerTorso' },
    ...{ face: 'folkFaceShort', hair: C.hairDark, hat: 'folkLampCap' },
    ...{ sleeve: times(C.ochre, 0.6), cuff: C.skin, legs: times(C.soot, 0.9) },
    held: [onChest('folkLampRack')],
    move: later(grocerMove, 1),
  }),
  'npc.lampKeeper': dress({
    ...KEEPER,
    ...{ coat: 'folkLampLongCoat', torso: 'folkLampTorso', over: 'folkLampCollar' },
    ...{ face: 'folkFaceShort', hair: C.hairGray, hat: 'folkLampTall' },
    ...{ sleeve: times(C.indigo, 0.5), cuff: times(C.indigo, 0.7), legs: C.soot },
    held: [onChest('folkDrawerPack'), onWrist('folkHandLamp')],
    move: later(warmMove, 3.6, 0.8),
  }),

  // ── 문앞 ───────────────────────────────────────
  'npc.gateElder': dress({
    ...{ shoulder: 0.27, height: 1.84, size: 1.03, thick: 1.12 },
    ...{ coat: 'folkGateLongCoat', torso: 'folkGateTorso', over: 'folkGateMantle' },
    ...{ face: 'folkFaceBeard', hair: C.hairGray, hat: 'folkGateCrest' },
    ...{ sleeve: times(C.iron, 0.42), cuff: times(C.iron, 0.8), legs: times(C.iron, 0.5) },
    held: [inHand('folkSpear')],
    move: guardMove,
  }),
  'npc.gateSmith': dress({
    ...SMITH,
    ...{ coat: 'folkGateShortCoat', torso: 'folkGateSmithTorso', over: 'folkGatePlates' },
    ...{ face: 'folkFaceShort', hair: C.hairDark, hat: 'folkGateCoif' },
    ...{ sleeve: times(C.iron, 0.42), cuff: times(C.hide, 0.8), legs: times(C.iron, 0.4) },
    held: [inHand('folkHammer')],
    move: later(smithMove, 4.4),
  }),
  'npc.gateGrocer': dress({
    ...GROCER,
    ...{ shoulder: 0.25, thick: 1.08 },
    ...{ coat: 'folkGateShortCoat', torso: 'folkGateGrocerTorso' },
    ...{ face: 'folkFaceShort', hair: C.hairDark, hat: 'folkGateCap' },
    ...{ sleeve: times(C.straw, 0.65), cuff: C.skin, legs: C.umber },
    held: [inHand('folkLadle'), onChest('folkMessPack')],
    move: stirMove,
  }),
  'npc.gateKeeper': dress({
    ...KEEPER,
    ...{ coat: 'folkGateLongCoat', torso: 'folkGateKeeperTorso', over: 'folkGatePlates' },
    ...{ face: 'folkFaceElder', hair: C.hairWhite, hat: 'folkGateSpire' },
    ...{ sleeve: times(C.iron, 0.42), cuff: times(C.iron, 0.7), legs: times(C.iron, 0.45) },
    held: [onWrist('folkKeys'), onChest('folkBackShield')],
    move: later(keeperMove, 1.2, 0.9),
  }),
}
