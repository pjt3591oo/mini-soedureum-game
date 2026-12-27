// 지면 표식(05의 13.2~13.4절). vPlace = (중심 xz, 방향, 종류), vShape = (치수 셋, 예고의 채움에서 덜어 낼 비율),
// vLook = (밝기, 진행, 판의 모서리 xz). 종류의 번호는 vfx/markers.ts의 KIND다
uniform vec3 uBand;
uniform vec3 uHeatColor[4];
uniform vec3 uSheen[3];
uniform vec3 uSignal;
in vec2 vXZ;
flat in vec4 vPlace;
flat in vec4 vShape;
flat in vec4 vLook;
layout(location = 0) out vec4 outColor;

const float PI = 3.14159265;
// 톤매핑 앞에서 섞으므로 화면에서는 이보다 진하게 보인다. 띠 서넛이 겹쳤다가 함께 사라져도
// 화면이 번쩍이지 않을 만큼만 채운다
const float FILL = 0.04;

vec4 telegraph(vec2 q, float kind) {
  float s;
  float progressCoord = length(q) / vShape.x;
  if (kind < 0.5) {
    s = length(q) - vShape.x;
    // 안이 빈 고리는 안쪽 테에서 바깥으로 찬다
    if (vShape.z > 0.0) {
      s = max(s, vShape.z - length(q));
      progressCoord = (length(q) - vShape.z) / (vShape.x - vShape.z);
    }
  }
  else if (kind < 1.5) {
    s = max(length(q) - vShape.x, abs(q.y) * cos(vShape.y) - q.x * sin(vShape.y));
  } else {
    s = max(abs(q.x - vShape.x * 0.5) - vShape.x * 0.5, abs(q.y) - vShape.y);
    progressCoord = q.x / vShape.x;
  }
  float t = -s;
  float px = pixelOf(s);
  vec4 c = vec4(0.0);
  over(c, uTeleLine, FILL * (1.0 - vShape.w) * step(0.19, t) * step(progressCoord, vLook.y), 7.0);
  teleBorder(c, t, px);
  return c;
}

// 겹마다 열기 25. 화면 아래에서 양옆으로 찬다. vShape.x는 열기 0~100, vShape.y는 강공격을 모은 비율이다
vec4 feetRings(vec2 q) {
  float r = length(q);
  float px = pixelOf(r);
  vec2 down = vec2(-0.70710678, 0.70710678);
  float phi = acos(clamp(dot(q, down) / max(r, 1e-4), -1.0, 1.0));
  vec4 c = vec4(0.0);
  // 빈 곳은 출력 명도가 찬 곳의 30%쯤이다. 톤매핑이 어두운 쪽을 들어 올려 장면 값은 0.08이다
  for (int k = 0; k < 4; k++) {
    float radius = 0.72 + 0.16 * float(k);
    float fill = clamp((vShape.x - 25.0 * float(k)) / 25.0, 0.0, 1.0);
    float d = r - radius;
    float isFull = step(phi, fill * PI) * step(1e-4, fill);
    over(c, uBand, isFull * (1.0 - smoothstep(0.05, 0.06, abs(d))), 0.0);
    over(c, uHeatColor[k] * mix(0.08, 1.0, isFull), lineOf(d, 0.06, px), 8.0);
    if (fill <= 0.0 || fill >= 1.0) continue;
    vec2 side = vec2(-down.y, down.x) * sin(fill * PI);
    float dots = min(
      distance(q, (down * cos(fill * PI) + side) * radius),
      distance(q, (down * cos(fill * PI) - side) * radius)
    );
    over(c, uSignal, lineOf(dots, 0.1, px), 8.0);
  }
  if (vShape.y > 0.0) {
    // 모으는 동안 앞의 네 겹보다 굵은 호가 차오르고, 다 차면 끊긴 데 없이 이어져 밝아진다
    float full = step(1.0, vShape.y);
    float d = r - 1.4;
    over(c, uBand, 0.8 * (1.0 - smoothstep(0.08, 0.1, abs(d))), 0.0);
    over(c, uSignal * mix(0.55, 1.0, full), step(phi, vShape.y * PI) * lineOf(d, mix(0.07, 0.13, full), px), 8.0);
  }
  return c;
}

// 큰 고리의 밝기. 담금 고리는 표적이 바뀔 때마다 자리를 건너뛰고 끓음 띠는 한 틱에 켜지고 꺼진다.
// 선이 다 밝으면 그때마다 화면이 번쩍이는 것으로 세어진다. 담금 고리는 눈금을 더 밝혀 읽힌다
const float RING_LEVEL = 0.15;
const float NOTCH_LEVEL = 0.4;
// 선 곁의 어둠띠. 선이 더한 만큼 곁에서 덜어 고른 칸의 밝기가 제자리다. 예고의 어둠띠(lines.glsl)와 같은 일을 한다
const float RING_SHADE = 0.55;

// 둘레를 `count`칸으로 나눠 각 칸의 가운데에서 잰 호의 길이
float alongArc(float theta, float radius, float count) {
  return (abs(fract(theta / (2.0 * PI) * count) - 0.5)) / count * 2.0 * PI * radius;
}

vec4 signalRing(vec2 q, bool ticks) {
  float r = length(q);
  float d = r - vShape.x;
  float px = pixelOf(r);
  float theta = atan(q.y, q.x) + PI;
  float line = lineOf(d, 0.08, px) * RING_LEVEL;
  float shade = 1.0 - smoothstep(0.05, 0.24, abs(d));
  if (ticks) {
    // 안쪽으로 0.25 m인 눈금 여덟
    float arc = alongArc(theta + PI / 8.0, r, 8.0);
    float inside = step(-0.25, d) * step(d, 0.0);
    // 눈금이 먼저 서고 둘레는 눈금마다 양옆으로 그어진다. 한꺼번에 떠오르면 둘레 전체가 몇 틱에 몰려 밝아진다
    float reach = vLook.y * (PI * r / 8.0 + px);
    float drawn = 1.0 - smoothstep(reach - px, reach, arc);
    line *= drawn;
    shade *= drawn;
    float notch = min(4.0 * vLook.y, 1.0);
    shade = max(shade, notch * step(-0.33, d) * step(d, 0.0) * (1.0 - smoothstep(0.05, 0.2, arc)));
    line = max(line, inside * NOTCH_LEVEL * notch * lineOf(arc, 0.08, px));
  } else if (vShape.y > 0.5) {
    // 창이 멈추면 점선
    float count = max(round(2.0 * PI * vShape.x / 0.6), 1.0);
    float dash = 1.0 - smoothstep(0.15 - px, 0.15, alongArc(theta, vShape.x, count));
    line *= dash;
    shade *= dash;
  }
  vec4 c = vec4(0.0);
  over(c, uBand, RING_SHADE * min(vLook.x, 1.0) * shade, 0.0);
  over(c, uSignal * vLook.x, line, 8.0);
  return c;
}

vec4 mediumRing(vec2 q, int medium) {
  float r = length(q);
  float px = pixelOf(r);
  float theta = atan(q.y, q.x) + PI;
  float radius = vShape.x;
  float mark;
  if (medium == 0) mark = lineOf(r - radius - 0.06 * sin(12.0 * theta), 0.06, px);
  else if (medium == 1) {
    float arc = alongArc(theta, radius, 12.0);
    mark = 1.0 - smoothstep(0.07 - px, 0.07, length(vec2(arc, r - radius)));
  } else {
    float count = max(round(2.0 * PI * radius / 0.4), 1.0);
    float arc = alongArc(theta, radius, count);
    mark = lineOf(r - radius, 0.06, px) * (1.0 - smoothstep(0.12 - px, 0.12, arc));
  }
  vec4 c = vec4(0.0);
  // 적의 몸보다 앞서 읽히지 않게 화면 아래쪽 반만 또렷하고 뒤로 갈수록 옅다
  float front = smoothstep(-0.9, 0.7, dot(q / max(r, 1e-4), vec2(0.70710678)));
  over(c, uSheen[medium] * mix(0.22, 0.6, front), mark, 8.0);
  return c;
}

void main() {
  vec2 d = vXZ - vPlace.xy;
  vec2 dir = vec2(cos(vPlace.z), sin(vPlace.z));
  vec2 q = vec2(dot(d, dir), d.y * dir.x - d.x * dir.y);
  float kind = vPlace.w;
  vec4 c;
  if (kind < 2.5) c = telegraph(q, kind) * vLook.x;
  else if (kind < 3.5) c = feetRings(d);
  else if (kind < 5.5) c = signalRing(d, kind > 4.5);
  else c = mediumRing(d, int(kind - 5.5));
  if (c.a < 0.002) discard;
  outColor = c;
#ifdef LOOK_MASK
  if (markClass == 0.0) discard;
  outColor = lookId(markClass, 0.0);
#endif
}
