uniform vec3 uCrack;
in vec3 vWorld;
in vec3 vNormal;
flat in float vHot;
layout(location = 0) out vec4 outColor;

void main() {
  vec3 n = normalize(vNormal);
  float r = distance(vWorld.xz, uBellPos.xz);
  float f = bellFalloff(r);
  vec3 view = normalize(cameraPosition - vWorld);
  float shine = pow(max(dot(reflect(-view, n), MOON_DIR), 0.0), 18.0);
  vec3 light = uAmbient * (0.7 + 0.3 * n.y) + uMoon * max(dot(n, MOON_DIR), 0.0);
  light += bellColor(r) * uBell.y * f * (0.3 + 0.7 * max(dot(n, normalize(uBellPos.xyz - vWorld)), 0.0));
  // 아래쪽 배에 단 속이 비친다
  float belly = smoothstep(0.35, -0.7, n.y);
  vec3 color = vec3(0.022, 0.014, 0.008) * 2.0 * light + uMoon * shine * 0.9 + uCrack * vHot * (0.03 + 0.8 * belly * belly);
  outColor = vec4(mix(color, uFogColor, 0.6 * fogAmount(r, f)), 1.0);
}
