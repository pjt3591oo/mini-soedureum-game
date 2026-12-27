// 정적 소품. 면의 방향에 따라 빛을 받는다(05의 5.1절).
in vec3 vWorld;
in vec3 vNormal;
centroid in vec4 vColor;
in vec4 vBaked;
flat in float vPixelwise;
flat in float vGlow;
layout(location = 0) out vec4 outColor;

// 달을 똑바로 보는 면이 받는 달빛. 지면이 받는 몫을 1로 친다
const float MOON_GAIN = 8.0;
// 불과 달군 쇠의 밝기
const float GLOW_GAIN = 2.0;

void main() {
  if (vPixelwise > 0.5 &&
    standing(vWorld, gl_FragCoord.xy * uOutput.z, 1.0 / gl_FragCoord.w, crumble(vWorld)) < 0.5) discard;
  // 어두운 값의 단계를 늘리려고 제곱근으로 담았다
  vec3 albedo = vColor.rgb * vColor.rgb;
  vec3 n = normalize(vNormal);
  vec2 p = vWorld.xz - uBellPos.xz;
  float r = length(p);
  // 재 더미는 각이 없다. 지면과 같은 결과 빛을 받아 바닥에서 부드럽게 솟는다
  bool isAsh = vColor.a < 0.5;
  bool isTop = isAsh || n.y >= 0.8;
  float above = vWorld.y - terrainY(vWorld.xz);
  bool isLow = above < 0.3;
  float ringPx = max(length(vec2(dFdx(r), dFdy(r))), 1e-4);

  // 면을 따라 편 좌표. 선 면은 가로와 높이, 누운 면은 월드 xz다
  vec3 along = isAsh || abs(n.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x));
  vec3 up = isAsh ? vec3(0.0, 0.0, -1.0) : cross(n, along);
  vec2 uv = vec2(dot(vWorld, along), dot(vWorld, up));
  vec4 grain = grainAt(uv / 1.5, dFdx(uv) / 1.5, dFdy(uv) / 1.5);
  // 그을음은 위에서 흘러내리고 물때는 아래에서 올라온다
  float run = texture(tGrain, vec2(uv.x / 3.1, uv.y / 17.0)).a * 2.0 - 1.0;
  float patches = blotch(uv + 5.0, 9.0);
  float side = 1.0 - smoothstep(0.5, 0.8, abs(n.y));
  float soot = smoothstep(0.02, 0.4, patches + 0.5 * run * side);
  float rise = side * (1.0 - smoothstep(0.2, 1.1, above + 1.3 * patches));
  float tone = 1.06 + 0.5 * grain.b + 0.25 * grain.a - 0.36 * soot - 0.25 * rise;
  // 연기는 위로 모인다. 벽의 윗부분이 어둠으로 물러나 아래의 불빛이 산다
  tone -= 0.3 * side * smoothstep(1.8, 4.6, above + patches);
  albedo *= clamp(tone, 0.35, 1.5);
  float dust = 0.0;
  float land = vBaked.w - 1.0;
  if (land > 3.0 && vGlow == 0.0) albedo = foundryStain(albedo, vWorld, above, land - 3.0);
  else if (land > 1.0 && vGlow == 0.0) albedo = farStain(albedo, vWorld, n, above, land);
  if (land > 0.0 && land <= 1.0 && vGlow == 0.0) {
    // 숲의 소품에는 재가 쌓였다. 위를 보는 면과 발치부터 희어진다
    dust = isAsh ? vBaked.w - 1.0 : ashOn(vWorld, n, above, vBaked.w - 1.0);
    albedo = mix(albedo, ASH_TONE * (0.125 + 0.03 * grain.b), dust);
  }
  vec3 bumpy = normalize(n - 0.5 * (along * grain.r + up * grain.g));

  // 선 면은 달을 보는 쪽과 등진 쪽이 한 단 넘게 갈려야 벽의 모양이 선다. 달빛은 세게, 하늘빛은 등진 만큼 덜 받는다.
  // 지면에 붙은 윗면은 지면과 같은 빛을 받는다
  float moonFace = MOON_GAIN * max(dot(bumpy, MOON_DIR), 0.0);
  float skyFace = 0.5 + 0.5 * smoothstep(-0.6, 0.6, dot(bumpy, MOON_DIR));
  // 벽 밑은 하늘이 덜 보인다
  skyFace *= mix(0.72, 1.0, smoothstep(0.0, 2.2, above));
  if (isTop && isLow) moonFace = skyFace = 1.0;
  if (isAsh) {
    float slope = max(dot(bumpy, MOON_DIR), 0.0) / MOON_DIR.y;
    moonFace = slope * slope * slope;
    skyFace = 1.0;
  }

  float f = bellFalloff(r);
  float lampE0 = vBaked.y * lampOn(vWorld.xz) + vBaked.z;
  vec3 light = uAmbient * min(vBaked.w, 1.0) * skyFace;
  light += uMoon * vBaked.x * moonFace;
  light += uLampColor * lampE0 * (1.0 - 0.7 * f);

  float bell = uBell.y * f;
  float bellFace = max(dot(bumpy, normalize(uBellPos.xyz - vWorld)), 0.0);
  if (isTop) {
    bellFace = 1.0;
    // 지면에 붙은 윗면에만 무늬를 잇는다. 높은 윗면에 그리면 조준이 어긋난다
    if (r < uBell.x && isLow && telegraphSd(vWorld.xz) > 0.0) {
      vec2 pattern = bellPattern(p, r, ringPx);
      bell = bell * pattern.x + pattern.y * bellEdge(r);
    }
  }
  // 메시는 충돌체보다 조금 넓다. 그만큼 당겨 읽어 제 그림자를 제가 받지 않게 한다
  float shadow = bellShadow(p, max(r - 0.15, 0.01), vWorld.y - uBellPos.w);
  vec3 warm = bellColor(r) * bell * (1.0 - shadow);
  light += warm * bellFace + floorBounce(warm, n, above);
  light += pointLightOn(vWorld, bumpy, 0.0);
  light = ashLight(light, dust);
  light = ridgeLight(light, clamp(land - 2.0, 0.0, 1.0));
  light = slagLight(light, land < 2.0 ? clamp(land - 1.0, 0.0, 1.0) : 0.0);
  vec3 color = albedo * light;
  if (isTop) color = groundCap(color);

  if (vGlow != 0.0) {
    // 꺼진 등은 검은 창으로 남는다
    float on = vGlow < 0.0 ? lampOn(vWorld.xz) : 1.0;
    // 흐르는 쇳물(build/pondKit.ts의 melt)은 결이 천천히 밀려가고 식은 살얼음이 낀다. 깜박이지 않는다
    if (vGlow > 0.8 && n.y > 0.5) {
      vec2 q = vWorld.xz + uBell.z * vec2(0.13, -0.09);
      q += 0.7 * (vec2(valueNoise(q / 0.6, 361u), valueNoise(q / 0.6, 362u)) - 0.5);
      vec2 film = crustCells(q / vec2(0.8, 0.62), 363u);
      float open_ = 1.0 - smoothstep(0.05, 0.4, film.x);
      float heat = clamp(0.22 + 0.62 * open_ + 0.7 * (valueNoise(q / 1.7, 364u) - 0.5), 0.0, 1.0);
      vec3 melt = mix(vec3(0.1, 0.011, 0.0015), vec3(0.75, 0.2, 0.025), heat * heat);
      outColor = vec4(mix(melt, uFogColor, max(fogAmount(r, f), sootBank(vWorld.xz))), 1.0);
#ifdef LOOK_MASK
      outColor = lookId(3.0, 0.0);
#endif
#ifdef LOOK_DATA
      outColor = lookData(vWorld, shadow, 1.0);
#endif
      return;
    }
    color = color * mix(0.12, 1.0, on) + vColor.rgb * vColor.rgb * GLOW_GAIN * abs(vGlow) * on;
  }

  outColor = vec4(mix(color, uFogColor, max(fogAmount(r, f), sootBank(vWorld.xz))), 1.0);
#ifdef LOOK_MASK
  outColor = lookId(3.0, 0.0);
#endif
#ifdef LOOK_DATA
  outColor = lookData(vWorld, shadow, 1.0);
#endif
}
