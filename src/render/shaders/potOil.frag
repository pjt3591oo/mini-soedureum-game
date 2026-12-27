uniform vec3 uCrack;
// 달아오른 정도 0~1
uniform float uHot;
in vec3 vWorld;
in vec2 vQ;
layout(location = 0) out vec4 outColor;

void main() {
  float r = distance(vWorld.xz, uBellPos.xz);
  float f = bellFalloff(r);
  // 굳은 겉이 느리게 떠다니고 그 사이로 단 속이 비친다. 가장자리는 식어 검다
  float t = uBell.z;
  vec2 flow = vQ * 2.3 + vec2(0.11 * t, -0.07 * t);
  float skin = valueNoise(flow, 91u) * 0.65 + valueNoise(vQ * 5.1 - vec2(0.09, 0.13) * t, 17u) * 0.35;
  float open = 1.0 - smoothstep(0.02, 0.16, abs(skin - 0.5));
  float middle = 1.0 - smoothstep(0.35, 0.93, length(vQ));
  float heat = uHot * (0.16 * middle + open * (0.35 + 0.65 * middle));
  vec3 view = normalize(cameraPosition - vWorld);
  float sheen = pow(1.0 - max(view.y, 0.0), 3.0);
  vec3 light = uAmbient + uMoon * (0.3 + 1.6 * sheen) + bellColor(r) * uBell.y * f * 0.6;
  vec3 color = vec3(0.022, 0.014, 0.008) * light * 3.0 + uCrack * heat;
  outColor = vec4(mix(color, uFogColor, 0.6 * fogAmount(r, f)), 1.0);
}
