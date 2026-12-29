// 가라앉은 거리의 바닥(04의 9.6절). 길마다 돌을 깐 방식이 다르고 구역마다 색이 다르다. 어느 것이나 어둡고 조용하다.
// 알베도 0.068~0.135를 지킨다. 자료의 짝은 build/streetFloor.ts다.
#if defined(STREET) || defined(SUNKEN)
// 구역의 색(휘도가 1에 가깝다): 어귀, 대장장이 골목, 장터, 마른 수로, 종루 마당
const vec3 QUARTERS[5] = vec3[5](
  vec3(1.02, 1.0, 0.98),
  vec3(1.2, 0.96, 0.8),
  vec3(1.16, 1.0, 0.74),
  vec3(0.9, 1.05, 0.92),
  vec3(0.9, 1.0, 1.2)
);
const vec3 METAL_TONE = vec3(0.86, 0.98, 1.3);

// 줄을 맞춰 깐 돌. size는 돌 하나의 크기, gap은 줄눈의 반폭이다
Cast settFloor(vec2 at, vec2 size, float gap, vec4 fine, vec4 broad, float px, uint seed) {
  float row = floor(at.y / size.y);
  at.x += size.x * (0.5 * mod(row, 2.0) + 0.3 * hash01(ivec2(int(row) + 512, 7), seed));
  ivec2 id = ivec2(int(floor(at.x / size.x)), int(row)) + 2048;
  vec2 in_ = vec2(mod(at.x, size.x), at.y - row * size.y);
  vec2 side;
  float d = cellEdge(in_, size, side) + 0.22 * gap * fine.b;
  float soft = max(px, 0.01);
  // 멀어지면 줄눈이 어른거리지 않게 묽어진다
  float far = smoothstep(0.12, 0.34, px / size.y);
  float open_ = (1.0 - smoothstep(gap, gap + soft, d)) * (1.0 - 0.6 * far);
  float round_ = (1.0 - smoothstep(gap, gap + 0.22 * size.y, d)) * (1.0 - open_);
  Cast c;
  c.tone = 0.42 * (hash01(id, seed + 1u) - 0.5) + 0.32 * fine.b + 0.2 * broad.a + 0.06 * (1.0 - round_);
  c.slope = (vec2(hash01(id, seed + 2u), hash01(id, seed + 3u)) - 0.5) * 0.34 + 0.24 * fine.rg - side * round_ * 0.42;
  c.cavity = 1.0 - 0.6 * open_;
  c.wet = 0.0;
  // 빠진 돌의 자리에는 흙이 남았다
  if (hash01(id, seed + 4u) < 0.025) {
    c.tone = 0.4 * fine.b - 0.24;
    c.cavity = 0.64 + 0.2 * smoothstep(0.0, 0.3 * size.y, d);
    c.slope = 0.4 * fine.rg;
  }
  return c;
}

// 가운데를 두른 돌. band 줄마다 넓은 띠가 돈다
Cast paveRing(vec2 spot, float course, float band, vec4 fine, vec4 broad, float px, uint seed) {
  float away = max(length(spot), 1e-3);
  float row = floor(away / course);
  float turn = atan(spot.y, spot.x) / 6.2831853 + 0.5;
  float count = 6.0 * max(row, 1.0);
  bool wide = mod(row, band) == band - 1.0;
  if (wide) count = floor(count * 0.5);
  float a = min(turn, 0.999999) * count;
  ivec2 id = ivec2(int(floor(a)), int(row)) + 512;
  vec2 size = vec2(6.2831853 * away / count, course);
  vec2 side;
  float d = cellEdge(vec2(fract(a) * size.x, away - row * course), size, side);
  float soft = max(px, 0.01);
  float open_ = 1.0 - smoothstep(0.018, 0.018 + soft, d);
  float bevel = (1.0 - smoothstep(0.018, 0.12, d)) * (1.0 - open_);
  vec2 out_ = spot / away;
  Cast c;
  c.tone = 0.32 * (hash01(id, seed) - 0.5) + 0.32 * fine.b + 0.22 * broad.a + 0.08 * bevel + (wide ? -0.16 : 0.03);
  c.slope = (vec2(hash01(id, seed + 1u), hash01(id, seed + 2u)) - 0.5) * 0.24 + 0.26 * fine.rg - (vec2(-out_.y, out_.x) * side.x + out_ * side.y) * bevel * 0.42;
  c.cavity = 1.0 - 0.58 * open_;
  c.wet = 0.0;
  return c;
}

// 물이 마른 바닥. 갈라진 뻘에 물길의 결이 남았다
Cast siltFloor(vec2 p, vec2 spot, vec4 fine, vec4 broad, float px) {
  vec2 bend = vec2(valueNoise(p / 1.7, 411u), valueNoise(p / 1.7, 412u)) - 0.5;
  vec2 crust = crustCells((p + 0.7 * bend) / vec2(1.25, 1.0), 413u);
  float soft = max(px * 0.8, 0.02);
  float crack = 1.0 - smoothstep(0.03, 0.05 + soft, crust.x);
  float lip = (1.0 - smoothstep(0.05, 0.24, crust.x)) * (1.0 - crack);
  float flow = sin((spot.y + 0.8 * valueNoise(spot / vec2(5.0, 1.6), 414u)) * 5.2);
  Cast c;
  c.tone = 0.26 * (crust.y - 0.5) + 0.36 * fine.b + 0.3 * broad.a + 0.05 * flow + 0.08 * lip - 0.08;
  c.slope = 0.4 * fine.rg + 0.4 * broad.rg + vec2(0.0, 0.08 * cos(flow));
  c.cavity = 1.0 - 0.46 * crack;
  // 가운데의 낮은 자리에는 물기가 아직 배어 있다
  c.wet = 0.5 * smoothstep(0.1, 0.34, blotch(p + 31.0, 7.0)) * (1.0 - smoothstep(1.6, 3.6, abs(spot.y)));
  return c;
}

// 굳은 쇳물이 번진 정도 0~1. 벽에 가까울수록 많고 길 가운데는 드물다
float metalShare(vec2 p, float edge, int quarter) {
  float most = quarter == 1 ? 0.12 : quarter == 0 ? 0.06 : quarter == 4 ? -0.12 : -0.04;
  float lobe = 0.72 * valueNoise(p / 4.6, 421u) + 0.28 * valueNoise(p / 1.5, 422u);
  return smoothstep(0.0, 0.05, lobe + most - 0.68 - 0.16 * smoothstep(-0.6, -3.6, edge));
}

// 굳은 쇳물의 겉. 혀의 끝을 따라 겹겹이 밀려 접힌 주름이 군데군데 남았다
Cast metalFloor(vec2 p, vec4 fine, vec4 broad, float px) {
  const vec2 E = vec2(0.05, 0.0);
  float lobe = valueNoise(p / 4.6, 421u) + 0.3 * valueNoise(p / 1.5, 422u);
  vec2 lean = vec2(valueNoise((p + E.xy) / 4.6, 421u) + 0.3 * valueNoise((p + E.xy) / 1.5, 422u),
    valueNoise((p + E.yx) / 4.6, 421u) + 0.3 * valueNoise((p + E.yx) / 1.5, 422u)) - lobe;
  lean /= max(length(lean), 1e-4);
  float seen = (1.0 - smoothstep(0.04, 0.12, px)) * smoothstep(0.4, 0.75, valueNoise(p / 2.3, 433u));
  float turn = lobe * 46.0 + 1.5 * valueNoise(p / 0.7, 434u);
  float fold = sin(turn);
  Cast c;
  c.tone = 0.05 * fold * seen + 0.36 * fine.b + 0.3 * broad.a - 0.34;
  c.slope = -lean * cos(turn) * 0.14 * seen + 0.34 * broad.rg + 0.22 * fine.rg;
  c.cavity = 1.0 - 0.12 * smoothstep(0.5, 1.0, -fold) * seen;
  c.wet = 0.26;
  return c;
}

Ground streetGround(vec2 p, vec2 spot, float px, float edge, vec4 look, float shelter) {
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);
  vec4 fine = grainAt(p / 1.6, dx / 1.6, dy / 1.6);
  vec4 broad = grainAt(p.yx / 6.7, dx.yx / 6.7, dy.yx / 6.7);
  int kind = int(look.x * 255.0 + 0.5);
  int quarter = clamp(int(look.y * 255.0 + 0.5), 0, 4);
  // 길을 따라 뻗는 축이 x다
  vec2 run = look.z > 0.5 ? p.yx : p;
  Cast c;
  if (kind == 1) {
    c = settFloor(run, vec2(0.62, 0.3), 0.016, fine, broad, px, 441u);
    // 골목의 가운데로 물이 흐르던 얕은 홈
    float drain = 1.0 - smoothstep(0.1, 0.34, abs(spot.y));
    c.tone -= 0.2 * drain;
    c.wet = 0.35 * drain;
  } else if (kind == 2) c = paveRing(spot, 0.92, 5.0, fine, broad, px, 451u);
  else if (kind == 3) c = siltFloor(p, spot, fine, broad, px);
  else if (kind == 4) c = settFloor(run, vec2(1.55, 1.05), 0.022, fine, broad, px, 461u);
  else if (kind == 5) {
    c = paveRing(spot, 1.5, 4.0, fine, broad, px, 471u);
    // 매단 종 밑에서 울림이 돌을 닳린 테
    float r = length(spot);
    c.tone -= 0.1 * smoothstep(0.75, 1.0, sin(r * 1.05)) * smoothstep(3.0, 5.0, r);
  } else {
    // 돌은 길을 가로질러 줄지어 있고 바퀴 자국 둘이 길게 닳았다
    c = settFloor(run.yx, vec2(0.58, 0.42), 0.022, fine, broad, px, 481u);
    float rut = 1.0 - smoothstep(0.12, 0.38, abs(abs(spot.y + 0.3 * (valueNoise(vec2(spot.x / 6.0, 0.5), 482u) - 0.5)) - 0.95));
    c.tone -= 0.16 * rut;
    c.wet = 0.2 * rut;
  }
  if (kind != 3) {
    // 집 앞을 두른 넓은 갓돌
    float kerb = smoothstep(-1.02, -1.0, edge);
    if (kerb > 0.0) {
      Cast k = settFloor(run, vec2(1.3, 1.0), 0.02, fine, broad, px, 491u);
      k.tone += 0.04;
      c.tone = mix(c.tone, k.tone, kerb);
      c.slope = mix(c.slope, k.slope, kerb);
      c.cavity = mix(c.cavity, k.cavity, kerb);
      c.wet *= 1.0 - kerb;
    }
    c.cavity *= 1.0 - 0.4 * (1.0 - smoothstep(0.03, 0.03 + max(px, 0.03), abs(edge + 1.02)));
  }
  // 재와 그을음이 내려앉은 얼룩
  c.tone -= 0.2 * smoothstep(0.02, 0.34, blotch(p + 61.0, 10.0)) + 0.28 * shelter;
  vec3 stone = QUARTERS[quarter];
  float outer = smoothstep(-0.05, 0.3, edge);
  float metal = max(metalShare(p, edge, quarter), outer);
  if (metal > 0.0) {
    Cast m = metalFloor(p, fine, broad, px);
    c.tone = mix(c.tone, m.tone, metal);
    c.slope = mix(c.slope, m.slope, metal);
    // 돌 위로 번진 끝이 도톰하게 말려 그늘이 지고 윗선이 밝다
    c.tone += 0.5 * smoothstep(0.75, 0.95, metal) * (1.0 - smoothstep(0.95, 1.0, metal)) * (1.0 - outer);
    c.cavity = mix(c.cavity, m.cavity, metal) * (1.0 - 0.35 * metal * (1.0 - metal) * 4.0);
    c.wet = mix(c.wet, m.wet, metal);
    stone = mix(stone, METAL_TONE, metal);
  }
  float y = clamp(0.096 * (1.0 + c.tone), 0.068, 0.135);
  // 길 밖은 거리를 삼킨 쇳물이다. 멀수록 어둠에 잠긴다
  y = mix(y, 0.05 * (1.0 + 1.4 * c.tone), smoothstep(0.0, 1.0, edge));
  y *= 1.0 - 0.75 * smoothstep(2.5, 6.6, edge);
  Ground g;
  g.albedo = stone * max(y, 0.004);
  g.cavity = c.cavity;
  g.slope = c.slope;
  g.wet = c.wet * (1.0 - 0.6 * outer);
  return g;
}

// 굳은 겉의 깊은 금에 남은 열. 걷는 바닥에는 없고 깜박이지 않는다
vec3 streetEmber(vec2 p, float px, float edge, vec4 look) {
  if (edge < 0.8) return vec3(0.0);
  int quarter = int(look.y * 255.0 + 0.5);
  float most = quarter == 1 ? 0.8 : quarter == 4 ? 0.4 : 0.2;
  vec2 bend = vec2(valueNoise(p / 1.6, 501u), valueNoise(p / 1.6, 502u)) - 0.5;
  vec2 crust = crustCells((p + 1.3 * bend) / vec2(3.4, 2.6), 503u);
  float hot = smoothstep(0.55, 0.85, valueNoise(p / 5.0, 504u)) * most * smoothstep(0.8, 2.0, edge);
  float crack = 1.0 - smoothstep(0.004, 0.035 + px, crust.x);
  float halo = 1.0 - smoothstep(0.0, 0.4, crust.x);
  return hot * (vec3(0.22, 0.032, 0.004) * crack + vec3(0.018, 0.002, 0.0004) * halo);
}
#endif
