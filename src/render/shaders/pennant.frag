in vec3 vWorld;
in vec2 vCloth;
flat in float vSeed;
layout(location = 0) out vec4 outColor;

void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  float px = length(fwidth(vCloth));
  float tone = 0.11;
  if (vCloth.x >= 0.0) {
    // 끝은 길게 찢겼고 군데군데 구멍이 났다
    float torn = valueNoise(vec2(vCloth.y * 7.0 + vSeed * 31.0, vCloth.x * 1.6), 81u);
    if (vCloth.x > 0.62 + 0.5 * torn) discard;
    if (valueNoise(vCloth * vec2(6.0, 4.5) + vSeed * 17.0, 82u) > 0.83) discard;
    // 엮은 고리. 멀어지면 고른 색으로 풀린다
    vec2 link = vCloth * vec2(22.0, 14.0);
    link.x += 0.5 * mod(floor(link.y), 2.0);
    float ring = abs(length(fract(link) - 0.5) - 0.32);
    tone = mix(0.08, 0.36, (1.0 - smoothstep(0.08, 0.2, ring)) * (1.0 - smoothstep(0.006, 0.02, px)) + 0.45 * smoothstep(0.006, 0.02, px));
  }
  float r = distance(vWorld.xz, uBellPos.xz);
  float f = bellFalloff(r);
  vec3 light = uAmbient * (0.75 + 0.25 * n.y) + uMoon * (0.35 + 0.65 * abs(dot(n, MOON_DIR)));
  light += bellColor(r) * uBell.y * f * (0.35 + 0.65 * abs(dot(n, normalize(uBellPos.xyz - vWorld))));
  outColor = vec4(mix(vec3(tone, 0.96 * tone, 0.92 * tone) * light, uFogColor, fogAmount(r, f)), 1.0);
}
