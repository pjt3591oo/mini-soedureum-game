// 가라앉은 거리의 윗동네(02의 2절). 젖은 돌 포장 위로 굳은 쇳물이 밀려들고 구석마다 재가 쌓였다. 돌과 쇠의 결은
// streetGround.glsl의 것을 함께 쓴다. 자료의 짝은 build/sunkenFloor.ts다. 알베도 0.068~0.135를 지킨다.
#ifdef SUNKEN
const vec3 SUNKEN_STONE = vec3(1.0, 1.0, 1.02);
const vec3 SUNKEN_ASH = vec3(1.03, 1.0, 0.96);
const mat2 LANE_TURN = mat2(0.891, 0.454, -0.454, 0.891);

Cast mixCast(Cast a, Cast b, float t) {
  Cast c;
  c.tone = mix(a.tone, b.tone, t);
  c.cavity = mix(a.cavity, b.cavity, t);
  c.slope = mix(a.slope, b.slope, t);
  c.wet = mix(a.wet, b.wet, t);
  return c;
}

// look: 마른 수로, 넓은 마당, 허물어진 언덕인 정도와 쇳물 강에 가까운 정도
Ground sunkenGround(vec2 p, float px, float border, float edge, vec4 look, float shelter) {
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);
  vec4 fine = grainAt(p / 1.6, dx / 1.6, dy / 1.6);
  vec4 broad = grainAt(p.yx / 6.7, dx.yx / 6.7, dy.yx / 6.7);
  float wander = valueNoise(p / 2.6, 521u) - 0.5;
  float outer = smoothstep(-0.05, 0.3, edge);
  float lobe = 0.72 * valueNoise(p / 4.6, 421u) + 0.28 * valueNoise(p / 1.5, 422u);
  float tongue = smoothstep(0.0, 0.05, lobe + 0.14 * look.w - 0.74 - 0.16 * (1.0 - smoothstep(-3.6, -0.6, edge)));
  float metal = max(tongue, outer);

  Cast c;
  c.tone = 0.0;
  c.cavity = 1.0;
  c.slope = vec2(0.0);
  c.wet = 0.0;
  float ash = 0.0;
  if (metal < 1.0) {
    // 골목의 잔돌. 길 위에는 바퀴 자국 둘이 닳아 물이 고였다
    c = settFloor(LANE_TURN * p, vec2(0.62, 0.42), 0.02, fine, broad, px, 511u);
    c.slope = c.slope * LANE_TURN;
    float rut = 1.0 - smoothstep(0.14, 0.46, abs(border + 1.7 + 0.7 * wander));
    c.tone -= 0.16 * rut;
    c.wet = 0.3 * rut;
    // 길의 갓돌
    float kerb = (1.0 - smoothstep(0.17, 0.2 + px, abs(border))) * (1.0 - look.x);
    c.tone += 0.12 * kerb;
    c.cavity *= 1.0 - 0.35 * (1.0 - smoothstep(0.02, 0.05 + px, abs(abs(border) - 0.22))) * (1.0 - look.x);
    // 장터와 앞마당의 큰 판돌
    float plaza = smoothstep(0.4, 0.6, look.y + 0.3 * wander);
    if (plaza > 0.0) c = mixCast(c, settFloor(p, vec2(1.55, 1.05), 0.022, fine, broad, px, 531u), plaza);
    // 포장이 뜯긴 언덕과 둑의 흙
    float bare = smoothstep(0.35, 0.6, look.z * smoothstep(-1.2, 1.6, border + 2.4 * wander) + 0.25 * wander);
    if (bare > 0.0) {
      Cast soil;
      soil.tone = 0.5 * fine.b + 0.4 * broad.a - 0.16;
      soil.cavity = 1.0 - 0.3 * smoothstep(0.1, 0.4, -fine.b);
      soil.slope = 0.5 * fine.rg + 0.45 * broad.rg;
      soil.wet = 0.0;
      c = mixCast(c, soil, bare);
    }
    float silt = smoothstep(0.4, 0.6, look.x + 0.2 * wander);
    if (silt > 0.0) c = mixCast(c, siltFloor(p, vec2(p.x + p.y, border + 3.0), fine, broad, px), silt);
    // 낮은 자리에 고인 물. 판판하고 어둡다
    float pool = smoothstep(0.13, 0.27, blotch(p + 31.0, 9.0) - 0.1 * fine.b) * (1.0 - 0.7 * bare);
    c.wet = max(c.wet, 0.8 * pool);
    c.tone -= 0.14 * pool;
    c.slope *= 1.0 - 0.6 * pool;
    // 벽 밑과 구석에 쓸려 쌓인 재. 돌의 줄눈을 메운다
    ash = smoothstep(0.1, 0.36, blotch(p + 77.0, 11.0) + 0.24 * shelter + 0.12 * smoothstep(-2.6, 0.0, edge) + 0.1 * fine.b);
    ash *= 0.85 * (1.0 - pool) * (1.0 - metal);
    c.tone = mix(c.tone - 0.2 * shelter, 0.24 * fine.b + 0.2 * broad.a + 0.2, ash);
    c.cavity = mix(c.cavity, 1.0, 0.8 * ash);
    c.slope = mix(c.slope, 0.3 * broad.rg + 0.16 * fine.rg, ash);
    c.wet *= 1.0 - ash;
  }
  vec3 stone = mix(SUNKEN_STONE, SUNKEN_ASH, ash);
  if (metal > 0.0) {
    c = mixCast(c, metalFloor(p, fine, broad, px), metal);
    // 돌 위로 번진 끝이 도톰하게 말려 윗선이 밝고 밑에 그늘이 진다
    c.tone += 0.4 * smoothstep(0.75, 0.95, metal) * (1.0 - smoothstep(0.95, 1.0, metal)) * (1.0 - outer);
    c.cavity *= 1.0 - 1.4 * metal * (1.0 - metal);
    stone = mix(stone, METAL_TONE, metal);
  }
  float y = clamp(0.1 * (1.0 + c.tone), 0.068, 0.135);
  // 길 밖은 도시를 삼킨 쇳물이다. 멀수록 어둡다
  y = mix(y, max(0.058 * (1.0 + 1.3 * c.tone), 0.012), smoothstep(0.0, 1.0, edge));
  y *= 1.0 - 0.3 * smoothstep(1.5, 4.0, edge);
  Ground g;
  g.albedo = stone * y;
  g.cavity = c.cavity;
  g.slope = c.slope;
  g.wet = c.wet * (1.0 - 0.6 * outer);
  return g;
}

// 굳은 강의 깊은 금에 남은 열. 걷는 바닥에는 없고 깜박이지 않는다
vec3 sunkenEmber(vec2 p, float px, float edge, float river) {
  if (edge < 0.8 || river <= 0.0) return vec3(0.0);
  vec2 bend = vec2(valueNoise(p / 1.6, 501u), valueNoise(p / 1.6, 502u)) - 0.5;
  vec2 crust = crustCells((p + 1.3 * bend) / vec2(3.4, 2.6), 503u);
  float hot = smoothstep(0.42, 0.8, valueNoise(p / 7.0, 504u)) * river * river * smoothstep(0.8, 2.0, edge);
  float crack = 1.0 - smoothstep(0.004, 0.035 + px, crust.x);
  float halo = 1.0 - smoothstep(0.0, 0.4, crust.x);
  return hot * (vec3(0.26, 0.038, 0.005) * crack + vec3(0.022, 0.0025, 0.0005) * halo);
}
#endif
