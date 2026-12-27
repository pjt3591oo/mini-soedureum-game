// 그을음으로 된 날개. 제 빛은 없고 가장자리에 앉은 재만 둘레의 빛을 돌려준다
in vec3 vWorld;
flat in float vAsh;
in float vRim;
layout(location = 0) out vec4 outColor;

// 다른 적의 바깥 윤곽과 같은 달빛 계열(장면 선형값)
const vec3 RIM = vec3(0.075, 0.105, 0.17);

void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  // 얇은 날개라 양면이 같은 빛을 받는다
  if (n.y < 0.0) n = -n;
  float r = distance(vWorld.xz, uBellPos.xz);
  float f = bellFalloff(r);
  vec3 toBell = normalize(uBellPos.xyz - vWorld);
  vec3 light = uAmbient * 1.6 + uMoon * (0.4 + 0.6 * max(dot(n, MOON_DIR), 0.0));
  light += bellColor(r) * uBell.y * f * (0.45 + 0.55 * abs(dot(n, toBell)));
#ifdef POINTS
  light += pointLight(vWorld.xz);
#endif
  float ash = vAsh * smoothstep(0.45, 0.95, vRim);
  vec3 albedo = mix(vec3(0.022, 0.021, 0.022), vec3(0.21, 0.2, 0.19), ash);
  // 날개의 가장자리는 달빛을 머금어 불빛 밖에서도 떼의 자리가 보인다. 깜박이지 않게 밝기는 늘 같다
  float rim = vAsh * mix(0.3, 1.0, smoothstep(0.2, 0.8, vRim));
  outColor = vec4(mix(albedo * light, uFogColor, fogAmount(r, f)) + RIM * rim, 1.0);
}
