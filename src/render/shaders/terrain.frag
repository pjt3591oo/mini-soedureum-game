// 지형(05의 5.1절). 돌판의 무늬는 slabs.glsl이 만든다.
uniform sampler2D tLight;
uniform vec2 uChunkOrigin;
uniform vec3 uStone;
uniform vec3 uSoil;
in vec3 vWorld;
in vec4 vNormal;
#ifdef WILD
in vec4 vGround;
in vec4 vLand;
#endif
#ifdef DELVE
// 굴 전체가 한 장이다. 서북 모서리와, 1 m가 차지하는 비율
uniform vec4 uDelveMap;
in vec4 vDelve;
in vec2 vSpot;
#endif
layout(location = 0) out vec4 outColor;

// 기운 면이 받는 빛의 비율. 평평한 지면이 1이고, 낮게 드는 빛일수록 크게 흔들린다
float relief(vec2 slope, vec2 toLight) {
  return clamp(1.0 - dot(slope, toLight), 0.5, 1.5);
}

void main() {
  vec2 xz = vWorld.xz;
  vec2 p = xz - uBellPos.xz;
  float r = length(p);
  float px = length(vec2(length(dFdx(xz)), length(dFdy(xz)))) * 0.7071;

  float ringPx = max(length(vec2(dFdx(r), dFdy(r))), 1e-4);

  // 보행 경계까지의 거리(m). 바깥이 양수다. 안쪽 4 m보다 깊으면 −4다
  float edge = (vNormal.w - 0.5) * 8.0;
  bool blocked = vNormal.w > 0.498;
  float border = edge;
#ifdef WILD
  // 길의 거리는 ±8 m를 0~1에 담았다. 8 m 밖은 모두 흙이다
  border = vGround.x > 0.995 ? 20.0 : (vGround.x - 0.5) * 16.0;
#endif
  // 경계까지의 거리가 늘어나는 쪽. 판마다 가운데의 거리를 구하는 데 쓴다
  vec2 sx = dFdx(xz);
  vec2 sy = dFdy(xz);
  float det = sx.x * sy.y - sx.y * sy.x;
  vec2 de = vec2(dFdx(border), dFdy(border));
  vec2 outward = vec2(de.x * sy.y - de.y * sx.y, de.y * sx.x - de.x * sy.x) / (abs(det) > 1e-9 ? det : 1e-9);
#ifdef DELVE
  vec4 baked = texture(tLight, (xz - uDelveMap.xy) * uDelveMap.zw);
#else
  vec4 baked = texture(tLight, ((xz - uChunkOrigin) / CHUNK * 511.0 + 0.5) / 512.0);
#endif
  float shelter = blocked ? 0.0 : clamp((1.0 - baked.a) / 0.08, 0.0, 1.0);
  Ground g;
#ifdef WILD
  // 벌과 능선의 안쪽은 제 무늬가 돌판을 남김없이 덮는다(farGround.glsl의 keep이 1). 덮일 돌판은 만들지 않는다
  // 안뜰의 판석도 그렇다(foundryGround.glsl의 keep이 1)
#ifndef SUNKEN
  float foundry = foundryShare(xz, vLand.w);
  if ((max(vLand.x, vLand.y) > 0.87 && border > 1.3) || foundry > 0.85) g = Ground(uSoil, 1.0, vec2(0.0), 0.0);
  else
#endif
#endif
#if defined(SUNKEN)
  g = sunkenGround(xz, px, border, edge, vLand, shelter);
#elif defined(STREET)
  g = streetGround(xz, vSpot, px, edge, vDelve, shelter);
#elif defined(DELVE)
  g = delveGround(xz, vSpot, px, edge, vDelve, shelter);
#else
  g = yardGround(xz, px, border, edge, clamp(outward, -1.5, 1.5), shelter, uStone, uSoil);
#endif

  // 땅이 기운 만큼 받는 빛. 평평하면 1이다
  float moonFace = 1.0;
  float skyFace = 1.0;
  float bellFace = 1.0;
  float ash = 0.0;
#ifdef WILD
  vec3 gn = normalize(vNormal.xyz);
  vec2 gradient = -gn.xz / gn.y;
#ifdef SUNKEN
  float vault = 1.0;
#else
  cliffGround(g, vWorld, gradient, uSoil);
  ash = ashGround(g, xz, px, border, edge, vGround.z, vGround.w, shelter, uStone);
  float shore = smoothstep(0.35, 0.95, vGround.y + 0.35 * (valueNoise(xz / 0.9, 63u) - 0.5));
  shore *= 1.0 - vLand.x;
  g.wet = max(g.wet, 0.8 * shore);
  g.albedo *= 1.0 - 0.25 * shore;
  slagGround(g, xz, px, border, edge, vLand.x, vGround.y, vLand.z * YARD_REACH);
  ridgeGround(g, vWorld, gradient, px, border, edge, vLand.y, vLand.z * YARD_REACH);
  foundryGround(g, xz, px, edge, foundry, vLand.w, shelter);
  cityGround(g, xz, px, border, edge, foundry, vLand.w, shelter);
  deepYardGround(g, xz, px, edge);
  // 천장의 갈비는 하늘도 조금 가린다
  float vault = vaultLight(xz, foundry);
#endif
  moonFace = clamp(dot(gn, MOON_DIR) / MOON_DIR.y, 0.0, 1.5) * vault;
  skyFace = (0.55 + 0.45 * gn.y * gn.y) * mix(0.7, 1.0, vault);
  vec3 toFire = normalize(vec3(uBellPos.x, uBellPos.w + LIGHT_HEIGHT, uBellPos.z) - vWorld);
  bellFace = clamp(dot(gn, toFire) / max(toFire.y, 0.3), 0.0, 1.5);
#endif

  float lampE0 = 1.6 * (baked.g * baked.g * lampOn(xz) + baked.b * baked.b);

  // 빛의 끝은 돌마다 다르게 꺼진다. 솟은 판은 조금 더 멀리서도 받고 줄눈과 파인 자리는 먼저 어두워진다.
  // 평균은 0이라 반경은 그대로다
  float uneven = 0.9 * blotch(xz + 53.0, 5.0) + 2.6 * dot(g.slope, p / max(r, 1e-3)) + 0.5 * (1.0 - g.cavity);
  float lit = r + clamp(uneven, -0.35, 0.35) * smoothstep(uBell.x - 2.0, uBell.x - 1.0, r);
  float f = bellFalloff(lit);
  // 하늘도 달 쪽이 밝다. 그늘에서도 돌의 기복이 한 방향으로 읽힌다
  vec2 toMoon = MOON_DIR.xz / MOON_DIR.y;
  vec3 sky = uAmbient * baked.a * skyFace;
  vec3 moon = uMoon * baked.r * moonFace;
  vec3 light = sky * relief(g.slope, 0.55 * toMoon) + moon * relief(g.slope, 1.6 * toMoon);

  // 예고 안에서는 무늬를 끈다(05의 6.4절)
  vec2 pattern = vec2(1.0, 0.0);
  if (r < uBell.x) pattern = bellPattern(p, r, ringPx);
  if (uTeleCount > 0) {
    float sd = telegraphSd(xz);
    pattern = mix(pattern, vec2(1.0, 0.0), 1.0 - smoothstep(-0.05, 0.05, sd));
  }
  // 빛 중심의 바로 밑에서는 빛이 수직이라 기운 정도가 드러나지 않는다
  vec2 toBell = -p / max(r, 1e-3) * min(r / LIGHT_HEIGHT, 1.5);
  float bell = uBell.y * f * pattern.x;
  float line = pattern.y * bellEdge(lit);
  vec2 shade = bellShadowGround(p, r, vWorld.y - uBellPos.w);
  float shadow = shade.x;
  float open_ = (1.0 - shade.y) * bellFace;
  vec3 warm = bellColor(r);
  // 돌의 기복과 상관없이 받는 빛
  vec3 steady = uLampColor * lampE0 * (1.0 - 0.7 * f) + shadeBounce(warm, f, shade.y) + pointLight(xz);
  vec3 even = ashLight(sky + moon + warm * (bell + line) * open_ + steady, ash);
  bell = (bell * relief(g.slope, toBell) + line) * open_;
  light = ashLight(light + warm * bell + steady, ash);
  vec3 color = g.albedo * light * g.cavity;
  if (g.wet > 0.0) {
    // 젖은 자리는 어둡게 가라앉고 받은 빛을 되비춘다. 스스로 빛나거나 푸르지 않아 물 장판과 갈린다
    vec3 n = normalize(vec3(-0.16 * g.slope.x, 1.0, -0.16 * g.slope.y));
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 l = normalize(vec3(uBellPos.x, uBellPos.w + LIGHT_HEIGHT, uBellPos.z) - vWorld);
    // 물막은 돌결을 메워 판판하다. 좁은 반짝임과 넓은 윤기를 겹친다
    float facing = max(dot(n, normalize(l + v)), 0.0);
    float glint = 0.8 * pow(facing, 70.0) + 0.2 * pow(facing, 14.0);
    float moonGlint = pow(max(dot(n, normalize(MOON_DIR + v)), 0.0), 10.0);
    vec3 moonGloss = mix(vec3(dot(uMoon, LUMA)), uMoon, 0.6);
    vec3 gloss = warm * bell * glint * 0.6 + moonGloss * baked.r * moonGlint * 0.6 + uAmbient * 0.012;
    // 상한에서 납작하게 잘리면 마른 칠이 벗겨진 것처럼 보인다. 그 전에 눌러 담는다
    gloss /= 1.0 + dot(gloss, LUMA) / 0.12;
    color = color * (1.0 - 0.38 * g.wet) + gloss * g.wet * g.cavity;
  }
  // 마른 돌도 닳은 면은 불빛을 조금 되비춘다. 판마다 기운 쪽이 달라 어떤 판은 번들거리고 어떤 판은 죽는다
  vec3 tilted = normalize(vec3(-g.slope.x, 1.0, -g.slope.y));
  vec3 eye = normalize(cameraPosition - vWorld);
  vec3 fire = normalize(vec3(uBellPos.x, uBellPos.w + LIGHT_HEIGHT * 0.6, uBellPos.z) - vWorld);
  float sheen = pow(max(dot(tilted, normalize(fire + eye)), 0.0), 26.0);
  color += warm * bell * g.albedo * g.cavity * 0.42 * sheen * (1.0 - g.wet);
  // 빛부터 누르고 기복은 곱으로 남긴다. 함께 누르면 돌이 납작해진다
  color *= groundExposure(dot(g.albedo * even, LUMA));
  // 재의 물결은 돌결보다 넓어 고른 칸에서도 밝은 면이 남는다. 재에서는 기복도 더 누른다
  color *= shoulder(dot(color, LUMA), 0.1, mix(0.126, 0.11, ash));

#if defined(SUNKEN)
  color += sunkenEmber(xz, px, edge, vLand.w);
#elif defined(STREET)
  color += streetEmber(xz, px, edge, vDelve);
#elif defined(DELVE)
  color += delvePit(xz, vWorld.y, px, vDelve.w);
#endif
  color = veil(color, fogAmount(r, f), xz);
  outColor = vec4(color, 1.0);
#ifdef LOOK_MASK
  outColor = lookId(blocked ? 2.0 : 1.0, 0.0);
#endif
#ifdef LOOK_DATA
  outColor = lookData(vWorld, shadow, baked.r);
#endif
}
