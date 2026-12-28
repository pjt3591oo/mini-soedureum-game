// 숯막 숲의 재(02의 4.2절, 04의 9.3절). 밝기는 다른 지역의 돌과 같은 폭을 지키고, 색을 빼서 희게 보이게 한다.
// 휘도가 1인 재색. 푸르지도 붉지도 않다
const vec3 ASH_TONE = vec3(1.0, 1.0, 1.0);

#ifdef WILD
// 땅에 쌓인 재. `wood`는 숲의 안쪽인 정도(경계에서 0.5), `burnt`는 불에 덴 정도다. 쌓인 정도 0~1을 돌려준다
float ashGround(
  inout Ground g, vec2 p, float px, float border, float edge, float wood, float burnt, float shelter, vec3 stone
) {
  // 바람에 쓸린 결은 달 쪽에서 남동쪽으로 눕는다
  vec2 lee = vec2(0.94 * p.x + 0.34 * p.y, 0.94 * p.y - 0.34 * p.x);
  vec2 dx = dFdx(lee);
  vec2 dy = dFdy(lee);
  vec4 fine = grainAt(lee / 2.7, dx / 2.7, dy / 2.7);
  vec4 broad = grainAt(lee.yx / vec2(4.3, 7.9), dx.yx / vec2(4.3, 7.9), dy.yx / vec2(4.3, 7.9));
  if (wood <= 0.0) return 0.0;
  float drift = valueNoise(p / 2.7, 101u) * 0.65 + valueNoise(p / 0.8, 102u) * 0.35;
  float cover = smoothstep(0.42, 0.62, wood + 0.7 * (drift - 0.5));
  // 길은 발에 다져져 어둡고, 절반 넘게 돌판이 비쳐 끊겨 보이지 않는다. 가장자리에는 밀려난 재가 두둑하다
  float road = 1.0 - smoothstep(-1.4, 0.3, border + 1.6 * (drift - 0.5));
  float bare = road * smoothstep(0.38, 0.6, valueNoise(p / 3.4 + 7.0, 103u));
  cover *= 1.0 - 0.75 * bare;
  if (cover <= 0.0) return 0.0;

  float y = 0.127 * (1.0 + 0.14 * fine.b + 0.12 * broad.b + 0.16 * blotch(p + 17.0, 11.0));
  y *= mix(1.0, 0.7, road);
  // 재에 섞인 숯 부스러기. 멀어서 한 화소보다 작아지면 고르게 풀린다
  ivec2 cell = ivec2(floor(p / 0.21));
  vec2 speck = (fract(p / 0.21) - 0.5) * 0.21 - (vec2(hash01(cell, 111u), hash01(cell, 112u)) - 0.5) * 0.12;
  float turn = 3.1416 * hash01(cell, 113u);
  speck = vec2(speck.x * cos(turn) - speck.y * sin(turn), 2.2 * (speck.x * sin(turn) + speck.y * cos(turn)));
  float often = 0.3 * smoothstep(0.45, 0.85, valueNoise(p / 2.6, 105u));
  float crumbs = step(hash01(cell, 104u), often) * (1.0 - smoothstep(0.028, 0.034 + px, length(speck)));
  y *= 1.0 - 0.5 * crumbs * (1.0 - smoothstep(0.03, 0.08, px));
  // 벽과 줄기의 밑에는 재가 밀려 쌓인다
  y *= 1.0 + 0.08 * shelter;
  // 둔덕은 걷는 땅보다 어두워 막힌 곳으로 읽힌다
  float outer = smoothstep(-0.3, 2.0, edge + 1.6 * (drift - 0.5));
  y = mix(clamp(y, 0.068, 0.135), 0.074 * (1.0 + 0.5 * fine.b + 0.5 * broad.b), outer);
  // 불에 덴 자리는 검은 숯 바닥이다
  float char_ = smoothstep(0.3, 0.75, burnt + 0.55 * (drift - 0.5));
  y *= mix(1.0, 0.56 + 0.2 * fine.a, char_);

  // 잔물결이 진 재. 한 물결이 몇 화소보다 작아지면 지운다
  float wave = sin((lee.x + 1.6 * valueNoise(p / 2.3, 106u)) * 8.5);
  float waves = (1.0 - smoothstep(0.03, 0.09, px)) * smoothstep(0.35, 0.7, valueNoise(p / 4.1, 107u)) * (1.0 - road);
  vec2 slope = 0.35 * fine.rg + 0.5 * broad.rg + 0.09 * waves * wave * vec2(0.94, -0.34);
  slope += (vec2(valueNoise(p / 2.3 + 0.3, 108u), valueNoise(p / 2.3 - 0.3, 109u)) - 0.5) * 0.6;

  g.albedo = mix(g.albedo, ASH_TONE * y, cover);
  g.cavity = mix(g.cavity, 1.0, cover);
  g.slope = mix(g.slope, slope * (1.0 - 0.4 * road), cover);
  g.wet *= 1.0 - cover;
  return cover * (1.0 - 0.6 * char_);
}
#endif

// 소품에 쌓인 재 0~1. `depth`는 자리마다 1(두껍게)이거나 0.35(발치에만)다
float ashOn(vec3 world, vec3 n, float above, float depth) {
  float drift = valueNoise(world.xz / 0.55 + world.y, 110u);
  float top = smoothstep(0.35, 0.8, n.y + 0.35 * (drift - 0.5)) * smoothstep(0.5, 0.8, depth);
  float foot = 1.0 - smoothstep(0.02, 0.34, above + 0.3 * (drift - 0.6));
  return max(top, foot * smoothstep(0.0, 0.3, depth));
}

// 재는 받은 빛의 색을 옅게 되비춘다. 휘도는 그대로다
vec3 ashLight(vec3 light, float ash) {
  float y = dot(light, LUMA);
  // 하늘빛은 많이, 불빛은 덜 뺀다. 종메 빛의 원은 따뜻하게 남는다
  float fire = smoothstep(-0.2, 0.7, (light.r - light.b) / max(y, 1e-5));
  return mix(light, vec3(y), mix(0.6, 0.36, fire) * ash);
}
