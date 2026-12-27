#!/usr/bin/env node
// 쇳울음 밸런스 검산. docs/03-balance.md의 수치를 다시 계산해 그 문서의 검산 표를 그대로 출력한다.
// 게임 코드가 아니다. 지형, 경로 찾기, 정확한 공격 도형이 없는 평면 모형이다. 실행: node docs/tools/balance-sim.mjs
// 의존성 없음. 난수는 xorshift32 수식을 직접 적은 것이고 시드가 고정돼 같은 Node에서 같은 표가 나온다.
const RUNS = Number(process.argv[2] ?? 200), SHIFT = Number(process.argv[3] ?? 0) // 표본 수, 시드 이동값

// ── 1. 수치 (문서 2~5, 10, 11절) ──────────────────────────────────────────
const LV = Array.from({ length: 12 }, (_, i) => i + 1)
const hammerBase = (il) => 10 * (1 + 0.04 * (il - 1))
const wOf = (lv, il = lv, dmg = 0) => hammerBase(il) * (1 + 0.06 * (lv - 1) + dmg)
const gloveLife = (il) => 8 + il
const lifeOf = (lv, il = lv, pct = 0) => 100 * (1 + 0.08 * (lv - 1) + pct) + gloveLife(il)
const apron = (il) => 10 + 2 * il
const armorMul = (armor, eLv) => (50 + 10 * eLv) / (50 + 10 * eLv + armor)
const dOf = (eLv) => 13 * (1 + 0.08 * (eLv - 1))
const xpOf = (eLv) => 10 * (1 + 0.3 * (eLv - 1))
const scrapOf = (eLv) => 2 * (1 + 0.1 * (eLv - 1))
const NEED = [370, 500, 1400, 1630, 1950, 2250, 2600, 2900, 2100, 2200, 4000] // 1→2 … 11→12
const HEAVY = 2.2, BEAT = 1.2, CRIT = 1.5, PLATE_CUT = 0.5, ELITE = { life: 2.5, dmg: 1.25, xp: 4 } // BEAT: 센박 방울 3타는 계열 1타의 1.2배
const HEAD = { // 주기, 1타 피해, 적중 열기, 호, 사거리, 3타 호, 3타 사거리, 기본 치명
  broad: { ko: '넓적메', per: 33, dmg: 1.375, heat: 6.5, arc: 170, reach: 3.3, arc3: 360, reach3: 3.4, crit: 0.05 },
  pick: { ko: '뾰족메', per: 24, dmg: 1, heat: 5, arc: 100, reach: 3.1, arc3: 120, reach3: 3.7, crit: 0.1 },
  twin: { ko: '쌍메', per: 18, dmg: 0.75, heat: 4.9, arc: 140, reach: 2.7, arc3: 360, reach3: 2.9, crit: 0.05 },
}
const FOE = { // 생명 등급, 속도, 반경, 보상 등급, 약한 공격 [예고, 피해, 쉼], 강한 공격, 강한 공격 비율, 공격 거리
  sh: { hp: 1, sp: 2.4, r: 0.45, pay: 1, weak: [28, 1, 90], strong: [54, 1.6, 190], ps: 0.25, at: 1.8 },
  lid: { hp: 1.5, sp: 2.6, r: 0.5, pay: 1.5, weak: [30, 0.8, 126], strong: [60, 1.8, 234], ps: 0.4, at: 1.8 },
  lu: { hp: 0.75, sp: 4.5, r: 0.5, pay: 1, weak: [24, 0.8, 84], strong: [36, 1.5, 228], ps: 0.7, at: 6 },
  ne: { hp: 0.75, sp: 3, r: 0.4, pay: 1.25, weak: [24, 0.5, 120], strong: [42, 1.4, 186], ps: 1, at: 12 },
  lump: { hp: 5, sp: 2, r: 0.8, pay: 6, weak: [54, 1.8, 165], strong: [66, 2.5, 240], ps: 0.5, at: 3 },
}
const BOSS = { // 생명은 같은 레벨 W의 배수. 공격 = [예고, 평균 피해, 다음 공격까지]
  mother: { ko: '숯어미', hp: 320, r: 1.1, med: 'ash', atk: [60, 1.5, 150] },
  keeper: { ko: '솥지기', hp: 416, r: 1.4, med: 'oil', atk: [60, 1.7, 160] },
  bellows: { ko: '큰풀무', hp: 248, r: 1.6, med: 'water', atk: [62, 1.7, 300] },
  tongue: { ko: '종의 혀 1막', hp: 408, r: 1.0, med: 'oil', atk: [66, 2.2, 138] },
}
const bandAs = (h, eng) => (h >= 75 || (h >= 50 && eng.includes('whiteMastery')) ? 0.3 : h >= 50 ? 0.2 : h >= 25 ? 0.1 : 0)
const period = (base, as) => Math.round(base / (1 + as))

function rng(seed) {
  let x = (seed * 2654435761) >>> 0 || 1
  const f = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 }
  for (let i = 0; i < 8; i++) f()
  return f
}

// ── 2. 교전 모형 ─────────────────────────────────────────────────────────
// 봇의 제약: 강한 공격의 75%를 구르고 그중 30%가 완벽 회피, 약한 공격은 40%를 맞는다. 표적을 바꿀 때 12틱을 쉰다.
function fight(o) {
  const R = rng(o.seed), p = o.p, H = HEAD[p.head], E = (s) => p.eng.includes(s), B = (s) => p.rat.includes(s)
  const W = wOf(p.lv, p.il, p.dmg), maxHp = lifeOf(p.lv, p.il), ang = (a, b) => Math.atan2(b.z - a.z, b.x - a.x)
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), alive = () => foes.filter((e) => e.hp > 0)
  const me = { x: 0, z: 0 }, foes = [], fields = [], log = []
  const c0 = o.carry ?? {}
  let t = 0, heat = c0.heat ?? 0, hp = maxHp * (c0.hp ?? 1), busy = 0, pend = null, combo = 0, lastHit = 0, safe = 0, boil = null, rolls = 2, rollAt = 0
  let flasks = c0.flasks ?? 3, lock = c0.lock ?? 0, last = null, taken = 0, drunk = 0, fizz = 0, moth = 0, groggy = 0, clock = 0, tempers = [], cd = {}
  const media = o.twoMedia ? [o.med[0], 1] : o.med
  const med = (r = R()) => (r < media[0] ? 'water' : r < media[0] + media[1] ? 'oil' : 'ash')
  for (const [k, n] of Object.entries(o.set ?? {})) for (let i = 0; i < n; i++) {
    const a = R() * 6.283, d = Math.sqrt(R()) * (3 + 0.35 * o.size), lv = o.eLv[0] + Math.floor(R() * (o.eLv[1] - o.eLv[0] + 1))
    const el = o.elite === k && i === 0
    foes.push({ k, ...FOE[k], x: 11 + d * Math.cos(a), z: d * Math.sin(a), lv, med: med(), elite: el || k === 'lump', plates: k === 'lump' ? 3 : 0,
      hp: (o.lifeMul ?? 1) * FOE[k].hp * 4 * wOf(lv) * (el && k !== 'lump' ? ELITE.life : 1), shield: k === 'lid', side: 0, stun: 0, cd: R() * 60, dot: {} })
  }
  if (o.boss) {
    const b = BOSS[o.boss]
    foes.push({ k: 'boss', x: 6, z: 0, sp: 2.4, r: b.r, lv: o.eLv[0], med: b.med, boss: true, elite: true, plates: 3, hp: b.hp * wOf(o.eLv[0]),
      weak: b.atk, strong: b.atk, ps: 1, at: 5, side: 0, stun: 0, cd: 60, dot: {} })
  }
  for (const e of foes) e.max = e.hp
  const white = () => heat >= 75 || (heat >= 50 && E('whiteMastery'))
  const temper = (k) => tempers.find((x) => x.k === k && x.end > t)?.s ?? 0
  const gain = (x) => {
    if (boil?.run) return
    heat = Math.min(100, heat + x)
    if (heat >= 100 && !boil && !o.noBoil) boil = { left: E('longBoil') ? 540 : 360, run: true }
  }
  const drop = (x) => { heat = Math.max(0, Math.floor(x * 10) / 10); boil = null }
  const hurt = (e, dmg, direct, burst) => { // 피해 = 기본 × 치명 × (1 + 받는 피해 증감의 합)
    if (e.hp <= 0) return
    const crit = direct && R() < H.crit + p.crit + [0, 0.1, 0.18, 0.25][temper('ash')] ? CRIT : 1
    const cut = e.plates > 0 && !burst && !white() ? PLATE_CUT : 0
    e.hp -= dmg * W * crit * (1 + (e.wet > t ? 0.2 : 0) - cut)
    if (e.hp > 0) return
    if (direct === 'hit') gain(E('strongFire') ? 14 : 8)
    if (B('spreadingTemper') && tempers.some((x) => x.end > t)) field(e, e.med)
  }
  const field = (at, m) => fields.push({ x: at.x, z: at.z, m, r: m === 'ash' ? 3 : m === 'furrow' ? 1.2 : 2.5, end: t + (m === 'furrow' ? 180 : 240) })
  const strike = (heavy, as3) => { // 약공격, 강공격, 센박의 3타
    const f = ang(me, last), third = combo % 3 === 0, arc = ((third ? H.arc3 : H.arc) * Math.PI) / 360, reach = third ? H.reach3 : H.reach
    const hot = heat >= 50 // 불고랑은 이 타격의 열기를 더하기 전의 열색으로 정한다
    let hit = false
    for (const e of alive()) {
      const d = dist(me, e), a = Math.abs(Math.atan2(Math.sin(ang(me, e) - f), Math.cos(ang(me, e) - f)))
      const ok = heavy && !as3 ? d * Math.cos(a) <= 4.2 + e.r && Math.abs(d * Math.sin(a)) <= 1.3 + e.r && a < 1.57 : d <= reach + e.r && a <= arc + 0.15
      if (!ok || (e.boss && !open(e))) continue
      if (e.shield && !white() && R() < 0.65) { if (heavy) { e.shield = false; e.stun = t + 60 } continue }
      if (e.shield && !white() && ++e.side >= 3) { e.shield = false; e.stun = t + 60 }
      hit = true
      hurt(e, as3 ? BEAT * H.dmg : heavy ? HEAVY : H.dmg, 'hit')
      if (!e.boss && !e.plates && (e.k === 'sh' || e.k === 'ne' || heavy)) { e.stun = Math.max(e.stun, t + (heavy ? 20 : 14)); e.atk = null }
    }
    if (!hit && !(o.boss === 'bellows' && !open(foes[0]))) return
    lastHit = t; busy += heavy ? 5 : 3
    gain(heavy ? 12 : H.heat)
    if (moth > 0) { gain(4); moth -= 2 }
    if (heavy && hot && hit) field(last, 'furrow')
    if (B('boilingLug') && boil?.run && !heavy) field(last, 'furrow')
  }
  const open = (e) => !o.boss || groggy > t || (o.boss === 'bellows' ? clock % 720 >= 560 : o.boss === 'tongue' ? clock % 276 < 150 : true)
  const burst = (at, r, dmg) => alive().filter((e) => dist(at, e) <= r + e.r).forEach((e) => hurt(e, dmg, false, true))
  const plan = (c) => { // c에게 담글 때 폭발로 죽는 적의 비율
    const h = heat, r = 2 + h / 25 + (E('wideQuench') ? 1.5 : 0), dmg = W * (1 + h / 20) * (boil ? 1.5 : 1) * (B('twiceQuench') ? 0.7 : 1)
    const ex = !c.plates && !c.boss && c.hp / c.max <= (h * (c.elite ? 0.3 : 0.6)) / 100, a = alive()
    return { ex, frac: a.filter((e) => (e === c && ex) || (dist(c, e) <= r + e.r && e.hp <= dmg)).length / a.length }
  }
  const quench = (c) => { pend = { at: t + 16, q: c, h: heat, perfect: !!boil }; busy = safe = t + 45 }
  const plunge = ({ q: c, h, perfect }) => {
    if (c.hp <= 0) { busy = t; return }
    const s = perfect ? 3 : h >= 75 ? 3 : h >= 50 ? 2 : 1, { ex } = plan(c), had = c.plates
    if (ex) c.hp = 0
    if (c.plates) { c.plates = Math.max(0, c.plates - s); if (!c.plates) { if (c.boss) groggy = t + 300; else c.stun = t + 240 } }
    const mul = (perfect ? 1.5 : 1) * (B('twiceQuench') ? 0.7 : 1) * (E('deepQuench') && (ex || had) ? 1.25 : 1)
    burst(c, 2 + h / 25 + (E('wideQuench') ? 1.5 : 0), (1 + h / 20) * mul)
    if (c.med === 'water') for (const e of alive()) if (!e.boss && !e.plates && dist(c, e) < 4) { const a = ang(c, e); e.x += 4 * Math.cos(a); e.z += 4 * Math.sin(a) }
    if (c.med !== 'water') field(c, c.med)
    const old = tempers.find((x) => x.k === c.med && x.end > t), end = t + (E('longTemper') ? 1800 : 1200)
    tempers = tempers.filter((x) => x.end > t && x !== old).concat({ k: c.med, s: Math.max(s, old?.s ?? 0), end }).slice(E('layeredTemper') ? -3 : -2)
    if (perfect && flasks < 3 && t >= lock) { flasks++; lock = t + 1800 }
    log.push({ h, perfect, ex })
    drop(B('twiceQuench') ? h / 2 : 0)
  }
  const want = (c, pl) => {
    const live = alive().length, windSoon = o.boss === 'mother' && t > 600 && (t - 600) % 480 > 440
    if (c.boss) return heat >= 25 && (windSoon || (boil ? 1 : heat >= (o.policy === 'freq' ? 50 : 75) && (c.plates || o.policy !== 'long')))
    const finish = pl.frac >= 0.75
    switch (o.policy) {
      case 'now': return true
      case 'white': return heat >= 75
      case 'boil': return !!boil && (finish || boil.left < 120)
      case 'finish': return finish
      case 'mixed': return flasks < 3 && t >= lock ? !!boil && (finish || boil.left < 120) : finish
      case 'long': return boil ? finish || boil.left < 60 : heat >= 75 && finish
      case 'freq': return heat >= 50 && (pl.ex || pl.frac >= 0.4)
      case 'layer': return (heat >= 75 && (pl.frac >= 0.4 || !temper(c.med))) || (heat >= 50 && finish) || live === 0
    }
  }
  const skill = (near) => {
    const from = E('redMastery') ? 25 : 50, use = (id, wait, fn) => {
      if (!p.skills.includes(id) || (cd[id] ?? 0) > t) return false
      const hot = heat >= from
      if (hot && !boil) heat -= E('redMastery') ? 7 : 10
      cd[id] = t + wait; busy = t + 24; lastHit = t; fn(hot); return true
    }
    const inR = (r) => alive().filter((e) => dist(me, e) <= r + e.r && !(e.shield && !white() && R() < 0.65) && open(e))
    if (near >= Math.min(3, alive().length) && !boil && heat < 70 && use('bellows', 260, (hot) => {
      for (const e of inR(6.25)) { hurt(e, 0.5, true); if (hot) e.burn = t + 180 }
      gain(30) })) return true
    // 도편수전에서는 끓음과 그로기가 아니면 달군 스킬에 열기를 태우지 않는다. 짧아진 재사용마다 태우면 담금 문턱에 닿지 못한다
    if (o.boss && !boil && groggy <= t) return false
    if (near >= Math.min(2, alive().length) && use('ring', 150, (hot) => {
      for (const e of inR(5)) hurt(e, 2, true)
      if (hot) for (const r of [7, 9]) for (const e of inR(r)) hurt(e, 1, true) })) return true
    return use('spark', 180, (hot) => { inR(10).slice(0, 3).forEach((e, i) => { hurt(e, i < 2 ? 1.6 : 0.8, true); if (hot) field(e, 'furrow') }) })
  }
  for (; t < (o.boss ? 36000 : 10800); t++) {
    const live = alive()
    if (!live.length || hp <= 0) break
    if (groggy <= t) { if (groggy === t && live[0].boss) live[0].plates = 3; clock++ }
    if (rolls < 2 && t >= rollAt) { rolls++; rollAt = t + 150 }
    if (temper('oil')) hp = Math.min(maxHp, hp + (maxHp * [0, 0.01, 0.015, 0.02][temper('oil')]) / 60)
    const prep = pend?.q && t < pend.at
    if (o.boss === 'mother' && t >= 600 && (t - 600) % 480 === 0 && !prep) { drop(0); moth = 6 }
    if (o.boss === 'keeper' && t % 420 === 300 && heat >= 50) { live[0].oil = t + 240; if (R() < 0.3) { hp -= 0.4 * dOf(live[0].lv); taken += 0.4 } }
    // 적
    let token = live.filter((e) => e.atk).length
    for (const e of live) {
      if (t % 30 === 0) {
        if (e.burn > t) hurt(e, 0.25)
        if (e.oil > t) hurt(e, 0.35)
        for (const m of ['oil', 'furrow']) if (fields.some((f) => f.m === m && f.end > t && dist(f, e) <= f.r + e.r)) hurt(e, m === 'oil' ? 0.35 : 0.3)
      }
      const inside = (m) => fields.some((f) => f.m === m && f.end > t && dist(f, e) <= f.r)
      if (t % 10 === 0) { e.slow = inside('ash'); if (inside('water')) e.wet = t + 10 }
      if (e.stun > t || e.hp <= 0 || (e.boss && groggy > t)) { e.atk = null; continue }
      const d = dist(me, e)
      if (e.atk) {
        if (t < e.atk.end) continue
        const strong = e.atk.s, dmg = (strong ? e.strong : e.weak)[1] * (e.elite && !e.boss && e.k !== 'lump' ? ELITE.dmg : 1)
        e.atk = null; e.cd = t + (strong ? e.strong : e.weak)[2]
        if (t < safe) continue
        if (strong && rolls > 0 && R() < 0.75) {
          rolls--; if (rollAt <= t) rollAt = t + 150
          busy = Math.max(busy, t) + 15; safe = t + 15
          if (R() < 0.3) { gain(B('counterRing') ? 25 : 10); for (const x of live) { if (x.atk) x.atk.end += 16; x.cd += 16 } }
        } else if (strong || R() < 0.4) {
          const got = (o.hitMul ?? 1) * dmg * dOf(e.lv) * armorMul(apron(p.il), e.lv) * (1 - [0, 0.1, 0.15, 0.2][temper('water')])
          hp -= got; taken += got / maxHp
          if (strong && !temper('water')) { busy = t + 18; pend = null }
        }
      } else if (d <= e.at + e.r && e.cd <= t && token < 4) { const s = R() < e.ps; e.atk = { s, end: t + (s ? e.strong : e.weak)[0] }; token++ }
      else if (d > (e.k === 'ne' ? 9 : 1.3 + e.r) && !(e.boss && o.boss !== 'mother' && o.boss !== 'keeper')) {
        const a = ang(e, me), s = (e.sp / 60) * (e.slow ? 0.6 : 1); e.x += s * Math.cos(a); e.z += s * Math.sin(a)
      }
      for (const b of live) if (b !== e && Math.abs(b.x - e.x) < 1.1 && Math.abs(b.z - e.z) < 1.1) {
        const g = dist(b, e); if (g < 1.1) { const a = g > 0.01 ? ang(b, e) : R() * 6.28; e.x += 0.05 * Math.cos(a); e.z += 0.05 * Math.sin(a) }
      }
    }
    // 끓음과 식음
    if (boil && !pend?.q) {
      boil.run = live.some((e) => dist(me, e) <= 12) && !(o.boss === 'bellows' && groggy <= t && clock % 720 < 480) // 모루에서는 주둥이가 12 m 밖이라 창이 멈춘다
      if (boil.run && --boil.left <= 0) {
        fizz++
        if (E('evenBoil') && !B('boilingLug')) drop(75)
        else { drop(0); if (B('boilingLug')) burst(me, 4, 3); else if (!o.softFizz) { busy = Math.max(busy, t + 60); pend = null } }
      }
    }
    if (!boil?.run && !prep) {
      const decay = t - lastHit > (E('afterglow') ? 240 : 120) && !(B('emberIron') && heat <= 25) ? 6 : 0, rate = Math.max(decay, o.cool ?? 0)
      heat = Math.max(0, heat - rate / 60); if (boil && heat < 100) boil = null
    }
    // 플레이어
    if (pend && t === pend.at) { const x = pend; pend = null; if (x.q) plunge(x); else strike(x.heavy, x.as3) }
    if (t < busy || pend) continue
    if (hp < 0.4 * maxHp && flasks > 0) { flasks--; drunk++; hp += 0.35 * maxHp; if (boil) drop(75); else drop(heat - 25); busy = t + 30; continue }
    const near = live.filter((e) => dist(me, e) <= 4 + e.r).length, as = bandAs(heat, p.eng) + p.as
    if (heat >= 25) {
      const c = live.filter((e) => dist(me, e) - e.r <= (B('farChain') ? 7 : 3.3) && open(e)).map((e) => ({ e, pl: plan(e) }))
        .sort((a, b) => (o.policy === 'layer' ? (temper(a.e.med) ? 1 : 0) - (temper(b.e.med) ? 1 : 0) : 0) || b.pl.ex - a.pl.ex || b.pl.frac - a.pl.frac)[0]
      if (c && want(c.e, c.pl)) { quench(c.e); continue }
    }
    const anvil = o.boss === 'bellows' && !open(live[0])
    if (!anvil && !(o.boss && !open(live[0])) && skill(near)) continue
    const foe = last && last.hp > 0 && dist(me, last) < 4 ? last : live.reduce((a, b) => (dist(me, a) <= dist(me, b) ? a : b))
    if (foe !== last) { last = foe; busy = t + (o.lag ?? 12); continue }
    if (o.boss && !anvil && !open(foe)) continue
    if (!anvil && dist(me, foe) - foe.r > H.reach - 0.2) { const a = ang(me, foe); me.x += 0.1133 * Math.cos(a); me.z += 0.1133 * Math.sin(a); continue }
    if (anvil && clock % 720 >= 480) continue // 멎은 뒤 8 m를 달리는 80틱
    const row = live.filter((e) => dist(me, e) < 3).length, heavy = !anvil && ((foe.shield && !white()) || (heat >= 50 && row >= 3 && combo % 4 === 3))
    const as3 = !heavy && B('downbeat') && (combo + 1) % 3 === 0
    combo++
    const len = period(heavy ? 54 : H.per, as)
    busy = t + len; pend = { at: t + Math.max(4, Math.round(len * (heavy ? 0.7 : 0.4))), heavy: heavy || as3, as3 }
  }
  return { sec: t / 60, log, n: foes.length, taken, drunk, fizz, win: hp > 0 && !alive().length, carry: { hp: hp / maxHp, flasks, lock: lock - t, heat } }
}

// 교전을 이어 붙인다. 사이에 65 m를 달리고(650틱), 생명·못물병·충전 잠금·열기를 넘긴다. 죽으면 새로 시작한다.
function chain(o, sizes, n) {
  let carry
  const out = []
  for (let i = 0; i < n; i++) {
    const size = sizes[i % sizes.length](i), r = fight({ ...o, size, set: o.mix(size), seed: o.seed * 1000 + i, carry })
    out.push({ ...r, slot: i % sizes.length })
    const c = r.carry
    carry = r.win ? { ...c, lock: c.lock - 650, heat: Math.max(0, c.heat - 53) } : undefined
  }
  return out
}

// ── 3. 표 ────────────────────────────────────────────────────────────────
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1), sum = (a) => a.reduce((x, y) => x + y, 0)
const f0 = (x) => String(Math.round(x)), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), pc = (x) => `${Math.round(x * 100)}%`
const sgn = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(Math.round(x * 100))}%`
const table = (id, title, head, rows) => console.log(`\n### ${id} ${title}\n\n| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}`)
const std = (n) => ({ sh: n - 2 * Math.round(n * 0.2), lid: Math.round(n * 0.2), lu: Math.round(n * 0.2) })
const SIZES = [(i) => 3 + (i % 3), (i) => 6 + (i % 4), (i) => 12 + (i % 7)], SETKO = ['소 3~5', '중 6~9', '대 12~18']

table('A1', '플레이어 곡선', ['레벨', '생명(기본값)', '집게장갑 포함', 'W', '다음 레벨까지', '누적 경험치'], LV.map((l) =>
  [l, f0(100 * (1 + 0.08 * (l - 1))), f0(lifeOf(l)), f1(wOf(l)), NEED[l - 1] ?? '—', sum(NEED.slice(0, l - 1))]))
table('A2', '장비 기본값', ['아이템 레벨', '넓적메 1타', '뾰족메 1타', '쌍메 1타', '앞치마 방어', '집게장갑 생명', '같은 레벨 적의 피해 경감'], LV.map((l) =>
  [l, ...['broad', 'pick', 'twin'].map((h) => f1(hammerBase(l) * HEAD[h].dmg)), apron(l), gloveLife(l), f1(100 * (1 - armorMul(apron(l), l))) + '%']))
const AFFIX = [['피해 %', 3, 5, 6, 10], ['공격 속도 %', 2, 4, 5, 8], ['생명 %', 4, 6, 8, 12], ['방어', 3, 5, 9, 14], ['치명 %p', 2, 4, 5, 8], ['이동 속도 %', 3, 4, 5, 8],
  ['처치 시 회복(생명)', 1, 2, 3, 5], ['쇳조각 %', 10, 15, 20, 30], ['강공격 열기', 2, 3, 4, 6], ['장판 지속 %', 15, 20, 30, 45]]
const span = (a, l) => [0, 1].map((i) => Math.round(a[1 + i] + ((a[3 + i] - a[1 + i]) * (l - 1)) / 11))
table('A3', '접사 범위', ['접사', ...LV.map(String)], AFFIX.map((a) => [a[0], ...LV.map((l) => span(a, l).join('~'))]))
const melt = [5, 12, 24].map((x) => (l) => Math.round(x * (1 + 0.1 * (l - 1)))), forge = [70, 100].map((x) => (l) => Math.round(x * (1 + 0.1 * (l - 1))))
table('A4', '분해와 재벼림(쇳조각)', ['아이템 레벨', '분해 흑철', '분해 적동', '분해 황동', '재벼림 적동', '재벼림 황동'], LV.map((l) => [l, ...melt.map((f) => f(l)), ...forge.map((f) => f(l))]))
table('A5', '적의 생명과 피해', ['레벨', '비틀쇠', '뚜껑지기', '튐쇠·쇠침꾼', '정예 비틀쇠', '덩이쇠', 'D(경감 전)', 'D(기본 앞치마 뒤)', '플레이어 생명 대비'], LV.map((l) => {
  const w = 4 * wOf(l), d = dOf(l) * armorMul(apron(l), l)
  return [l, f0(w), f0(1.5 * w), f0(0.75 * w), f0(ELITE.life * w), f0(5 * w), f1(dOf(l)), f1(d), f1((100 * d) / lifeOf(l)) + '%'] }))
table('A6', '적의 경험치 / 쇳조각', ['레벨', '비틀쇠·튐쇠', '쇠침꾼', '뚜껑지기', '나방 1마리', '정예(비틀쇠)', '덩이쇠'], LV.map((l) =>
  [l, ...[1, 1.25, 1.5, 0.1, ELITE.xp, 6].map((g) => `${Math.round(g * xpOf(l))} / ${g < 1 ? 0 : Math.round(g * scrapOf(l))}`)]))

// 열기 경제: 제자리에서 약공격만 적중시킬 때
const climb = (h, goal, { kill = 0, cool = 0, as = 0, moth = 0 } = {}) => {
  let heat = 0, t = 0, n = 0
  while (heat < goal && n < 200) {
    if (n) { const d = period(HEAD[h].per, bandAs(heat, []) + as) + 3; t += d; heat = Math.max(0, heat - (cool * d) / 60) }
    heat += HEAD[h].heat + (kill && (n + 1) % kill === 0 ? 8 : 0) + (n < moth ? 4 : 0); n++
  }
  return n < 200 ? { s: t / 60, n } : null
}
const HK = ['broad', 'pick', 'twin'], show = (r) => (r ? `${f1(r.s)}초(${r.n}타)` : '닿지 않음')
table('H1', '첫 적중부터 열색까지', ['계열', '조건', '적열 25', '황열 50', '백열 75', '끓음 100'], HK.flatMap((h) => [['처치 없음', {}], ['비틀쇠를 이어 처치', { kill: Math.ceil(4 / HEAD[h].dmg) }], ['처치 없음, 공격 속도 +15%', { as: 0.15 }]]
  .map(([ko, c]) => [HEAD[h].ko, ko, ...[25, 50, 75, 100].map((g) => show(climb(h, g, c)))])))
table('H2', '식힘 효과 아래의 순 획득(흑열, 처치 없음)', ['계열', '효과 없음', '식힘 정예·바람 −3', '둑 −20', '바람 구간에서 백열까지'], HK.map((h) => {
  const g = (HEAD[h].heat * 60) / (HEAD[h].per + 3); return [HEAD[h].ko, ...[0, 3, 20].map((c) => (g - c < 0 ? '−' : '+') + f1(Math.abs(g - c)) + '/초'), show(climb(h, 75, { cool: 3 }))] }))
table('H3', '달리는 동안의 식음', ['거리 m', '시간 초', '잃는 열기', '100에서 도착하면', '75에서', '잔열 문양이면(100에서)'], [30, 65, 70, 125, 150].map((m) => {
  const s = m / 6.8, l = Math.max(0, s - 2) * 6; return [m, f1(s), f0(l), f0(Math.max(0, 100 - l)), f0(Math.max(0, 75 - l)), f0(Math.max(0, 100 - Math.max(0, s - 4) * 6))] }))
const within = (h, sec, c) => { let g = 1; while (g <= 100 && (climb(h, g, c)?.s ?? 99) <= sec) g++; return g - 1 }
table('H4', '숯어미와 큰풀무의 창', ['계열', '재바람 뒤 25까지', '재바람 사이 6.2초에 닿는 열기', '나방 넷을 쓸면', '모루에서 75까지', '바람 8초 가운데 남는 시간'], HK.map((h) => {
  const a = climb(h, 75); return [HEAD[h].ko, show(climb(h, 25)), within(h, 6.2), within(h, 6.2, { moth: 2 }), show(a), f1(8 - a.s) + '초'] }))
// 처치 시간
const CASE = [['비틀쇠', 4, 0], ['뚜껑지기(옆)', 6, 0], ['튐쇠·쇠침꾼', 3, 0], ['정예 비틀쇠', 10, 0], ['덩이쇠(판 3장, 담금 전)', 20, 0.5]]
table('K1', '약공격만으로 하나를 죽이는 데 드는 시간(흑열에서 시작, 치명 제외)', ['적', '생명', ...HK.map((h) => HEAD[h].ko)], CASE.map(([ko, hp, cut]) => [ko, `${hp}W`, ...HK.map((h) => {
  let heat = 0, left = hp, t = 0, n = 0
  while (left > 1e-9) { if (n) t += period(HEAD[h].per, bandAs(heat, [])) + 3; left -= HEAD[h].dmg * (heat >= 75 ? 1 : 1 - cut); heat = Math.min(99, heat + HEAD[h].heat); n++ }
  return `${f1(t / 60)}초(${n}타)` })]))
const STAGE = [['못골 끝', 3, [2, 2], 1, 0, 0, 0, [0.65, 0]], ['첫째 지역', 4, [3, 4], 1, 0.04, 0, 0, [0.35, 0.3]], ['둘째 지역', 6, [5, 6], 2, 0.05, 0.04, 0, [0.35, 0.3]],
  ['셋째 지역', 8, [7, 8], 3, 0.07, 0.06, 0.04, [0.35, 0.3]], ['안뜰', 10, [9, 11], 3, 0.08, 0.1, 0.05, [0.2, 0.4]]]
const BUILD = {
  long: { ko: '긴 백열', head: 'pick', eng: [[3, 'afterglow'], [5, 'deepQuench'], [7, 'longTemper'], [9, 'longBoil'], [11, 'whiteMastery']], rat: ['downbeat', 'boilingLug', 'firstCry'], skills: ['ring', 'spark', 'bellows'] },
  freq: { ko: '잦은 담금', head: 'twin', eng: [[3, 'strongFire'], [5, 'deepQuench'], [7, 'longTemper'], [9, 'evenBoil'], [11, 'redMastery']], rat: ['twiceQuench', 'emberIron', 'farChain'], skills: ['ring', 'bellows', 'spark'] },
  layer: { ko: '겹뜨임', head: 'broad', eng: [[3, 'strongFire'], [5, 'wideQuench'], [7, 'layeredTemper'], [9, 'evenBoil'], [11, 'redMastery']], rat: ['spreadingTemper', 'oldTemperStone', 'counterRing'], skills: ['ring', 'bellows', 'spark'] } }
const make = (b, [, lv, , ring, dmg, as, crit], i) => ({ head: b.head, lv, il: lv - 1, dmg, as, crit, eng: b.eng.filter(([l]) => l <= lv).map((x) => x[1]), rat: b.rat.slice(0, ring), skills: b.skills.slice(0, i + 1) })
const chains = (o, n = 12) => Array.from({ length: Math.round(o.runs ?? RUNS / 4) }, (_, s) => chain({ mix: std, ...o, seed: s + 1 + SHIFT }, SIZES, n)).flat()
const secs = (rs, k) => mean(rs.filter((r) => r.slot === k && r.win).map((r) => r.sec))
let worst = 0, bossWorst = 0, winLow = 1
const bossAll = {}
const packSec = STAGE.map(() => [0, 0, 0])
table('K2', '대표 빌드의 교전 시간(모형, 초)과 평균 대비 편차', ['단계', '세트', '긴 백열', '잦은 담금', '겹뜨임', '평균'], STAGE.flatMap((s, i) => {
  const rs = Object.entries(BUILD).map(([k, b]) => chains({ p: make(b, s, i), eLv: s[2], med: s[7], policy: k }))
  return SETKO.map((ko, k) => { const v = rs.map((r) => secs(r, k)), m = mean(v); packSec[i][k] = m
    v.forEach((x) => { worst = Math.max(worst, Math.abs(x / m - 1)) }); return [s[0], ko, ...v.map((x) => `${f1(x)} (${sgn(x / m - 1)})`), f1(m)] }) }))

// 담금 분포: M1 전투 상자(레벨 1, 접사·문양·방울 없음, 울림쇠와 풀무 숨)
const M1 = { lv: 1, il: 1, dmg: 0, as: 0, crit: 0, eng: [], rat: [], skills: ['ring', 'bellows'] }
const box = (policy, head = 'pick', o = {}) => chains({ runs: RUNS / 2, p: { ...M1, head }, eLv: [1, 1], med: [0.34, 0.33], policy, ...o })
const split = (rs) => { const l = rs.flatMap((r) => r.log); return [(x) => x.h < 50, (x) => x.h >= 50 && x.h < 75, (x) => x.h >= 75 && !x.perfect, (x) => x.perfect].map((f) => pc(l.filter(f).length / (l.length || 1))) }
const line = (rs) => [...split(rs), ...[0, 1, 2].map((k) => f1(secs(rs, k))), f2(mean(rs.map((r) => r.log.length))), pc(mean(rs.map((r) => r.taken))), pc(mean(rs.map((r) => +r.win)))]
const QH = ['적열', '황열', '백열(완전 아님)', '완전', '소 초', '중 초', '대 초', '교전당 담금', '교전당 잃은 생명', '생존']
table('Q1', '정책별 담금 분포(뾰족메)', ['정책', ...QH], [['now', '곧바로 담금'], ['white', '백열까지 달굼'], ['boil', '끓음에서만 담금(끓음을 노림)'], ['finish', '마무리'], ['mixed', '**혼합(관문)**']].map(([k, ko]) => [ko, ...line(box(k))]))
table('Q2', '혼합 정책의 계열별 분포', ['계열', ...QH], HK.map((h) => [HEAD[h].ko, ...line(box('mixed', h))]))
table('Q3', '축소안의 영향(혼합 정책, 뾰족메)', ['안', ...QH], [['원안', {}], ['헛김 경직 제거', { softFizz: true }], ['매질 2종', { twoMedia: true }], ['끓음 제거', { noBoil: true }]].map(([ko, o]) => [ko, ...line(box('mixed', 'pick', o))]))
table('Q4', '혼합 정책의 민감도(뾰족메)', ['바꾼 것', ...QH], [['적 생명 −20%', { lifeMul: 0.8 }], ['적 생명 +20%', { lifeMul: 1.2 }], ['적 피해 −30%', { hitMul: 0.7 }], ['적 피해 +30%', { hitMul: 1.3 }], ['표적 전환 지연 12 → 36틱', { lag: 36 }]].map(([ko, o]) => [ko, ...line(box('mixed', 'pick', o))]))

// 진행: 지역마다 [이름, 이동 m, 길 위 무리 수, 길 위 처치, 야영지 처치, 제단 처치, 평균 보상 등급, 정예 보상 등급 목록, 1회성 등급, 목표 분, 고정 시간 분]
// 1회성 등급: 곁종 4, 상자 6, 모루 제단 10, 도편수 20, 시렁 12, 비문 4
const SMALL = 4, MID = 8, BIG = 13, ROAD = 0.6 * SMALL + 0.35 * MID + 0.05 * BIG, YARD = 0.3 * SMALL + 0.5 * MID + 0.2 * BIG
const ZONE = {
  pond: ['못골', 690, 9, 36, 7, 13, 1.08, [4], 4 + 4 + 6 + 10, 15, 0.5 * 3 + 2.5 + 3],
  wood: ['숯막 숲', 1136, 12, 12 * ROAD, 24, 17, 1.08, [4, 4, 4, 4], 8 + 12 + 10, 22, 0.5 * 3 + 5 + 3 + 4],
  slag: ['찌끼벌', 1142, 12, 12 * ROAD, 24, 17, 1.18, [4, 4, 4, 6, 6], 8 + 12 + 10, 22, 0.5 * 3 + 5 + 3 + 4],
  ridge: ['식은 능선', 1248, 12, 12 * ROAD, 24, 17, 1.16, [4, 4, 4, 6], 8 + 12 + 10, 22, 0.5 * 3 + 5 + 3 + 4],
  yard: ['대주조당', 430, 11, 11 * YARD, 12, 0, 1.16, [4, 4, 4, 6], 6, 18, 0.5 + 2.5 + 6],
}
const OPT = [[3, 13, [4], 18], [2, 17, [4], 18], [2, 18, [6], 18], [1, 23, [6], 18], [3, 15, [], 10], [3, 17, [], 10], [3, 8 + 6 * ROAD, [4], 4 + 16]] // [열리는 단, 일반, 정예, 1회성]: 굴 4, 고개 제단 2, 잔교·둘레길·비문
const kills = (z) => z[3] + z[4] + z[5], ZS = Object.values(ZONE)
const HUMAN = 2, packAvg = (i, w) => sum(packSec[i].map((x, k) => x * w[k])) * HUMAN, mid = [0, 1, 2].map((k) => mean([1, 2, 3].map((i) => packSec[i][k])))
const zoneMin = (k, z) => { const w = k === 'pond' ? [8 / 9, 1 / 9, 0] : k === 'yard' ? [0.3, 0.5, 0.2] : [0.6, 0.35, 0.05], s = (k === 'pond' ? packAvg(0, w) : k === 'yard' ? packAvg(4, w) : sum(mid.map((x, i) => x * w[i])) * HUMAN) + 4
  return [z[1] / 360, (z[2] * s) / 60, z[10]] }
table('P1', '처치 수 기준선(주 진행)', ['지역', '길 위', '야영지', '제단', '정예', '보스', '합', '분당 처치'], [...ZS.map((z, i) => [z[0], f0(z[3]), z[4], z[5], z[7].length, i ? 1 : 0, f0(kills(z) + z[7].length + (i ? 1 : 0)), f1((kills(z) + z[7].length) / z[9])]),
  ['**합**', f0(sum(ZS.map((z) => z[3]))), sum(ZS.map((z) => z[4])), sum(ZS.map((z) => z[5])), sum(ZS.map((z) => z[7].length)), 4, f0(sum(ZS.map((z) => kills(z) + z[7].length)) + 4), f1(sum(ZS.map((z) => kills(z) + z[7].length)) / 105)]])
table('P2', '지역별 소요 시간(분)', ['지역', '이동', '길 위 교전', 'POI(설계 시간)', '합', '목표', '남는 시간'], Object.entries(ZONE).map(([k, z]) => { const m = zoneMin(k, z), a = sum(m); return [z[0], ...m.map(f1), f1(a), z[9], f1(z[9] - a)] }))
const run = (order, { road = 1, opt = 'none' } = {}) => {
  let xp = 0, k = 0, left = opt === 'none' ? [] : [...OPT]
  const at = [], pre = [], lvl = () => { let l = 1, x = xp; while (l < 12 && x >= NEED[l - 1]) x -= NEED[l++ - 1]; return l + (l < 12 ? x / NEED[l - 1] : 0) }
  const base = () => Math.max(3 + 2 * k, Math.min(Math.floor(lvl()) - 2, 9))
  const some = (n, pay, el, once, fix) => { for (let i = 0; i < 10; i++) { const b = fix ?? base(); xp += (n * pay * xpOf(fix ? fix : b + 0.5) + sum(el) * xpOf(fix ? Math.ceil(fix) : b + 1) + once * xpOf(fix === 1.5 ? 1 : b)) / 10 } }
  const extra = (stage) => { for (const o of left.filter((o) => opt === 'early' && o[0] >= stage)) some(o[1], 1.12, o[2], o[3]); if (opt === 'early') left = left.filter((o) => o[0] < stage) }
  some(36 * road + 20, 1.08, [4], 24, 1.5); at.push(lvl()); extra(3)
  for (const id of order) { const z = ZONE[id]; some(z[3] * road + z[4] + z[5], z[6], z[7], z[8]); pre.push([base(), Math.floor(lvl())]); xp += 20 * xpOf(base() + 2); k++; at.push(lvl()); extra(3 - k) }
  if (opt === 'late') for (const o of left) some(o[1], 1.12, o[2], o[3])
  const y = ZONE.yard; some(y[3] * road + y[4], y[6], y[7], y[8], 10); at.push(lvl())
  return { at, pre }
}
const ORD = [['wood', 'slag', 'ridge'], ['wood', 'ridge', 'slag'], ['slag', 'wood', 'ridge'], ['slag', 'ridge', 'wood'], ['ridge', 'wood', 'slag'], ['ridge', 'slag', 'wood']]
table('P3', '레벨 도달(여섯 순서의 최소~최대, 소수는 다음 레벨까지의 진행)', ['경우', '쐐기문', '첫째 쐐기', '둘째 쐐기', '셋째 쐐기', '종의 혀 앞'], [['**목표**', 3, 5, 7, 9, '11 (선택까지 다 하면 12)'],
  ...[['주 진행만', {}], ['길 위 무리의 20%를 지나침', { road: 0.8 }], ['길 위 무리를 40% 더 잡음', { road: 1.4 }], ['선택 콘텐츠를 열리는 대로', { opt: 'early' }], ['선택 콘텐츠를 안뜰 앞에 몰아서', { opt: 'late' }]].map(([ko, o]) => {
    const rs = ORD.map((x) => run(x, o).at); return [ko, ...rs[0].map((_, i) => { const v = rs.map((r) => Math.floor(r[i] * 100) / 100); return `${f2(Math.min(...v))}~${f2(Math.max(...v))}` })] })])
table('P4', '세 지역의 순서별 적 레벨(일반 / 정예 / 도편수, 괄호는 도편수 앞의 플레이어 레벨)', ['순서', '숯막 숲', '찌끼벌', '식은 능선'], ORD.map((o) => { const { pre } = run(o)
  return [o.map((k) => ZONE[k][0]).join(' → '), ...['wood', 'slag', 'ridge'].map((k) => { const [b, p] = pre[o.indexOf(k)]; return `${b}~${b + 1} / ${b + 1} / ${b + 2} (${p})` })] }))

// 전리품
const pondK = kills(ZONE.pond), outK = sum(ZS.slice(1).map(kills)), outE = sum(ZS.slice(1).map((z) => z[7].length)), optK = sum(OPT.map((o) => o[1])), optE = sum(OPT.map((o) => o[2].length))
const TIER = [[0.7, 0.3, 0], [0.4, 0.6, 0], [0.5, 0.38, 0.12], [0.2, 0.5, 0.3], [0.1, 0.5, 0.4], [0, 0.4, 0.6]]
const drops = (all, common = 0.07) => [pondK * common, 1 + 2, (outK + (all ? optK : 0)) * common, outE + (all ? optE : 0), (7 + (all ? 4 : 0)) * 2, 9]
const tally = (c) => [0, 1, 2].map((t) => sum(c.map((n, i) => n * TIER[i][t])))
table('D1', '회차당 장비 기대값(점)', ['경우', '일반 적', '정예', '상자', '도편수', '합', '흑철', '적동', '황동', '가방 16칸이 차는 횟수'], [['주 진행만', 0, 0.07], ['선택까지', 1, 0.07], ['주 진행, 일반 드롭 없음', 0, 0], ['선택까지, 일반 드롭 없음', 1, 0]].map(([ko, all, c]) => {
  const d = drops(all, c), n = sum(d); return [ko, f1(d[0] + d[2]), f0(1 + d[3]), f0(2 + d[4]), 9, f0(n), ...tally(d).map((x) => `${f0(x)} (${pc(x / n)})`), f1(n / 16)] }))
// 원하는 하나까지의 평균 = 1 ÷ 확률. 남은 접사와 같은 종류를 빼고, 규칙형의 무게는 절반이다. [수치형 수, 규칙형 수]
const purse = (all, c) => { const L = 7, kill = 1.1 * (pondK * scrapOf(1.5) + (outK + (all ? optK : 0)) * scrapOf(L)) + 4.5 * (outE + (all ? optE : 0)) * scrapOf(L), t = tally(drops(all, c)), got = sum(t), keep = 1 - 9 / got
  return [kill, sum(t.map((n, i) => n * keep * melt[i](L)))] }
table('D2', '쇳조각 수입과 재벼림', ['경우', '처치', '분해(9점은 남김)', '합', '재벼림 평균 비용', '재벼림 횟수', '원하는 수치형 하나까지(메머리 / 앞치마 / 집게장갑)'], [['주 진행만', 0, 0.07], ['선택까지', 1, 0.07], ['주 진행, 일반 드롭 없음', 0, 0]].map(([ko, a, c]) => { const [k, m] = purse(a, c), cost = (forge[0](8) + forge[1](8)) / 2; return [ko, f0(k), f0(m), f0(k + m), f0(cost), f1((k + m) / cost), [[4, 1], [4, 1], [5, 2]].map(([n, r]) => f1(n - 1 + r / 2)).join(' / ') + '회'] }))

// 보스
const WHEN = [['첫째', STAGE[1], 1], ['둘째', STAGE[2], 2], ['셋째', STAGE[3], 3]], pre = run(ORD[0]).pre, TRIO = ['mother', 'keeper', 'bellows']
table('B1', '보스의 생명', ['보스', '배수', '첫째(레벨 5)', '둘째(7)', '셋째(9)', '종의 혀(11)'], Object.entries(BOSS).map(([k, b]) => [b.ko, `${b.hp}W`, ...(k === 'tongue' ? ['—', '—', '—', f0(b.hp * wOf(11))] : [5, 7, 9].map((l) => f0(b.hp * wOf(l))).concat('—'))]))
const duel = (boss, p, eLv, policy) => { const rs = Array.from({ length: RUNS }, (_, i) => fight({ boss, p, eLv: [eLv, eLv], med: [0, 0], policy, seed: i + 1 + SHIFT })), w = rs.filter((r) => r.win); return [mean(w.map((r) => r.sec)), w.length / RUNS, mean(rs.map((r) => r.taken)), mean(rs.map((r) => r.log.length))] }
table('B2', '보스전(모형 초 / 승률 / 잃은 생명의 합 ÷ 최대 생명)', ['시점', '플레이어', '도편수', '빌드', '숯어미', '솥지기', '큰풀무', '세 보스의 편차'], WHEN.flatMap(([ko, s, i], n) => Object.entries(BUILD).map(([k, b]) => {
  const lv = pre[n][1], p = { ...make(b, s, i), lv, il: lv - 1, eng: b.eng.filter(([l]) => l <= lv).map((e) => e[1]) }, r = TRIO.map((x) => duel(x, p, pre[n][0] + 2, k)), m = mean(r.map((x) => x[0]))
  r.forEach((x, j) => { (bossAll[ko] ??= []).push([j, x[0]]) }); for (const x of r) { bossWorst = Math.max(bossWorst, Math.abs(x[0] / m - 1)); winLow = Math.min(winLow, x[1]) }
  return [ko, lv, pre[n][0] + 2, b.ko, ...r.map((x) => `${f0(x[0])} / ${pc(x[1])} / ${f1(x[2])}`), r.map((x) => sgn(x[0] / m - 1)).join(' ')] })))
table('B3', '종의 혀 1막(모형 초 / 승률 / 잃은 생명)', ['빌드', '플레이어 10', '플레이어 11'], Object.entries(BUILD).map(([k, b]) => [b.ko, ...[10, 11].map((lv) => { const x = duel('tongue', { ...make(b, STAGE[4], 4), lv, il: lv - 1, eng: b.eng.filter(([l]) => l <= lv).map((e) => e[1]) }, 11, k); (bossAll['종의 혀 ' + lv] ??= []).push([3, x[0]]); return `${f0(x[0])} / ${pc(x[1])} / ${f1(x[2])}` })]))
table('B4', '종의 혀 2막의 길이(초, 뾰족메가 백열에서 초당 14.3)', ['두드리는 시간의 비율', '파도의 0%가 닿음', '30%', '60%'], [0.4, 0.5, 0.6].map((d) => [pc(d), ...[0, 0.3, 0.6].map((c) => f0(600 / (d * 14.3 - (c * 6 * 10) / 15)))]))
const off = (v) => { const m = mean(v); return Math.max(...v.map((x) => Math.abs(x / m - 1))) }, byBoss = Math.max(...Object.values(bossAll).flatMap((a) => [0, 1, 2, 3].map((j) => a.filter((x) => x[0] === j).map((x) => x[1])).filter((v) => v.length).map(off)))
const pooled = Math.max(...WHEN.map(([k]) => off(bossAll[k].map((x) => x[1]))))
const gate = split(box('mixed')).map(parseFloat), main = ORD.map((o) => run(o).at), all = ORD.flatMap((o) => ['early', 'late'].map((opt) => run(o, { opt }).at[4])), ok = (x) => (x ? '안' : '**밖**')
table('Z', '판정(모형)', ['기준', '값', '합격선', '결과'], [['혼합 정책의 완전 담금', gate[3] + '%', '25~50%', ok(gate[3] >= 25 && gate[3] <= 50)], ['적열·황열·백열(완전 아님)의 최대', Math.max(...gate.slice(0, 3)) + '%', '60% 이하', ok(Math.max(...gate.slice(0, 3)) <= 60)],
  ['빌드 3종의 교전 시간 편차', pc(worst), '20% 이하', ok(worst <= 0.2)], ['같은 시점·같은 빌드에서 세 도편수의 편차', pc(bossWorst), '30% 이하', ok(bossWorst <= 0.3)], ['같은 시점, 빌드까지 섞은 아홉 판의 편차', pc(pooled), '참고, 관문 아님', '—'], ['같은 도편수·같은 시점에서 빌드 3종의 편차(종의 혀 1막 포함)', pc(byBoss), '30% 이하(조율 목표)', ok(byBoss <= 0.3)], ['도편수전 승률의 최소', pc(winLow), '60% 이상', ok(winLow >= 0.6)],
  ['주 진행의 레벨(버림)', [...new Set(main.map((a) => a.map(Math.floor).join('·')))].join(' / '), '3·5·7·9·11', ok(main.every((a) => a.map(Math.floor).join() === '3,5,7,9,11'))], ['선택까지 다 한 레벨', f0(Math.min(...all)), '12', ok(all.every((x) => x >= 12))]])
