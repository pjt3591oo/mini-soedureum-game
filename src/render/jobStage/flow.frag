// FLAME: 아가리 안의 불길. MELTED: 탕도의 쇳물. SMOKE: 바닥에 깔려 흐르는 연기.
in vec2 vUv;
in vec3 vWorld;
layout(location = 0) out vec4 outColor;

float noise(vec2 p) { return texture(tGrain, p).a * 2.0 - 1.0; }

void main() {
#ifdef FLAME
  vec2 p = vUv;
  float rise = uClock * 0.11;
  float a = noise(vec2(p.x * 0.42, p.y * 0.3 - rise));
  float b = noise(vec2(p.x * 0.95 + 0.4, p.y * 0.55 - rise * 1.8));
  float lick = p.y + 0.42 * a * (0.3 + p.y) + 0.24 * b * (0.25 + p.y);
  float side = 1.0 - pow(min(abs(p.x * 2.0 - 1.0), 1.0), 2.4);
  float body = (1.0 - smoothstep(0.02, 0.82, lick)) * side;
  // 안벽에 어린 붉은 빛
  vec3 color = vec3(0.5, 0.075, 0.012) * (0.35 + 0.65 * (1.0 - p.y)) * (0.75 + 0.5 * b);
  color = mix(color, vec3(1.7, 0.36, 0.04), smoothstep(0.12, 0.45, body));
  color = mix(color, vec3(2.6, 1.05, 0.22), smoothstep(0.45, 0.85, body));
  outColor = vec4(throughAir(color * uFire.w, vWorld), 1.0);
#elif defined(MELTED)
  float across = vUv.y * 2.0 - 1.0;
  float x = vWorld.x;
  float crust = noise(vec2(x * 0.16 - uClock * 0.012, across * 0.09 + 0.3));
  float crack = noise(vec2(x * 0.5 - uClock * 0.021, across * 0.22));
  float near = exp(-pow((x - uRun.y) / 1.15, 2.0)) * uRun.w;
  float heat = 0.5 + 0.5 * near + 0.35 * crust - 0.3 * across * across;
  float skin = smoothstep(0.05, 0.35, crack + 0.5 * crust - 0.55 * near);
  vec3 hot = mix(vec3(0.9, 0.1, 0.012), vec3(2.3, 0.62, 0.09), smoothstep(0.3, 0.95, heat));
  hot = mix(hot, vec3(3.0, 1.5, 0.5), smoothstep(0.95, 1.35, heat));
  vec3 color = mix(hot, vec3(0.12, 0.014, 0.004), 0.86 * skin);
  // 화면 밖으로 갈수록 식어 있다
  color *= mix(0.3, 1.0, smoothstep(6.5, 1.5, abs(x - uRun.y)));
  outColor = vec4(throughAir(color * uRun.z, vWorld), 1.0);
#else
  float drift = uClock * 0.006;
  float a = noise(vec2(vWorld.x * 0.055 + drift, vWorld.y * 0.12 - drift * 0.6 + vWorld.z * 0.31));
  float b = noise(vec2(vWorld.x * 0.13 - drift * 1.6, vWorld.y * 0.24 - drift + vWorld.z * 0.17));
  float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
  float body = smoothstep(-0.15, 0.75, 0.7 * a + 0.4 * b + 0.12) * edge * pow(max(1.0 - vUv.y, 0.0), 1.6) * smoothstep(0.0, 0.06, vUv.y);
  vec3 toFire = uFire.xyz - vWorld;
  vec3 light = FIRE * uFire.w * 0.5 / (1.0 + dot(toFire, toFire)) + COLD * 0.02;
  float melt = uRun.z * exp(-abs(vWorld.z - uRun.x) * 1.2) * exp(-vWorld.y * 2.4);
  light += MELT * melt * 0.07 * (0.5 + exp(-pow((vWorld.x - uRun.y) / 1.2, 2.0)));
  // 미리 곱한 알파
  outColor = vec4(light * body, body * 0.32);
#endif
}
