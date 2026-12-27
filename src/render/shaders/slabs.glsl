// 마당의 돌판. 월드 좌표만으로 만든다. 줄마다 어긋난 판, 줄눈, 이 빠진 모서리, 금, 깨진 판, 그을음과 물때가 있다.
struct Ground {
  vec3 albedo;
  // 줄눈과 금이 받는 빛의 비율. 알베도가 아니라 파인 곳이 가려진 정도다
  float cavity;
  // 표면의 기울기. 평균이 0이라 평균 밝기를 바꾸지 않는다
  vec2 slope;
  // 젖어서 번들거리는 정도 0~1
  float wet;
};

const vec2 SLAB_PITCH = vec2(1.45, 1.0);

float slabCut(int k, float pitch, float jitter, uint seed) {
  return pitch * (float(k) + jitter * (hash01(ivec2(k, int(seed)), 11u) - 0.5));
}

// 한 축에서 s가 든 칸의 번호와 양 끝까지의 거리
int slabCell(float s, float pitch, float jitter, uint seed, out vec2 ends) {
  int k = int(floor(s / pitch));
  if (s < slabCut(k, pitch, jitter, seed)) k -= 1;
  else if (s >= slabCut(k + 1, pitch, jitter, seed)) k += 1;
  ends = vec2(s - slabCut(k, pitch, jitter, seed), slabCut(k + 1, pitch, jitter, seed) - s);
  return k;
}

// `buried`에는 이 판이 빠지고 흙이 드러난 정도(0이나 1)를, `hole`에는 빠진 조각의 테두리에 지는 그늘을 쓴다
Ground slabGround(
  vec2 p, vec2 dx, vec2 dy, float px, float border, vec2 outside, float shelter, vec3 stone,
  out float buried, out float hole
) {
  Ground g;
  float ragged = grainAt(p / 1.9, dx / 1.9, dy / 1.9).b;
  // 손으로 다듬은 돌이라 변이 곧지 않다
  vec2 bent = p + (vec2(valueNoise(p * 2.3, 5u), valueNoise(p * 2.3, 6u)) - 0.5) * 0.07;
  vec2 endsZ;
  vec2 endsX;
  int row = slabCell(bent.y, SLAB_PITCH.y, 0.3, 0u, endsZ);
  float shift = hash01(ivec2(row, 0), 12u) * SLAB_PITCH.x;
  int col = slabCell(bent.x + shift, SLAB_PITCH.x, 0.45, uint(row + 4096), endsX);
  ivec2 id = ivec2(col, row) * 2;
  // 넷에 하나는 다시 둘로 갈라진 작은 판이다
  if (hash01(id, 13u) < 0.25) {
    float whole = endsX.x + endsX.y;
    float cut = whole * mix(0.35, 0.65, hash01(id, 14u));
    if (endsX.x < cut) endsX.y = cut - endsX.x;
    else {
      endsX = vec2(endsX.x - cut, endsX.y);
      id.x += 1;
    }
  }

  // 마당의 끝 3 m에서는 판이 하나씩 빠지고, 밖으로도 몇 장이 남는다. 판의 가운데로 견줘 통째로 빠진다
  vec2 toMiddle = vec2(endsX.y - endsX.x, endsZ.y - endsZ.x) * 0.5;
  float away = border + dot(outside, toMiddle);
  buried = border > -3.9 && hash01(id, 26u) < smoothstep(-3.2, 1.7, away) * 1.05 ? 1.0 : 0.0;

  // 모서리가 둥근 판의 가장자리까지의 거리와 바깥 방향
  vec2 edge = min(vec2(endsX.x, endsZ.x), vec2(endsX.y, endsZ.y));
  vec2 side = vec2(endsX.x < endsX.y ? -1.0 : 1.0, endsZ.x < endsZ.y ? -1.0 : 1.0);
  float corner = 0.05 + 0.13 * hash01(id, 15u) * hash01(id, 16u);
  vec2 q = max(corner - edge, 0.0);
  float d = corner - length(q);
  if (d >= corner) d = min(edge.x, edge.y);
  // 이가 빠져 들쭉날쭉하다
  d += 0.05 * min(ragged + 0.12, 0.0);
  vec2 outward = side * (length(q) > 0.0 ? normalize(q) : vec2(0.0));

  float joint = 0.016 + 0.016 * hash01(id, 17u);
  float soft = max(px, 0.012);
  float open = 1.0 - smoothstep(joint, joint + soft, d);
  float bevel = (1.0 - smoothstep(joint, joint + 0.075, d)) * (1.0 - open);

  // 판마다 조금씩 기울고 내려앉았다
  vec2 tilt = (vec2(hash01(id, 18u), hash01(id, 19u)) - 0.5) * 0.44;
  vec2 middle = vec2(endsX.x - endsX.y, endsZ.x - endsZ.y) * 0.5;
  float tone = 0.36 * (hash01(id, 24u) - 0.5);
  float crack = 0.0;
  hole = 0.0;
  // 열에 하나는 맞아서 깨졌다. 조각마다 따로 기울고 몇은 빠졌다
  if (hash01(id, 27u) < 0.1) {
    vec2 hit = middle - (vec2(hash01(id, 28u), hash01(id, 29u)) - 0.5) * 0.45;
    hit += (vec2(valueNoise(p * 5.0, 22u), valueNoise(p * 5.0, 23u)) - 0.5) * 0.16;
    float turn = (atan(hit.y, hit.x) / 6.2831853 + 0.5) * 5.0;
    int shard = int(min(floor(turn), 4.0));
    float gap = min(fract(turn), 1.0 - fract(turn)) * 1.2566 * length(hit);
    crack = 1.0 - smoothstep(0.012, 0.012 + soft, gap);
    ivec2 piece = id * 8 + ivec2(shard, 0);
    tilt += (vec2(hash01(piece, 30u), hash01(piece, 42u)) - 0.5) * 0.7;
    tone += 0.16 * (hash01(piece, 43u) - 0.5);
    if (hash01(piece, 52u) < 0.14) {
      buried = 1.0;
      hole = 0.35 + 0.65 * (1.0 - smoothstep(0.0, 0.14, min(gap, d)));
    }
  }
  g.slope = tilt * (1.0 - open) - outward * bevel * 0.5;
  g.cavity = 1.0 - 0.62 * open;

  // 여덟에 하나쯤은 금이 갔다
  if (hash01(id, 20u) < 0.13) {
    float angle = 6.2831853 * hash01(id, 21u);
    vec2 across = vec2(cos(angle), sin(angle));
    float wander = (valueNoise(p * 3.7, 22u) - 0.5) * 0.3 + (valueNoise(p * 11.0, 23u) - 0.5) * 0.09;
    float width = 0.011;
    float line = 1.0 - smoothstep(width, width + soft, abs(dot(middle, across) + wander));
    crack = max(crack, line * min(1.0, width * 2.5 / px));
  }
  g.cavity *= 1.0 - 0.55 * crack * (1.0 - open);

  // 돌마다 결이 다르다. 판마다 텍스처의 다른 자리를 읽는다
  vec4 grain = grainAt(p / 1.3 + vec2(hash01(id, 45u), hash01(id, 46u)), dx / 1.3, dy / 1.3);
  // 그을음은 넓게 내려앉고 벽 밑에 짙다. 물은 낮은 자리와 벽 밑에 고였다 말라 테를 남긴다
  float soot = smoothstep(0.02, 0.38, blotch(p, 15.0) + 0.3 * shelter);
  float water = blotch(p + 31.0, 10.0) + 0.05 + 0.16 * shelter + 0.06 * (hash01(id, 47u) - 0.5);
  float damp = smoothstep(0.13, 0.2, water);
  float tide = damp * (1.0 - smoothstep(0.2, 0.27, water));
  g.wet = smoothstep(0.17, 0.34, water - 0.1 * grain.b);
  // 발길에 닳은 자리는 매끈하고 조금 밝다
  float worn = (1.0 - soot) * smoothstep(-0.1, 0.25, blotch(p + 67.0, 8.0));
  g.slope += grain.rg * mix(0.55, 0.3, max(worn, g.wet)) * (1.0 - open);

  tone += (0.4 - 0.25 * g.wet) * grain.b + 0.22 * grain.a + 0.07 * bevel + 0.07 * worn + 0.08;
  tone -= 0.32 * soot + 0.1 * damp + 0.08 * tide;
  // 판마다 조금씩 다른 돌에 쇳물 녹이 옅게 배었다. 휘도는 지킨다
  float warm = (hash01(id, 25u) - 0.5) * 0.1 + 0.05 * smoothstep(0.1, 0.4, blotch(p + 11.0, 6.0));
  vec3 color = stone * vec3(1.0 + warm, 1.0, 1.0 - warm);
  float y = clamp(0.11 * (1.0 + tone), 0.068, 0.135);
  g.albedo = color * y / dot(color, LUMA);
  return g;
}

// 판이 빠진 자리와 마당 밖의 땅. 그을음이 앉은 흙과 잔돌이다
Ground roughGround(vec2 p, vec2 dx, vec2 dy, vec3 soot) {
  Ground g;
  float lump = valueNoise(p / 0.8, 31u);
  float stones = valueNoise(p / 0.23, 32u);
  // 무너져 쌓인 큰 덩어리의 명암. 넓은 어둠이 한 색으로 뭉치지 않게 한다
  float heap = 0.6 * valueNoise(p / 4.7, 35u) + 0.4 * valueNoise(p / 2.1, 36u);
  g.albedo = soot * (0.5 + 0.75 * heap + 0.3 * lump + 0.25 * smoothstep(0.55, 0.8, stones));
  g.cavity = 1.0;
  g.wet = 0.0;
  vec4 grain = grainAt(p / 1.9, dx / 1.9, dy / 1.9);
  g.albedo *= 1.0 + 0.5 * grain.b + 0.5 * grain.a;
  g.slope = grain.rg * 0.6;
  g.slope += (vec2(valueNoise(p / 0.4 + 0.3, 33u), valueNoise(p / 0.4 - 0.3, 34u)) - 0.5) * 0.7;
  g.slope += (vec2(valueNoise(p / 2.6 + 0.3, 37u), valueNoise(p / 2.6 - 0.3, 38u)) - 0.5) * 1.3;
  return g;
}

// 돌판과 둘레의 흙을 잇는다. border는 돌을 깐 자리의 끝까지, edge는 보행 경계까지의 거리(바깥이 양수)다.
// 마당에서는 둘이 같다. outside는 border의 기울기다.
// shelter는 벽과 기둥에 가려진 정도(0~1)다
Ground yardGround(
  vec2 p, float px, float border, float edge, vec2 outside, float shelter, vec3 stone, vec3 soot
) {
  // 미분은 갈래에 들기 전에 구한다. 갈래 안에서 구하면 경계의 화소에서 값이 정해지지 않는다
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);
  float buried;
  float hole;
  Ground slab = slabGround(p, dx, dy, px, border, outside, shelter, stone, buried, hole);
#ifdef WILD
  // 돌을 깐 자리에서 멀면 빠진 조각도 없다
  hole *= 1.0 - step(0.5, border);
#endif
  if (border < -3.9 && buried == 0.0) return slab;
  // 판이 빠진 자리는 파여서 어둡고 부서진 돌가루가 깔렸다
  Ground soil = roughGround(p, dx, dy, soot);
  // 걸을 수 있는 흙은 보행 지면의 알베도 하한(0.09)을 지킨다. 밖으로 2 m에 걸쳐 어두워진다
  float outer = smoothstep(-0.3, 2.0, edge + 1.6 * (valueNoise(p / 1.3, 39u) - 0.5));
  // 판 밑의 흙은 돌가루가 섞여 돌과 같은 색이다
  vec3 bed = stone * (0.8 + 0.3 * valueNoise(p / 0.8, 31u)) * (1.0 + 0.8 * grainAt(p / 1.1, dx / 1.1, dy / 1.1).b);
#ifdef WILD
  // 넓은 들에서는 한 결만 쓰면 바둑판처럼 되풀이된다. 눕힌 두 결과 넓은 얼룩을 섞는다
  vec2 lean = vec2(0.83 * p.x + 0.56 * p.y, 0.83 * p.y - 0.56 * p.x);
  vec2 leanX = dFdx(lean);
  vec2 leanY = dFdy(lean);
  vec4 coarse = grainAt(lean / 3.7, leanX / 3.7, leanY / 3.7);
  vec4 fine = grainAt(lean.yx / 1.3, leanX.yx / 1.3, leanY.yx / 1.3);
  float far = smoothstep(0.0, 2.0, border);
  float tone = 0.9 + 0.35 * coarse.b + 0.35 * fine.a + 0.25 * fine.b + 0.5 * blotch(p + 90.0, 13.0);
  bed = mix(bed, stone * vec3(0.98, 1.0, 1.0) * clamp(tone, 0.72, 1.25), far);
  soil.slope = mix(soil.slope, coarse.rg * 0.45 + fine.gr * 0.35, far * (1.0 - outer));
#endif
  soil.albedo = mix(bed, soil.albedo, outer);
  if (hole > 0.0) {
    vec4 rubble = grainAt(p / 0.7, dx / 0.7, dy / 0.7);
    soil.albedo = stone * (0.6 + 1.1 * rubble.b);
    soil.slope = rubble.rg * 1.5;
    soil.cavity = 1.0 - 0.6 * hole;
  }
  // 흙이 줄눈부터 덮으며 남은 판도 얼룩덜룩 묻는다
  float drift = valueNoise(p / 0.9, 40u) * 0.6 + valueNoise(p / 0.27, 41u) * 0.4;
  float cover = border < -3.9 ? 0.0 : smoothstep(0.44, 0.6, drift * 0.75 + 0.17 * (border + 1.3) + 0.35 * (1.0 - slab.cavity));
  cover = max(cover, buried);
  Ground g;
  g.albedo = mix(slab.albedo, soil.albedo, cover);
  g.cavity = mix(slab.cavity, soil.cavity, cover);
  g.slope = mix(slab.slope, soil.slope, cover);
  g.wet = slab.wet * (1.0 - cover);
  return g;
}

#ifdef WILD
// 절벽과 가파른 비탈. 층진 돌이고 무늬는 높이를 따라 눕는다. gradient는 땅이 오르는 기울기다
void cliffGround(inout Ground g, vec3 world, vec2 gradient, vec3 soot) {
  float steep = smoothstep(0.42, 0.72, length(gradient) + 0.12 * (valueNoise(world.xz / 1.7, 60u) - 0.5));
  // 갈래 안에서 미분하지 않게 먼저 읽는다
  vec2 along = abs(gradient.x) > abs(gradient.y) ? vec2(world.z, world.y) : vec2(world.x, world.y);
  vec2 dx = vec2(length(dFdx(world.xz)), dFdx(world.y));
  vec2 dy = vec2(length(dFdy(world.xz)), dFdy(world.y));
  vec4 grain = grainAt(along / 1.7, dx / 1.7, dy / 1.7);
  if (steep <= 0.0) return;
  // 층은 넓게 휘고 두께가 고르지 않다. 금은 군데군데 끊긴다
  float wander = 2.6 * valueNoise(along * vec2(0.09, 0.31), 61u) + 0.7 * valueNoise(along * vec2(0.5, 0.9), 63u);
  float layer = (world.y + wander) / 0.62;
  float seam = 1.0 - smoothstep(0.05, 0.2, min(fract(layer), 1.0 - fract(layer)));
  seam *= smoothstep(0.35, 0.65, valueNoise(along * vec2(0.35, 0.8) + 40.0, 64u));
  float tone = 0.75 + 0.5 * hash01(ivec2(int(floor(layer)), 0), 62u) + 0.6 * grain.b + 0.4 * grain.a;
  g.albedo = mix(g.albedo, soot * 1.25 * max(tone, 0.3), steep);
  g.cavity = mix(g.cavity, 1.0 - 0.45 * seam, steep);
  g.slope = mix(g.slope, grain.rg * 0.9, steep);
  g.wet *= 1.0 - steep;
}
#endif
