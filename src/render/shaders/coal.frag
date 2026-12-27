uniform vec3 uCrack;
in vec3 vWorld;
in vec3 vLocal;
flat in vec2 vLook;
layout(location = 0) out vec4 outColor;

void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  float r = distance(vWorld.xz, uBellPos.xz);
  float f = bellFalloff(r);
  vec3 light = uAmbient * (0.7 + 0.3 * n.y) + uMoon * (0.35 + 0.65 * max(dot(n, MOON_DIR), 0.0));
  light += bellColor(r) * uBell.y * f * (0.4 + 0.6 * max(dot(n, normalize(uBellPos.xyz - vWorld)), 0.0));
  // 속이 달아 갈라진 틈으로 비친다. 겉은 검은 숯이다
  float vein = valueNoise(vLocal.xy * 3.1 + vLocal.z * 2.3 + vLook.y * 31.0, 57u);
  float open = 1.0 - smoothstep(0.03, 0.17, abs(vein - 0.5));
  vec3 color = vec3(0.05) * light + uCrack * vLook.x * (0.07 + 1.0 * open);
  outColor = vec4(mix(color, uFogColor, 0.6 * fogAmount(r, f)), 1.0);
}
