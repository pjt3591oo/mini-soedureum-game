uniform vec3 uHot[3];
uniform vec3 uCore;
uniform vec3 uAsh;
in vec2 vQ;
in vec3 vWorld;
in vec4 vFog;
flat in vec3 vLight;
flat in vec3 vLook;
layout(location = 0) out vec4 outColor;

void main() {
  float seed = vLook.z;
  vec3 color;
  float alpha;
  if (vLook.y > 0.5) {
    color = uAsh * vLight;
    alpha = 0.3 * puffMask(vQ, seed) * (1.0 - markCover(vWorld)) * vLook.x * wrapBody();
  } else {
    // 혀 모양. 위로 갈수록 가늘고 좌우로 일렁인다
    // 보간한 자리는 0과 1을 조금 벗어날 수 있다
    float y = clamp(vQ.y * 0.5 + 0.5, 0.0, 1.0);
    vec2 rise = vec2(y * 1.6 - uBell.z * 1.7, seed * 57.0);
    float sway = 0.65 * valueNoise(rise, 61u) + 0.35 * valueNoise(rise * 2.3, 62u) - 0.5;
    // 크게 휘면 갈고리로 보인다. 끝만 조금 흔들린다
    float x = abs(vQ.x + sway * 0.7 * y * y);
    // 밑이 굵고 끝이 가늘다
    float wide = 0.95 * sqrt(smoothstep(-0.04, 0.3, y)) * pow(1.0 - y, 1.2);
    float in_ = 1.0 - x / max(wide, 1e-3);
    // 위쪽부터 뜯겨 나가 혀가 갈라진다. 매끈한 물방울로 보이지 않게 한다
    float torn = valueNoise(vec2(vQ.x * 3.2 + seed * 31.0, y * 3.4 - uBell.z * 2.6), 63u);
    in_ -= 1.5 * y * smoothstep(0.35, 0.8, torn);
    float h = in_ * (1.0 - 0.8 * y) * (0.5 + 0.5 * vLook.x) * (0.6 + 0.4 * seed);
    color = mix(uHot[0], uHot[1], smoothstep(0.02, 0.25, h));
    color = mix(color, uHot[2], smoothstep(0.22, 0.55, h));
    // 핵만 밝다
    color = mix(color, uCore, smoothstep(0.62, 0.85, h));
    alpha = 0.9 * smoothstep(0.0, 0.45, in_) * smoothstep(0.0, 0.2, y) * smoothstep(0.0, 0.2, vLook.x);
  }
  if (alpha < 0.004) discard;
  outColor = vec4(mix(color, vFog.rgb, vFog.a) * alpha, alpha);
#ifdef LOOK_MASK
  if (vLook.y > 0.5 || alpha < 0.5) discard;
  outColor = lookId(8.0, 0.0);
#endif
}
