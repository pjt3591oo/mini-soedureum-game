in vec3 vWorld;
flat in float vFade;
layout(location = 0) out vec4 outColor;

void main() {
  // 위로 갈수록 성겨져 어둠에 묻힌다
  if (hash01(ivec2(gl_FragCoord.xy), 11u) < vFade) discard;
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  float r = distance(vWorld.xz, uBellPos.xz);
  float f = bellFalloff(r);
  vec3 light = uAmbient * (0.7 + 0.3 * n.y) + uMoon * (0.35 + 0.65 * max(dot(n, MOON_DIR), 0.0));
  light += bellColor(r) * uBell.y * f * (0.3 + 0.7 * max(dot(n, normalize(uBellPos.xyz - vWorld)), 0.0));
  light += pointLightOn(vWorld, n, 0.3);
  outColor = vec4(mix(vec3(0.075, 0.07, 0.066) * light, uFogColor, 0.6 * fogAmount(r, f)), 1.0);
}
