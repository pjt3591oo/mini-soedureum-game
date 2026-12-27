in vec3 vWorld;
in vec3 vBeam;
in float vHeight;
uniform float uGain;
layout(location = 0) out vec4 outColor;
void main() {
  float r = distance(vWorld.xz, uBellPos.xz);
  float f = bellFalloff(r);
  float side = smoothstep(0.0, 0.1, vBeam.x) * (1.0 - smoothstep(0.9, 1.0, vBeam.x));
  // 윗변은 문틀에 잘려 또렷하다. 나아갈수록 풀리되 땅까지 닿는다
  float body = side * smoothstep(0.0, 0.18, vBeam.y) * smoothstep(0.0, 0.25, vBeam.z);
  body *= mix(1.15, 0.5, smoothstep(0.3, 4.2, vBeam.z));
  // 장마다 땅에 닿는 끝이 줄무늬로 보이지 않게 푼다
  body *= smoothstep(0.0, 0.7, vHeight);
  // 빛줄기 안에서 먼지가 흐른다. 얼룩이 크면 김으로 보인다
  vec2 q = vec2(vWorld.x + vWorld.z, vWorld.y * 1.6) / 9.0;
  float dust = 0.75 + 0.5 * texture(tGrain, q + vec2(-0.008, 0.005) * uBell.z + vBeam.x * 0.13).a;
  // 빛의 방향으로도 보는 방향으로도 변하지 않는 좌표. 여러 장이 겹쳐도 빛살이 뭉개지지 않는다
  float ray = dot(vWorld, vec3(0.993, 0.616, -0.122));
  float streak = 0.62 * valueNoise(vec2(ray * 2.3, 0.5), 71u) + 0.38 * valueNoise(vec2(ray * 6.1, 0.5), 72u);
  dust *= 0.1 + 1.7 * smoothstep(0.4, 0.66, streak);
  // 종메 빛 안에서는 묻히고 그을음이 걷히면 옅어진다
  vec3 color = uMoon * uGain * body * dust * (1.0 - 0.8 * f) * (0.35 + 0.65 * uFog.y) *
    (1.0 - 0.6 * fogAmount(r, f)) * (1.0 - markCover(vWorld));
  outColor = vec4(color, 0.0);
}
