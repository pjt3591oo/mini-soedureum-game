in vec3 vWorld;
in vec3 vBeam;
uniform float uGain;
layout(location = 0) out vec4 outColor;
void main() {
  float r = distance(vWorld.xz, uBellPos.xz);
  float f = bellFalloff(r);
  float side = smoothstep(0.0, 0.22, vBeam.x) * (1.0 - smoothstep(0.78, 1.0, vBeam.x));
  // 천장은 그리지 않으므로 위로 갈수록 풀린다. 땅에 닿는 끝도 줄로 보이지 않게 푼다
  float body = side * smoothstep(0.0, 0.16, vBeam.y) * (1.0 - smoothstep(0.35, 1.0, vBeam.y));
  // 틈이 고르지 않아 빛살로 갈라진다. 멈춰 있고 먼지만 흐른다
  float seed = vBeam.z * 41.0;
  float streak = 0.6 * valueNoise(vec2(vBeam.x * 9.0 + seed, 0.5), 401u) + 0.4 * valueNoise(vec2(vBeam.x * 23.0 + seed, 0.5), 402u);
  vec2 q = vec2(vWorld.x + vWorld.z, vWorld.y * 1.4) / 8.0;
  float dust = 0.7 + 0.6 * texture(tGrain, q + vec2(0.004, 0.009) * uBell.z).a;
  dust *= 0.12 + 1.6 * smoothstep(0.36, 0.7, streak);
  vec3 color = uMoon * uGain * body * dust * (1.0 - 0.85 * f) *
    (1.0 - 0.7 * fogAmount(r, f)) * (1.0 - markCover(vWorld));
  outColor = vec4(color, 0.0);
}
