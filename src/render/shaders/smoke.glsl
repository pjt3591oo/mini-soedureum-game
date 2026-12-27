// 연기와 조각. 정점에서 한 번 받는 빛(05의 13.5절)과, 표식 위에서 비켜 주는 양(05의 9.5절)
uniform vec4 uMarkRing[2];

// baked = 달빛 가시도, 가로등, 고정 불. 그림자와 점광은 받지 않는다. 면 항은 인물 식의 평균쯤이다
vec3 softLight(vec2 worldXZ, vec3 baked) {
  float f = bellFalloff(distance(worldXZ, uBellPos.xz));
  return uAmbient + 0.775 * (uMoon * baked.x + bellColor(distance(worldXZ, uBellPos.xz)) * uBell.y * f) +
    uLampColor * (baked.y * lampOn(worldXZ) + baked.z) * (1.0 - 0.7 * f);
}

// 조각이 화면에서 덮는 지면의 점이 표식 위면 1
float markCover(vec3 world) {
  vec3 dir = world - cameraPosition;
  vec2 g = world.xz + dir.xz * (world.y - uBellPos.w) / max(-dir.y, 1e-3);
  // 좁은 띠로 끊으면 구멍의 윤곽이 새 표식처럼 보인다. 0.3 m까지 비우고 넓게 옅어진다
  float m = 1.0 - smoothstep(0.3, 1.1, telegraphSd(g));
  m = max(m, 1.0 - smoothstep(1.35, 2.0, distance(g, uBellPos.xz)));
  for (int i = 0; i < 2; i++) {
    vec4 ring = uMarkRing[i];
    m = max(m, ring.w * (1.0 - smoothstep(0.2, 0.35, abs(distance(g, ring.xy) - ring.z))));
  }
  return m;
}

// 뭉게뭉게한 덩이 0~1. q는 −1~1
float puffMask(vec2 q, float seed) {
  vec2 p = q * 1.6 + seed * 37.0;
  float n = 0.65 * valueNoise(p, 41u) + 0.35 * valueNoise(p * 2.3, 42u);
  n += 0.22 * (valueNoise(p * 5.1, 43u) - 0.5);
  float d = length(q) + 0.7 * (n - 0.5);
  return (1.0 - smoothstep(0.35, 1.0, d)) * (1.0 - smoothstep(0.75, 1.0, length(q)));
}
