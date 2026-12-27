// 낮게 깔린 안개. 그을음 단이 걷히면 함께 옅어지고, 종메 빛 안에서는 물러나며 가장자리에서만 불빛을 머금는다
uniform vec3 uMist;
// 찌끼벌인 정도와 식은 능선인 정도(vfx/farAir.ts)
uniform vec2 uLand;
// 대주조당 안뜰인 정도
uniform float uYard;
in vec3 vWorld;
flat in vec3 vLayer;
layout(location = 0) out vec4 outColor;

float wisps(vec2 p) {
  float t = uBell.z;
  vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.7071;
  // 바람을 따라 길게 눕는다. 두 겹이 서로 다른 빠르기로 흘러 뭉쳤다 풀린다
  float broad = texture(tGrain, vec2(q.x / 34.0 - 0.006 * t, q.y / 17.0) + vLayer.z).a;
  float fine = texture(tGrain, vec2(q.x / 13.0 - 0.013 * t, q.y / 6.0 + 0.004 * t) + vLayer.z * 1.7).a;
  return 0.65 * broad + 0.35 * fine;
}
// 능선의 먼지. 바람을 따라 가늘고 길게 눕고 안개보다 여섯 배 빨리 흐른다
float gusts(vec2 p) {
  float t = uBell.z;
  vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.7071;
  float broad = texture(tGrain, vec2(q.x / 46.0 - 0.035 * t, q.y / 7.0) + vLayer.z).a;
  float fine = texture(tGrain, vec2(q.x / 21.0 - 0.09 * t, q.y / 2.3) + vLayer.z * 1.7).a;
  return 0.6 * broad + 0.4 * fine;
}

void main() {
  float r = distance(vWorld.xz, uBellPos.xz);
  float f = bellFalloff(r);
  float n = wisps(vWorld.xz);
  float body = smoothstep(0.5, 0.74, n);
  body = mix(body, smoothstep(0.55, 0.76, gusts(vWorld.xz)), uLand.y);
  // 벌의 연기는 더 짙고 넓다
  body = mix(body, smoothstep(0.4, 0.68, n), uLand.x);
  float alpha = vLayer.y * body * uFog.y * (1.0 + 0.55 * uLand.x);
  // 빛의 가장자리에 붙으면 찍힌 원처럼 보인다. 빛 밖으로 3 m에 걸쳐 서서히 짙어진다
  alpha *= mix(0.12, 1.0, smoothstep(uBell.x - 1.5, uBell.x + 3.0, r));
  alpha *= 1.0 - smoothstep(17.0, 21.0, r);
  alpha *= (1.0 - markCover(vWorld)) * wrapBody();
  if (alpha < 0.003) discard;
  // 월드에 붙은 고운 알갱이. 매끈한 막이 아니라 그을음이 섞인 김으로 보이고 어두운 띠가 끊긴다
  alpha *= 0.65 + 0.7 * valueNoise(vWorld.xz * 38.0 + vLayer.z * 50.0, 81u);
  // 달 쪽으로 기운 면이 밝다. 납작한 판이 두께를 가진 덩이로 보인다
  float lean = wisps(vWorld.xz + 0.9 * MOON_DIR.xz) - n;
  vec3 light = softLight(vWorld.xz, vec3(0.8, 0.0, 0.0));
  vec3 tint = mix(uMist, vec3(0.05, 0.043, 0.036), uLand.x);
  tint = mix(tint, vec3(0.4, 0.39, 0.37), uLand.y);
  // 안뜰에는 쇳가루가 섞인 잿빛 김이 낮게 깔린다
  tint = mix(tint, 0.72 * vec3(dot(uMist, LUMA)) * vec3(0.94, 1.02, 1.0), uYard);
  light = mix(light, vec3(dot(light, LUMA)), max(0.5 * uYard, max(0.6 * uLand.x, 0.85 * uLand.y)));
  vec3 color = capLuminance(tint * light * clamp(1.0 - 3.5 * lean, 0.55, 1.5), 0.06);
  outColor = vec4(mix(color, uFogColor, fogAmount(r, f)) * alpha, alpha);
}
