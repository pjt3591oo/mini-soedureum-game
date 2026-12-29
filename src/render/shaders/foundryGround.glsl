// 대주조당 안뜰의 땅과 돌(02의 4.5절, 04의 9.3절). 큰 판석이 먼동종을 가운데로 둥글게 깔려 줄눈이 모두 종으로 모이고,
// 그 위로 굳은 쇳물 줄기가 흐른다. 알베도 0.068~0.135를 지킨다.
// 휘도가 1인 색: 쇳빛이 밴 돌, 식은 쇠, 세계 녹청
const vec3 FOUNDRY_TONE = vec3(1.02, 1.0, 0.95);
const vec3 IRON_TONE = vec3(1.04, 0.99, 0.98);
const vec3 PATINA_TONE = vec3(0.29, 1.21, 0.98);

#ifdef WILD
// 안뜰의 가운데와 반경, 먼동종의 자리. 반경이 0이면 안뜰이 없다
uniform vec3 uFoundry;
uniform vec2 uGreatBell;
const float RUN_REACH = 4.0;
const float RUN_LEAST = 0.1;
/** 판석 한 줄의 폭(m) */
const float COURSE = 2.7;

float foundryShare(vec2 p, float run) {
  if (run < 0.05) return 0.0;
  return clamp(0.5 + (uFoundry.z - distance(p, uFoundry.xy)) / 4.0, 0.0, 1.0);
}

// `run`은 가장 가까운 줄기까지의 거리를 담은 값이다(build/foundryFloor.ts)
void foundryGround(inout Ground g, vec2 p, float px, float edge, float share, float run, float shelter) {
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);
  vec4 fine = grainAt(p / 1.7, dx / 1.7, dy / 1.7);
  vec4 broad = grainAt(p.yx / 7.3, dx.yx / 7.3, dy.yx / 7.3);
  if (share <= 0.0) return;
  float soft = max(px, 0.012);
  vec2 bent = p - uGreatBell + 0.16 * (vec2(valueNoise(p / 0.9, 201u), valueNoise(p / 0.9, 202u)) - 0.5);
  float away = max(length(bent), 1e-3);
  vec2 inward = -bent / away;
  vec2 around = vec2(-inward.y, inward.x);

  // 종을 두른 줄. 줄이 멀어질수록 판의 수가 두 배로 늘어 폭이 2.9~5.8 m에 머문다
  float row = floor(away / COURSE);
  float turn = atan(bent.y, bent.x) / 6.2831853 + 0.5;
  float whole = 6.2831853 * (row + 0.5) * COURSE;
  float count = 8.0 * exp2(max(floor(log2(whole / 23.2)), 0.0));
  float at = min(turn, 0.999999) * count;
  ivec2 id = ivec2(int(floor(at)), int(row)) + 512;
  float width = 6.2831853 * away / count;
  vec2 ends = vec2(fract(at) * width, fract(away / COURSE) * COURSE);
  vec2 far = vec2(width, COURSE) - ends;
  // 넷에 하나는 가로로 한 번 더 갈라져 줄이 기계로 찍은 것처럼 보이지 않는다
  if (hash01(id, 203u) < 0.28) {
    float cut = width * mix(0.36, 0.64, hash01(id, 204u));
    if (ends.x < cut) far.x = cut - ends.x;
    else {
      ends.x -= cut;
      id.x += 4096;
    }
  }
  vec2 near = min(ends, far);
  float d = min(near.x, near.y);
  // 모서리의 이가 빠졌다
  float corner = 0.1 + 0.3 * hash01(id, 205u) * hash01(id, 206u);
  vec2 q = max(corner - near, 0.0);
  if (q.x > 0.0 && q.y > 0.0) d = corner - length(q);
  d += 0.09 * min(fine.b + 0.1, 0.0);
  float joint = 0.028 + 0.022 * hash01(id, 207u);
  float open_ = 1.0 - smoothstep(joint, joint + soft, d);
  float bevel = (1.0 - smoothstep(joint, joint + 0.13, d)) * (1.0 - open_);
  vec2 side = near.x < near.y ? around * (ends.x < far.x ? 1.0 : -1.0) : -inward * (ends.y < far.y ? -1.0 : 1.0);

  float tone = 0.3 * (hash01(id, 208u) - 0.5) + 0.42 * fine.b + 0.26 * broad.a + 0.1 * bevel;
  vec2 slope = (vec2(hash01(id, 209u), hash01(id, 210u)) - 0.5) * 0.26 * (1.0 - open_);
  slope += 0.42 * fine.rg + 0.28 * broad.rg - side * bevel * 0.45;
  float cavity = 1.0 - 0.6 * open_;
  // 여섯에 하나는 길게 금이 갔다
  if (hash01(id, 211u) < 0.17) {
    vec2 middle = 0.5 * (ends - far);
    float lean = 6.2831853 * hash01(id, 212u);
    float wander = 0.42 * (valueNoise(p * 2.1, 213u) - 0.5) + 0.12 * (valueNoise(p * 8.0, 214u) - 0.5);
    float crack = 1.0 - smoothstep(0.014, 0.014 + soft, abs(dot(middle, vec2(cos(lean), sin(lean))) + wander));
    cavity *= 1.0 - 0.5 * crack * min(1.0, 0.04 / px);
  }

  // 천장의 돌이 떨어져 박살 난 자리. 판이 잘게 부서지고 가운데는 돌가루다
  ivec2 lot = ivec2(floor(p / 15.0));
  if (hash01(lot, 215u) < 0.6) {
    vec2 hit = (vec2(lot) + 0.25 + 0.5 * vec2(hash01(lot, 216u), hash01(lot, 217u))) * 15.0;
    float reach = mix(1.3, 2.7, hash01(lot, 218u));
    float from = distance(p, hit) + 0.9 * (valueNoise(p / 0.8, 219u) - 0.5);
    float crushed = 1.0 - smoothstep(reach - 0.25, reach + 0.1, from);
    if (crushed > 0.0) {
      vec2 shard = crustCells((p + 0.3 * valueNoise(p / 0.5, 229u)) / vec2(0.5, 0.66), 220u);
      float gap = 1.0 - smoothstep(0.04, 0.09 + soft, shard.x);
      tone = mix(tone, 0.42 * (shard.y - 0.5) + 0.55 * fine.b - 0.12, crushed);
      slope = mix(slope, (vec2(shard.y, fract(shard.y * 7.3)) - 0.5) * 0.9 + 0.3 * fine.rg, crushed);
      cavity = mix(cavity, 1.0 - 0.62 * gap, crushed);
    }
  }

  // 그을음은 넓게 내려앉고 벽 밑에 짙다
  float soot = smoothstep(0.02, 0.4, blotch(p + 140.0, 13.0) + 0.3 * shelter);
  tone -= 0.2 * soot;
  float y = clamp(0.118 * (1.0 + tone), 0.068, 0.135);
  // 녹청은 종에서 흘러내린 물을 따라 줄눈과 종 둘레에만 배었다. 예고의 청록과 섞이지 않게 옅게 둔다
  float patina = smoothstep(0.42, 0.75, valueNoise(p / 3.7, 221u) + 0.3 * open_ + 0.35 * (1.0 - smoothstep(6.0, 20.0, away)) - 0.12);
  vec3 stone = mix(FOUNDRY_TONE, PATINA_TONE, 0.09 * patina);

  // ── 굳은 쇳물 줄기 ──
  float mid = (1.0 - run) / (1.0 - RUN_LEAST) * RUN_REACH;
  // 줄기가 모여 종 밑에 고였다
  mid = min(mid, max(away - 5.2, 0.0));
  float wavy = 0.7 * valueNoise(p / 2.9, 222u) + 0.3 * valueNoise(p / 0.75, 223u);
  float half_ = 0.7 + 1.35 * wavy;
  float bank = half_ - mid;
  float body = smoothstep(-0.02, 0.03 + soft, bank);
  // 줄기의 가에는 그늘이 진다. 얹힌 쇠라는 것이 여기서 읽힌다
  cavity *= 1.0 - 0.42 * (1.0 - smoothstep(0.0, 0.22, -bank)) * (1.0 - body);
  if (body > 0.0) {
    // 종 쪽으로 밀리며 식은 주름. 가운데가 앞서 활처럼 휜다
    // 주름은 군데군데 뭉치고, 사이는 매끈하게 흘러 굳었다. 고르게 이어지면 벌레의 마디로 보인다
    float phase = 0.62 * away - 0.42 * mid * mid + 3.6 * valueNoise(p / 4.3, 224u) + 0.9 * valueNoise(p / 1.3, 225u);
    float fold = fract(phase);
    float blur = clamp(px * 1.6, 0.02, 0.5);
    float often = smoothstep(0.42, 0.66, valueNoise(p / 3.3 + 9.0, 226u));
    float crease = (1.0 - smoothstep(0.02, 0.06 + blur, fold)) * often;
    float crest = smoothstep(0.6, 0.95, fold) * often;
    // 흐른 쪽으로 길게 늘어진 결과 가운데로 갈라진 금
    float strand = valueNoise(vec2(mid * 5.5 + 2.0 * wavy, away * 0.35), 227u) - 0.5;
    float split = (1.0 - smoothstep(0.02, 0.05 + soft, abs(mid - 0.35 * wavy))) * smoothstep(0.55, 0.7, valueNoise(p / 2.6 + 4.0, 228u));
    float lip = 1.0 - smoothstep(0.06, 0.3, bank);
    float iron = 0.087 * (1.0 + 0.26 * crest + 0.5 * strand + 0.55 * lip + 0.5 * fine.b + 0.3 * broad.b);
    y = mix(y, clamp(iron, 0.068, 0.12), body);
    stone = mix(stone, IRON_TONE, body);
    slope = mix(slope, inward * (0.55 * crest - 0.35 * crease) + 0.24 * fine.rg + 0.2 * broad.rg, body);
    cavity = mix(cavity, 1.0 - 0.42 * max(crease, split), body);
  }

  // 담장 밑의 막힌 땅은 어둡게 가라앉는다
  float outer = smoothstep(-0.2, 1.8, edge + 1.2 * (wavy - 0.5));
  y = mix(y, 0.056 * (1.0 + 0.6 * fine.b + 0.5 * broad.b), outer);
  float keep = smoothstep(0.35, 0.65, share + 0.3 * (wavy - 0.5));
  g.albedo = mix(g.albedo, stone * y, keep);
  g.cavity = mix(g.cavity, cavity, keep);
  g.slope = mix(g.slope, slope, keep);
  // 식은 쇠의 겉은 돌보다 번들거린다
  g.wet = mix(g.wet, 0.34 * body * (1.0 - outer), keep);
}

// ── 담장 밖의 주조 도시 ──
// 재와 쇳가루가 다져진 바닥에 주철 바닥판이 군데군데 남았고, 큰 물길에는 쇳물이 굳어 있다. 길의 돌판은 그대로 둔다.
const float CHANNEL_REACH = 14.0;
/** 바닥판 한 변(m) */
const float PLATE = 2.4;

// `run`은 담장 밖에서 큰 물길의 한가운데까지의 거리를 담은 값이다
void cityGround(inout Ground g, vec2 p, float px, float border, float edge, float yard, float run, float shelter) {
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);
  vec4 fine = grainAt(p / 1.9, dx / 1.9, dy / 1.9);
  vec4 broad = grainAt(p.yx / 8.1, dx.yx / 8.1, dy.yx / 8.1);
  // 도시가 없는 땅은 담장 밖이 0이다
  float keep = step(0.05, run) * (1.0 - yard);
  if (keep <= 0.0) return;
  float soft = max(px, 0.012);
  float wavy = 0.65 * valueNoise(p / 3.1, 241u) + 0.35 * valueNoise(p / 0.8, 242u);
  float mid = (1.0 - run) / (1.0 - RUN_LEAST) * CHANNEL_REACH;
  // 물길의 안에서는 돌판도 쇠에 덮였다
  float bed = 1.0 - smoothstep(9.0, 12.5, mid + 2.0 * (wavy - 0.5));
  keep *= max(smoothstep(0.2, 2.6, border + 1.6 * (wavy - 0.5)), bed);
  if (keep <= 0.0) return;

  // 다져진 재와 쇳가루
  float soot = smoothstep(0.1, 0.6, blotch(p + 310.0, 17.0) + 0.3 * shelter);
  float tone = 0.62 * fine.b + 0.42 * broad.a - 0.3 * soot;
  vec3 hue = mix(vec3(1.05, 0.99, 0.91), IRON_TONE, 0.5 * soot);
  float y = 0.094 * (1.0 + tone);
  vec2 slope = 0.55 * fine.rg + 0.42 * broad.rg;
  float cavity = 1.0;
  float wet = 0.0;

  // 주철 바닥판. 공장이 섰던 자리에만 이어지고 가장자리에서 이가 빠진다
  vec2 turned = vec2(0.8829 * p.x + 0.4695 * p.y, 0.8829 * p.y - 0.4695 * p.x);
  ivec2 id = ivec2(floor(turned / PLATE)) + 2048;
  vec2 in_ = (fract(turned / PLATE) - 0.5) * PLATE;
  float laid = valueNoise((vec2(id) + 0.5) / 5.3, 243u) + 0.22 * (hash01(id, 244u) - 0.5);
  float plate = step(0.52, laid) * (1.0 - bed);
  if (plate > 0.0) {
    vec2 rim = 0.5 * PLATE - abs(in_);
    float d = min(rim.x, rim.y) + 0.05 * min(fine.b, 0.0);
    float body = smoothstep(0.03, 0.03 + soft, d);
    float lip = body * (1.0 - smoothstep(0.1, 0.16 + soft, d));
    // 네 귀의 못과 미끄럼을 막는 마름모 무늬
    float stud = 1.0 - smoothstep(0.05, 0.06 + soft, length(rim - 0.24));
    vec2 grid = abs(fract(vec2(in_.x + in_.y, in_.x - in_.y) / 0.42) - 0.5);
    float tread = (1.0 - smoothstep(0.05, 0.09 + soft, min(grid.x, grid.y))) * clamp(1.0 - px / 0.05, 0.0, 1.0);
    float rust = smoothstep(0.5, 0.75, valueNoise(p / 1.7, 245u));
    float iron = 0.088 * (1.0 + 0.24 * (hash01(id, 246u) - 0.5) + 0.42 * lip + 0.4 * stud + 0.13 * tread + 0.4 * fine.b);
    y = mix(y, iron, body);
    hue = mix(hue, mix(IRON_TONE, vec3(1.32, 0.94, 0.66), 0.3 * rust), body);
    slope = mix(slope, (vec2(hash01(id, 247u), hash01(id, 248u)) - 0.5) * 0.3 + 0.22 * fine.rg, body);
    cavity = mix(1.0 - 0.5 * smoothstep(-0.08, 0.02, d), 1.0, body);
    wet = 0.2 * body * (1.0 - rust);
  }

  // 큰 물길. 그을은 바닥 한가운데로 굳은 쇳물이 겹겹이 누웠다
  if (bed > 0.0) {
    float half_ = 2.6 + 3.2 * valueNoise(p / 6.3, 249u);
    float bank = half_ - mid + 0.8 * (wavy - 0.5);
    float body = smoothstep(-0.03, 0.04 + soft, bank);
    float fold = fract(0.4 * mid + 2.8 * valueNoise(p / 4.7, 250u) + 0.7 * wavy);
    float crease = 1.0 - smoothstep(0.03, 0.1 + clamp(px, 0.0, 0.3), fold);
    float lip = body * (1.0 - smoothstep(0.08, 0.4, bank));
    float floor_ = 0.074 * (1.0 + 0.5 * fine.b + 0.4 * broad.b);
    float iron = 0.09 * (1.0 + 0.5 * lip + 0.45 * fine.b + 0.3 * broad.b - 0.2 * crease);
    y = mix(y, mix(floor_, iron, body), bed);
    hue = mix(hue, IRON_TONE, bed);
    slope = mix(slope, 0.4 * fine.rg + 0.4 * broad.rg, bed * body);
    cavity *= 1.0 - bed * (0.4 * crease * body + 0.4 * (1.0 - smoothstep(0.0, 0.3, -bank)) * (1.0 - body));
    wet = mix(wet, 0.36 * body, bed);
  }

  // 걷지 못하는 데는 어둡게 가라앉는다
  float outer = smoothstep(-0.2, 1.8, edge + 1.2 * (wavy - 0.5));
  y = mix(clamp(y, 0.066, 0.135), 0.058 * (1.0 + 0.6 * fine.b + 0.5 * broad.b), outer);
  g.albedo = mix(g.albedo, hue * y, keep);
  g.cavity = mix(g.cavity, cavity, keep);
  g.slope = mix(g.slope, slope, keep);
  g.wet = mix(g.wet, wet * (1.0 - outer), keep);
}

// 무너진 천장에 남은 갈비가 달빛을 막은 그림자. 가운데는 다 떨어져 비었고 바깥으로 갈수록 이어진다. 남은 달빛 0~1이다
float vaultLight(vec2 p, float share) {
  if (share <= 0.0) return 1.0;
  // 달이 북서쪽에 있어 그림자는 천장의 높이만큼 남동쪽으로 눕는다
  vec2 q = p - uFoundry.xy - vec2(9.0, 9.0);
  float r = length(q);
  float turn = atan(q.y, q.x) / 6.2831853 + 0.5;
  float rib = abs(fract(turn * 20.0) - 0.5) / 20.0 * 6.2831853 * r;
  float hoop = abs(fract(r / 19.0) - 0.5) * 19.0;
  float ragged = 0.5 * (valueNoise(p / 0.8, 231u) - 0.5);
  float bars = max(1.0 - smoothstep(0.45, 1.15, rib + ragged), 1.0 - smoothstep(0.35, 0.95, hoop + ragged));
  float left = smoothstep(0.46, 0.54, valueNoise(q / 9.0, 232u) + 0.25 * smoothstep(20.0, 95.0, r) - 0.12);
  return 1.0 - 0.85 * bars * left * smoothstep(16.0, 30.0, r) * share;
}
#endif

// 안뜰의 돌에 밴 때. 발치에 쇳물이 튀어 굳었고 위는 그을었다
vec3 foundryStain(vec3 albedo, vec3 world, float above, float much) {
  float y = dot(albedo, LUMA);
  float blot = valueNoise(world.xz / 0.55 + world.y * 0.8, 233u);
  float splash = 1.0 - smoothstep(0.12, 0.6, above + 0.9 * (blot - 0.5));
  vec3 stained = mix(FOUNDRY_TONE * y * (0.92 + 0.2 * (blot - 0.5)), IRON_TONE * y * 0.62, splash);
  return mix(albedo, stained, 0.8 * much);
}
