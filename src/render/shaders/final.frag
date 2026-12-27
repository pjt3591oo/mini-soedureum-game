// 최종 패스(05의 14.2절). CPU의 짝은 post/toneMap.ts다.
// 톤매핑 식의 출처: three.js r188의 ACESFilmicToneMapping(MIT). 원식은 Stephen Hill의 ACES 맞춤(MIT)이다.
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D tHdr;
uniform float uSaturation;
uniform float uVignette;
uniform float uGamma;
// 색각 보정. 끄면 단위 행렬이라 값이 그대로다
uniform mat3 uColorAid;
uniform float uDither;
// 되울림의 짙기와 단계를 여는 순간(vfx/echoAir.ts). 이야기에서는 0이라 값이 그대로다
uniform vec2 uEcho;
uniform int uFrame;

in vec2 vUv;
layout(location = 0) out vec4 outColor;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
// mat3는 열 순서로 받는다
const mat3 M1 = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
const mat3 M2 =
  mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);

vec3 linearToSrgb(vec3 c) {
  return mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, 12.92 * c, lessThanEqual(c, vec3(0.0031308)));
}

// 섞는 식은 MurmurHash3의 마무리 함수(Austin Appleby, 퍼블릭 도메인)다
float hash(uint h) {
  h ^= h >> 16;
  h *= 0x85ebca6bu;
  h ^= h >> 13;
  h *= 0xc2b2ae35u;
  h ^= h >> 16;
  return float(h >> 8) / 16777216.0;
}

// 삼각 분포, 진폭 2 LSB. 1.25면 화면에서 같은 값이 9화소까지 이어진다. 더 키우면 잡음이 보인다.
// 가로와 세로로 서로 다른 무리수만큼 돌아 어느 쪽 이웃과도 값이 멀다.
// 화소마다 해시를 쓰면 같은 값이 수십 화소까지 이어진다. 시작점만 채널과 프레임마다 해시로 옮긴다.
vec3 triangularNoise(ivec2 p) {
  uint seed = uint(uFrame) * 0x9e3779b9u;
  vec3 start = vec3(hash(seed + 1u), hash(seed + 2u), hash(seed + 3u));
  vec3 u = fract(start + fract(float(p.x) * 0.61803399) + fract(float(p.y) * 0.41421356));
  return 2.0 * mix(sqrt(2.0 * u) - 1.0, 1.0 - sqrt(2.0 - 2.0 * u), step(0.5, u));
}

void main() {
  // 음수를 자르지 않는다. 예고색은 빨강이 음수여야 나온다
  vec3 v = M1 * (texture(tHdr, vUv).rgb / 0.6);
  vec3 w = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  vec3 c = clamp(M2 * w, 0.0, 1.0);
  float y = dot(c, LUMA);
  c = clamp(y + (c - y) * uSaturation, 0.0, 1.0);
  c = clamp(uColorAid * c, 0.0, 1.0);
  // 먼 하늘의 붉은 기운. 위쪽 가장자리에만 얹어 가운데의 지면과 적은 그대로 읽힌다
  float rim = smoothstep(0.55, 1.05, length((vUv - vec2(0.5, 0.42)) * vec2(1.25, 1.45)));
  c += (1.0 - c) * vec3(0.075, 0.02, 0.009) * rim * (0.3 + 0.7 * vUv.y) * min(uEcho.x + 0.7 * uEcho.y, 1.3);
  c *= 1.0 - uVignette * smoothstep(0.5, 1.0, length((vUv - 0.5) * 1.4142));
  c = pow(linearToSrgb(c), vec3(1.0 / uGamma));
  c += triangularNoise(ivec2(gl_FragCoord.xy)) / 255.0 * uDither;
  outColor = vec4(c, 1.0);
}
