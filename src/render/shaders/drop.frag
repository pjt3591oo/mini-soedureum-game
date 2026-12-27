uniform vec4 uBell;
in vec3 vAt;
flat in vec3 vLook;
flat in vec4 vTint;
layout(location = 0) out vec4 outColor;

// 바닥과 나란한 지름 0.5 m의 고리. 내려다보는 각만큼 눕는다
float ring(float height) {
  vec2 q = vec2(vAt.x / 0.25, (vAt.y - height) / 0.1);
  return 1.0 - smoothstep(0.1, 0.24, abs(length(q) - 1.0));
}
// 이름쇠의 마름모. 고리의 수가 4면 고리 셋과 마름모다
float diamond(float height) {
  float d = abs(vAt.x) / 0.2 + abs(vAt.y - height) / 0.3;
  return 1.0 - smoothstep(0.1, 0.22, abs(d - 0.85));
}
// 기둥을 감아 오르는 두 가닥. 앞으로 도는 쪽이 밝다
float strand(float turn) {
  float a = 2.3 * vAt.y - 1.7 * uBell.z + turn;
  float off = abs(vAt.x - 0.4 * sin(a));
  return (1.0 - smoothstep(0.012, 0.085, off)) * (0.35 + 0.65 * (0.5 + 0.5 * cos(a)));
}
// 기둥을 따라 오르는 불티
float motes() {
  float lift = vAt.y - 1.1 * uBell.z;
  float cell = floor(lift / 0.55);
  float pick = fract(sin(cell * 91.7) * 4375.5);
  vec2 q = vec2(vAt.x - 0.62 * (pick - 0.5), (fract(lift / 0.55) - 0.5) * 0.55);
  return 1.0 - smoothstep(0.02, 0.07, length(q * vec2(1.0, 0.6)));
}

void main() {
  float shown = vLook.z * smoothstep(0.0, 1.0, vLook.x);
  if (vLook.y > 9.5) {
    // 이름쇠의 후광. 땅에 누운 옅은 고리 둘과 천천히 도는 살. 채우지 않아 바닥이 비친다
    float R = vTint.w;
    float r = length(vAt.xy) / R;
    float turn = atan(vAt.y, vAt.x);
    float rays = pow(0.5 + 0.5 * cos(6.0 * turn + 0.5 * uBell.z), 7.0) * smoothstep(0.12, 0.3, r) * (1.0 - smoothstep(0.35, 0.95, r));
    float go = fract(0.4 * uBell.z);
    float wave = (1.0 - smoothstep(0.0, 0.07, abs(r - mix(0.2, 0.95, go)))) * sin(3.14159 * go);
    float band = 1.0 - smoothstep(0.0, 0.035, abs(r - 0.42));
    float pool = pow(max(1.0 - r, 0.0), 2.5);
    if (vLook.y > 10.5) {
      // 벌의 후광. 테가 부위의 수대로 네 토막이고 천천히 돈다
      float part = abs(fract(turn / 6.2831853 * 4.0 + 0.05 * uBell.z) - 0.5);
      band = (1.0 - smoothstep(0.0, 0.05, abs(r - 0.6))) * smoothstep(0.08, 0.14, part) * 1.6;
      rays = 0.0;
    }
    outColor = vec4(vTint.rgb * shown * (0.5 * band + 0.3 * wave + 0.32 * rays + 0.3 * pool), 0.0);
    return;
  }
  float rise = max(vTint.w - 1.0, 0.0);
  float beam = 1.0 - smoothstep(0.03 + 0.012 * rise, 0.06 + 0.03 * rise, abs(vAt.x));
  float halo = 0.14 * pow(max(1.0 - abs(vAt.x) / (0.36 + 0.1 * rise), 0.0), 2.0);
  // 위로 갈수록 옅어져 판의 끝이 잘려 보이지 않는다
  float fade = 1.0 - smoothstep(0.55, 1.0, vAt.z);
  float light = beam + halo;
  bool isSet = vLook.y > 4.5;
  if (vLook.y > 3.5) light = max(max(light, isSet ? 0.0 : 0.75 * max(strand(0.0), strand(3.14159))), 0.9 * motes());
  light *= fade;
  // 고리 0~3개. 가운데가 1.1 m다. 낮은 기둥에서는 함께 내려온다
  float rings = isSet ? 4.0 : min(vLook.y, 3.0);
  float waist = 1.1 * min(vTint.w, 1.0);
  for (float i = 0.0; i < rings; i++) light = max(light, ring(waist + (isSet ? 0.15 : 0.26) * (i - 0.5 * (rings - 1.0))));
  if (vLook.y > 3.5 && !isSet) light = max(light, diamond(1.95));
  outColor = vec4(vTint.rgb * light * shown, 0.0);
}
