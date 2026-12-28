// 조명식(05의 5.1절)과 극좌표 그림자(05의 7.4절). 조명 객체를 쓰지 않는다.
uniform vec4 uBellPos;
uniform vec4 uBell;
uniform vec3 uBellColor;
uniform vec3 uAmbient;
uniform vec3 uMoon;
uniform vec3 uLampColor;
uniform sampler2D tBellShadow;
uniform sampler2D tLamp;

// 달 쪽을 보는 단위 벡터. 북서쪽 하늘, 고도 45°
const vec3 MOON_DIR = vec3(-0.5, 0.70710678, -0.5);
const float LIGHT_HEIGHT = 2.8;

float bellEdge(float r) {
  return 1.0 - smoothstep(uBell.x - 1.7, uBell.x, r);
}
float bellFalloff(float r) {
  return (1.0 - 0.72 * r / uBell.x + 0.26 * exp(-r * r / 1.7)) * bellEdge(r);
}

// 종메 빛의 색. 메머리 곁은 희고 멀수록 식은 잉걸처럼 조금 짙어진다. 넓은 면이 물들지 않게 옅게 둔다. 휘도는 그대로라 밝기의 비율이 바뀌지 않는다
vec3 bellColor(float r) {
  float away = min(r / uBell.x, 1.0);
  vec3 c = uBellColor * mix(vec3(1.0, 1.0, 0.98), vec3(1.04, 0.995, 0.83), smoothstep(0.1, 0.95, away));
  return c * dot(uBellColor, LUMA) / max(dot(c, LUMA), 1e-6);
}
// 빛을 받은 돌바닥이 되비추는 빛. 바닥에 가깝고 아래를 볼수록 많이 받는다
vec3 floorBounce(vec3 bell, vec3 n, float above) {
  return bell * 0.2 * (0.5 - 0.5 * n.y) * exp(-max(above, 0.0) * 0.8);
}

// 한 구간이 가리는 양 0~1. 그림자의 끝은 차폐체에서 먼 만큼 흐리다. y는 플레이어 지면에서 잰 높이다
float spanCover(vec2 span, float r, float y) {
  if (r <= span.x) return 0.0;
  float drop = (LIGHT_HEIGHT - y) * span.x / r;
  float soft = abs(drop) / r * (0.1 * (r - span.x) + 0.02);
  return clamp(0.5 + (span.y - LIGHT_HEIGHT + drop) / (2.0 * soft + 1e-5), 0.0, 1.0);
}

// 몸의 가운데 `start`에서 0.3 m에 걸쳐 짙어진다. 몸의 안쪽은 끝을 따지지 않는다
float groundCover(vec2 span, float start, float r, float y) {
  if (span.y <= 0.0) return 0.0;
  float ramp = smoothstep(start - 0.15, start + 0.15, r);
  return r <= span.x ? ramp : ramp * spanCover(span, r, y);
}

// `row`의 그림자. `onGround`면 적의 그림자를 몸의 가운데에서 시작해 접지 그림자와 이어지게 한다(셋째 행).
// 인물과 소품은 제 그림자를 제가 받지 않게 먼 쪽 거리에서 시작한다
// `tail`은 차폐체에서 그림자 끝까지 간 정도 0~1이다
float bellShadowRow(int row, vec2 p, float r, float y, bool onGround, out float tail) {
  tail = 0.0;
  float a = fract(atan(p.y, p.x) / 6.2831853) * 1024.0 - 0.5;
  int i = int(floor(a));
  float f = a - float(i);
  float g = 1.0 - f;
  // 3차 B-스플라인의 무게
  vec4 w = vec4(
    g * g * g,
    3.0 * f * f * f - 6.0 * f * f + 4.0,
    3.0 * g * g * g - 6.0 * g * g + 4.0,
    f * f * f
  ) / 6.0;
  float s = 0.0;
  float ds = 0.0;
  float hs = 0.0;
  for (int j = 0; j < 4; j++) {
    // 비교를 먼저 하고 섞는다. 거리를 섞으면 없는 자리에 그림자가 생긴다
    ivec2 cell = ivec2((i + j - 1) & 1023, row);
    vec4 t = texelFetch(tBellShadow, cell, 0);
    vec2 start = onGround ? texelFetch(tBellShadow, ivec2(cell.x, 2), 0).xy : t.xz;
    float d = t.x;
    float h = t.y;
    float cover = onGround ? groundCover(t.xy, start.x, r, y) : spanCover(t.xy, r, y);
    // 두 구간이 바닥에서 이어질 수 있다. 더 짙은 쪽을 쓴다
    if (cover < 1.0) {
      float next = onGround ? groundCover(t.zw, start.y, r, y) : spanCover(t.zw, r, y);
      if (next > cover) {
        d = t.z;
        h = t.w;
        cover = next;
      }
    }
    s += w[j] * cover;
    ds += w[j] * cover * d;
    hs += w[j] * cover * h;
  }
  if (s == 0.0) return 0.0;
  float d = ds / s;
  float left = max(LIGHT_HEIGHT - hs / s, 0.0);
  tail = clamp((r - d) * left / max(d * (LIGHT_HEIGHT - left), 1e-3), 0.0, 1.0);
  float sharp = mix(4.0, 1.0, clamp((r - d) / d, 0.0, 1.0));
  return clamp((s - 0.5) * sharp + 0.5, 0.0, 1.0);
}

float bellShadow(vec2 p, float r, float y) {
  if (r >= uBell.x) return 0.0;
  float tail;
  return max(bellShadowRow(0, p, r, y, false, tail), bellShadowRow(1, p, r, y, false, tail));
}
// 지면이 받는 그림자. x는 가려진 정도, y는 빛을 잃는 정도다.
// 적의 그림자는 몸보다 옅고 끝으로 갈수록 둘레의 돌이 되비춘 빛에 풀린다. 벽과 기둥의 그림자는 깊다
vec2 bellShadowGround(vec2 p, float r, float y) {
  if (r >= uBell.x) return vec2(0.0);
  float tail;
  float wall = bellShadowRow(0, p, r, y, false, tail);
  float body = bellShadowRow(1, p, r, y, true, tail);
  return vec2(max(wall, body), max(0.95 * wall, mix(0.94, 0.5, tail) * body));
}
// 그림자 속에서 받는 빛. 둘레의 달궈진 돌이 되비춰 하늘빛의 남색을 눅인다
vec3 shadeBounce(vec3 warm, float f, float blocked) {
  return warm * uBell.y * f * 0.055 * blocked;
}

// 그 자리의 점등 0~1. 파동은 곁종에서 12 m/s로 번지고 한 자리가 0.6초에 걸쳐 밝아진다
float lampOn(vec2 worldXZ) {
  vec4 lamp = texelFetch(tLamp, clamp(ivec2(floor(worldXZ / CHUNK)), ivec2(0), ivec2(15)), 0);
  return lamp.r * smoothstep(0.0, 0.6, uBell.z - lamp.g - distance(worldXZ, lamp.ba) / 12.0);
}

// 색은 지키고 휘도만 상한까지 줄인다
vec3 capLuminance(vec3 c, float cap) {
  return c * min(1.0, cap / max(dot(c, LUMA), 1e-6));
}

// 휘도 `y`를 어깨부터 눌러 담아 `top`을 넘지 않게 하는 비율
float shoulder(float y, float knee, float top) {
  float room = top - knee;
  return y <= knee ? 1.0 : (top - room * exp((knee - y) / room)) / y;
}
// 지면이 되비추는 휘도의 상한(05의 6.4절). 출력 휘도로 옮기면 빛 없는 돌 0.009에서 가장 밝은 돌 0.103까지라
// 차이가 섬광의 기준 0.10에 못 미친다(06의 18.6절). 무늬가 흐르든 그림자가 지나가든 빛이 켜지든
// 지면 혼자서는 섬광으로 세어지지 않는다. `y`는 돌의 기복이 없을 때의 휘도다
const float GROUND_TOP = 0.106;
float groundExposure(float y) {
  return shoulder(y, 0.09, GROUND_TOP);
}
// 기복을 따로 셈하지 않는 면
vec3 groundCap(vec3 c) {
  return c * groundExposure(dot(c, LUMA));
}

#ifdef POINTS
// 점광 풀(05의 10.1절). 칸 수는 프리셋이 정한다. 합의 휘도는 1.4E0에서 자른다
uniform vec4 uPointPos[POINTS];
uniform vec3 uPointColor[POINTS];
vec3 pointLight(vec2 worldXZ) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < POINTS; i++) {
    vec4 lamp = uPointPos[i];
    sum += uPointColor[i] * (1.0 - smoothstep(0.0, lamp.w, distance(worldXZ, lamp.xz)));
  }
  return capLuminance(sum, 1.4 * E0 / 0.11);
}
// 선 면이 받는 점광. 빛을 등진 면은 `back`만큼만 받아 불빛이 나온 자리가 읽힌다
vec3 pointLightOn(vec3 world, vec3 n, float back) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < POINTS; i++) {
    vec4 lamp = uPointPos[i];
    vec3 to = lamp.xyz - world;
    float face = mix(back, 1.0, max(dot(n, to) / max(length(to), 0.05), 0.0));
    sum += uPointColor[i] * face * (1.0 - smoothstep(0.0, lamp.w, length(to.xz)));
  }
  return capLuminance(sum, 1.4 * E0 / 0.11);
}
#endif
