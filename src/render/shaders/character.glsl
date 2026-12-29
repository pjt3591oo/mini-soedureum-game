// 인물의 정점 자료. 몸, 외곽선, 실루엣이 함께 쓴다
in vec4 aNormal;
#ifdef SKIN
// 뼈를 따라 휘는 모형(actors/skins). 개체의 뼈 행렬은 그림의 한 줄에 있고 줄 번호는 instanceMatrix[3].x다
in vec4 aJoints;
#ifdef SHATTER
// 정점 자료의 칸이 모자라 두 뼈만 따르고 무게를 뼈 번호 곁에 싣는다(actors/skins/shards.ts)
#define aWeights (vec4(aJoints.z, 255.0 - aJoints.z, 0.0, 0.0) / 255.0)
#else
in vec4 aWeights;
#endif
uniform highp sampler2D tBones;
const vec4 aColor = vec4(0.0);
#define aSmooth vec4(aNormal.xyz, 0.0)
#else
in vec4 aColor;
in vec4 aSmooth;
#endif
in vec4 iColor;
in vec4 iState;
in vec4 iBaked;

#ifdef SKIN
mat4 boneAt(int bone) {
  int row = int(instanceMatrix[3].x + 0.5);
  vec4 a = texelFetch(tBones, ivec2(bone * 4, row), 0);
  vec4 b = texelFetch(tBones, ivec2(bone * 4 + 1, row), 0);
  vec4 c = texelFetch(tBones, ivec2(bone * 4 + 2, row), 0);
  return mat4(vec4(a.x, b.x, c.x, 0.0), vec4(a.y, b.y, c.y, 0.0), vec4(a.z, b.z, c.z, 0.0), vec4(a.w, b.w, c.w, 1.0));
}
mat4 rig;
bool isRigged = false;
mat4 placed() {
  if (isRigged) return rig;
  rig = boneAt(int(aJoints.x + 0.5)) * aWeights.x;
  if (aWeights.y > 0.0) rig += boneAt(int(aJoints.y + 0.5)) * aWeights.y;
  if (aWeights.z > 0.0) rig += boneAt(int(aJoints.z + 0.5)) * aWeights.z;
  if (aWeights.w > 0.0) rig += boneAt(int(aJoints.w + 0.5)) * aWeights.w;
  isRigged = true;
  return rig;
}
#elif !defined(SHATTER)
#define placed() instanceMatrix
#endif

#ifdef SHATTER
// 부서지는 주물(05의 11.6절). 죽을 때의 행렬은 그대로 두고 덩이마다 따로 날린다.
// 덩이의 중심(파트 좌표)과 난수
in vec4 aChunk;
// 때린 방향 xz, 움직이기 시작하는 시각(초), 무너지는 모습(actors/deaths.ts의 WAY)
in vec4 iDeath;
// 몸이 서 있던 자리 xz, 발의 높이, 갈라지기 전에 통째로 움직이는 초
in vec4 iOrigin;
uniform vec4 uBell;
// 정점 자료는 16칸이 한도다. 통째로 옮겨지는 거리 xyz는 행렬의 빈 마지막 줄에 얹어 온다. 0이면 그 자리에서 쓰러진다
#define iThrow vec4(instanceMatrix[0].w, instanceMatrix[1].w, instanceMatrix[2].w, iOrigin.w)
#ifndef SKIN
mat4 placed() {
  return mat4(vec4(instanceMatrix[0].xyz, 0.0), vec4(instanceMatrix[1].xyz, 0.0), vec4(instanceMatrix[2].xyz, 0.0), instanceMatrix[3]);
}
#endif
// 덩이의 중심. 모형은 덩이마다 한 뼈만 따른다. 난수의 정수부가 그 뼈다
vec3 chunkCenter() {
#ifdef SKIN
  return (modelMatrix * boneAt(int(aChunk.w)) * vec4(aChunk.xyz, 1.0)).xyz;
#else
  return (modelMatrix * placed() * vec4(aChunk.xyz, 1.0)).xyz;
#endif
}
// 산 시간 0~1
flat out float vAge;
// 깨진 뒤의 초
flat out float vSince;

const float PLATE = 1.0;
const float MUD = 2.0;
const float CHAR = 3.0;
const float ICE = 4.0;
const float CLOTH = 5.0;
const float WHOLE = 6.0;
const float SHELL = 7.0;
const float SPILL = 8.0;
const float FRAME = 9.0;
bool isWay(float way) { return abs(iDeath.w - way) < 0.5; }

// 무너지는 모습 하나. 빠르기는 m/s, [바닥값, 난수가 더하는 값]이다
struct Way {
  vec2 push;
  vec2 spread;
  vec2 up;
  // 떨어지는 세기(m/s²). 실제 중력으로는 쇠가 종이처럼 떠 보인다
  float pull;
  // 구르는 배율과, 땅에서 되튀는 배율
  float spin;
  float hop;
  float life;
  // 사라질 때까지 줄어드는 몫. 음수면 퍼진다
  float shrink;
  // 땅에서 납작해지는 몫
  float squash;
};
Way wayOf() {
  if (isWay(PLATE)) return Way(vec2(2.4, 1.2), vec2(0.7, 0.0), vec2(3.0, 1.0), 21.0, 1.0, 0.24, 1.8, 0.0, 0.0);
  if (isWay(MUD)) return Way(vec2(0.5, 1.6), vec2(0.9, 1.8), vec2(0.5, 2.4), 21.0, 0.25, 0.0, 1.2, -0.35, 0.86);
  if (isWay(CHAR)) return Way(vec2(0.5, 1.4), vec2(0.2, 0.8), vec2(0.0, 1.1), 12.0, 0.45, 0.06, 1.3, 0.85, 0.3);
  if (isWay(ICE)) return Way(vec2(1.3, 2.8), vec2(1.1, 1.8), vec2(0.9, 2.8), 21.0, 1.5, 0.42, 1.2, 0.5, 0.0);
  if (isWay(CLOTH)) return Way(vec2(2.6, 2.8), vec2(0.5, 1.3), vec2(1.8, 2.0), 3.4, 0.5, 0.0, 1.5, 0.1, 0.0);
  if (isWay(WHOLE)) return Way(vec2(0.8, 1.1), vec2(0.5, 1.1), vec2(1.5, 1.6), 19.0, 1.0, 0.3, 1.6, 0.0, 0.0);
  if (isWay(SHELL)) return Way(vec2(0.7, 1.8), vec2(1.2, 2.0), vec2(2.8, 3.2), 19.0, 0.8, 0.42, 1.35, 0.15, 0.0);
  if (isWay(SPILL)) return Way(vec2(0.2, 0.9), vec2(1.6, 2.8), vec2(0.6, 2.2), 21.0, 0.2, 0.0, 1.25, -0.4, 0.86);
  if (isWay(FRAME)) return Way(vec2(0.2, 0.7), vec2(0.3, 1.1), vec2(0.3, 1.7), 20.0, 0.5, 0.2, 1.1, 0.4, 0.0);
  return Way(vec2(2.0, 5.2), vec2(1.0, 1.9), vec2(1.0, 4.6), 21.0, 1.0, 0.24, 1.1, 0.4, 0.0);
}

vec3 turnAround(vec3 v, vec3 axis, float angle) {
  float c = cos(angle);
  return v * c + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - c);
}
// 누운 틀이 갈라지기까지 땅에 머무는 초. actors/corpses.ts의 REST_SECONDS와 같다
const float REST = 0.32;
bool isFlung() { return dot(iThrow.xz, iThrow.xz) > 0.01; }
// 통째로 넘어지는 쪽. 때린 쪽으로 곧게 누우면 화면에서는 선 채로 보이므로 옆으로 비껴 눕는다. 한 몸의 파트는 같은 쪽이다
vec2 fallWay() {
  vec2 d = iDeath.xy / max(length(iDeath.xy), 1e-3);
  if (isFlung()) return d;
  float turn = fract(iOrigin.x * 3.7 + iOrigin.y * 1.9) < 0.5 ? 0.95 : -0.95;
  return vec2(d.x * cos(turn) - d.y * sin(turn), d.x * sin(turn) + d.y * cos(turn));
}
vec3 fallAxis() {
  vec2 d = fallWay();
  return vec3(d.y, 0.0, -d.x);
}
// 갈라지기 전의 통째 움직임. 날아가거나 쓰러진다. 0~1
float carried(float t) { return iThrow.w > 0.0 ? min(t / iThrow.w, 1.0) : 1.0; }
float carryTurn(float s) {
  if (iThrow.w <= 0.0) return 0.0;
  if (!isFlung()) return isWay(SPILL) ? 0.0 : 1.5 * s * s * s;
  // 반은 한 바퀴를 더 돈다. 칸마다 다르되 한 몸의 파트는 같다
  float whole = step(0.5, fract(iOrigin.x * 3.7 + iOrigin.y * 1.9));
  return (1.45 + 6.2831853 * whole) * s;
}
vec3 carry(vec3 p, float s) {
  if (iThrow.w <= 0.0) return p;
  vec3 feet = vec3(iOrigin.x, iOrigin.z, iOrigin.y);
  if (!isFlung()) {
    // 부푼다. 속에 찬 것이 터지기 직전이다
    if (isWay(SPILL)) return feet + (p - feet) * mix(vec3(1.0), vec3(1.42, 1.18, 1.42), s * s);
    // 앞꿈치를 짚고 넘어간다
    vec3 toe = feet + 0.16 * vec3(fallWay().x, 0.0, fallWay().y);
    return toe + turnAround(p - toe, fallAxis(), carryTurn(s));
  }
  vec3 waist = feet + vec3(0.0, 0.75, 0.0);
  float arc = 2.6 * s * (1.0 - s) - 0.42 * s;
  return waist + turnAround(p - waist, fallAxis(), carryTurn(s)) + iThrow.xyz * s + vec3(0.0, arc, 0.0);
}
// 갈라진 뒤의 초. 바스러지는 몸은 덩이마다 조금씩 늦게 무너진다
float since(float t) {
  float rest = iThrow.w > 0.0 && isWay(FRAME) && !isFlung() ? REST : 0.0;
  return t - iThrow.w - rest;
}
// 덩이의 난수 셋
vec3 chunkRandom() {
  return fract(aChunk.w * vec3(1.0, 57.31, 311.7) + iState.w * vec3(0.0, 3.1, 7.7) +
    (iOrigin.x + 2.3 * iOrigin.y) * vec3(0.37, 1.13, 0.71));
}
vec3 chunkAxis(vec3 rnd) {
  if (isWay(PLATE)) {
    // 판은 누운 자세로 넘어간다
    vec3 flat_ = normalize(mat3(instanceMatrix) * vec3(1.0, 0.0, 0.0));
    vec3 side = cross(flat_, vec3(0.0, flat_.y < 0.0 ? -1.0 : 1.0, 0.0));
    return side / max(length(side), 1e-3);
  }
  // 연장은 때린 쪽으로 넘어가 눕는다
  if (isWay(WHOLE)) return normalize(fallAxis() + 0.5 * (rnd - 0.5));
  return normalize(rnd - 0.5 + vec3(0.01, 0.02, 0.03));
}
float chunkTurn(Way way, vec3 rnd, float t, float landing) {
  if (isWay(PLATE)) {
    vec3 flat_ = normalize(mat3(instanceMatrix) * vec3(1.0, 0.0, 0.0));
    return acos(clamp(abs(flat_.y), 0.0, 1.0)) * smoothstep(0.0, landing, t);
  }
  if (isWay(WHOLE)) return (1.2 + 0.5 * rnd.z) * smoothstep(0.0, landing, t);
  // 찢긴 천은 구르지 않고 뒤척인다
  if (isWay(CLOTH)) return 1.6 * sin(t * (5.0 + 4.0 * rnd.z) + 6.2831853 * rnd.x) * min(4.0 * t, 1.0);
  // 땅에 닿으면 구르기를 그친다
  return way.spin * (6.0 + 9.0 * rnd.z) * min(t, landing + 0.12) * (rnd.x < 0.5 ? -1.0 : 1.0);
}
// 자리와, 처음 닿는 시각
vec4 chunkFlight(Way way, vec3 center, vec3 rnd, float t) {
  vec2 middle = iOrigin.xy + (isFlung() ? iThrow.xz : vec2(0.0));
  float ground = iOrigin.z + (isFlung() ? iThrow.y : 0.0) + (isWay(WHOLE) ? 0.13 : 0.04);
  vec2 outward = center.xz - middle;
  outward /= max(length(outward), 0.05);
  float push = way.push.x + way.push.y * rnd.x * rnd.x;
  vec2 v = iDeath.xy * push + outward * (way.spread.x + way.spread.y * rnd.y);
  float up = way.up.x + way.up.y * rnd.z;
  float drop = max(center.y - ground, 0.0);
  float landing = (up + sqrt(up * up + 2.0 * way.pull * drop)) / way.pull;
  float hop = way.hop * (way.pull * landing - up);
  float after = t - landing;
  float height = after < 0.0 ? drop + up * t - 0.5 * way.pull * t * t : max(hop * after - 0.5 * way.pull * after * after, 0.0);
  // 땅에서는 미끄러지다 멈춘다. 천은 바람에 밀리다 공중에서 이미 느려진다
  float slide = min(t, landing) + (after > 0.0 ? 0.12 * (1.0 - exp(-after / 0.12)) : 0.0);
  if (isWay(CLOTH)) {
    v += 0.8 * vec2(cos(3.0 * t + 6.28 * rnd.y), sin(2.6 * t + 6.28 * rnd.z));
    slide = (1.0 - exp(-1.5 * slide)) / 1.5;
  }
  return vec4(center.x + v.x * slide, ground + height, center.z + v.y * slide, landing);
}

vec4 actorWorld() {
  float t = max(uBell.z - iDeath.z, 0.0);
  Way way = wayOf();
  vec3 rnd = chunkRandom();
  float broken = since(t);
  vAge = max(broken, 0.0) / way.life;
  vSince = max(broken, 0.0);
  vec4 whole = modelMatrix * placed() * vec4(position, 1.0);
  if (t <= 0.0) return whole;
  float s = carried(t);
  whole.xyz = carry(whole.xyz, s);
  if (isWay(CHAR)) broken -= 0.24 * rnd.y;
  if (broken <= 0.0) return whole;
  vec3 center = carry(chunkCenter(), s);
  vec4 flight = chunkFlight(way, center, rnd, broken);
  float landed = smoothstep(0.0, 0.16, broken - flight.w);
  vec3 arm = whole.xyz - center;
  arm = turnAround(arm, chunkAxis(rnd), chunkTurn(way, rnd, broken, flight.w));
  arm *= 1.0 - way.shrink * (way.shrink < 0.0 ? landed : vAge);
  arm.y *= 1.0 - way.squash * landed;
  return vec4(flight.xyz + arm, 1.0);
}
#else
vec4 actorWorld() {
  return modelMatrix * placed() * vec4(position, 1.0);
}
#endif
// 늘인 파트의 법선은 늘인 만큼 되돌린다
vec3 actorNormal(vec3 n) {
  mat3 m = mat3(placed());
  vec3 stretch = vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
  n = normalize(m * (n / stretch));
#ifdef SHATTER
  float t = max(uBell.z - iDeath.z, 0.0);
  float s = carried(t);
  if (iThrow.w > 0.0 && t > 0.0) n = turnAround(n, fallAxis(), carryTurn(s));
  Way way = wayOf();
  vec3 rnd = chunkRandom();
  float broken = since(t);
  if (isWay(CHAR)) broken -= 0.24 * rnd.y;
  if (t > 0.0 && broken > 0.0) {
    vec3 center = carry(chunkCenter(), s);
    n = turnAround(n, chunkAxis(rnd), chunkTurn(way, rnd, broken, chunkFlight(way, center, rnd, broken).w));
    // 납작하게 퍼진 것은 위를 본다
    n = normalize(n + vec3(0.0, 1.6 * way.squash, 0.0));
  }
#endif
  return n;
}
