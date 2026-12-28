// 들판의 풀과 나무(05의 12.6절). 빛은 땅과 같은 식을 정점에서 한 번 받는다. 잎이 작아 화소마다 셈해도 달라지지 않는다.
// 바람에 흔들리고, 플레이어와 적의 발밑에서 눕고, 예고 장판과 고리가 놓인 자리에서는 납작해진다.
// 넷째는 휘는 정도 0~1이다
in vec4 aNormal;
// 넷째는 자리의 바탕색을 받는 정도다
in vec4 aColor;
// 밑동의 자리와 도는 각
in vec4 iPlace;
// 바탕색(sqrt)과 높이 배율
in vec4 iTint;
// 달빛 가시도, 가로등, 고정 불, 너비 배율
in vec4 iBaked;
uniform vec2 uLand;
uniform sampler2D tTread;
out vec3 vColor;
out vec3 vWorld;
#ifdef TALL
// 뒤에 적이 선 정도 0~1. 그만큼 가지를 비운다
out float vHides;
#endif

// 바람이 부는 쪽. 떠다니는 재(air.vert)와 같다
const vec2 WIND = vec2(0.932, 0.362);

// 적의 발밑. 한 장이 32 m를 덮고 되풀이한다(frame/tread.ts)
float trampled(vec2 xz) {
  return textureLod(tTread, xz / 32.0, 0.0).r;
}

#ifdef TALL
// 카메라에서 이 점을 지난 시선이 적의 발, 허리, 머리 높이에 닿는 자리를 본다
float hides(vec3 world, float ground) {
  vec3 ray = world - cameraPosition;
  float most = 0.0;
  for (int i = 0; i < 3; i++) {
    float drop = world.y - ground - 0.8 * float(i);
    if (drop < 0.3) break;
    most = max(most, trampled(world.xz + ray.xz * (drop / -ray.y)));
  }
  return most;
}
#endif

#ifndef TALL
// 예고 장판 안에서는 눕는다. 예고의 앞 넷째 토막에 걸쳐 누워 갑자기 사라지지 않는다
float pressed(vec2 xz) {
  float most = 0.0;
  for (int i = 0; i < 16; i++) {
    if (i >= uTeleCount) break;
    float edge = 1.0 - smoothstep(0.1, 0.55, teleSd(i, xz));
    most = max(most, edge * smoothstep(0.0, 0.25, uTeleA[i].w));
  }
  for (int i = 0; i < 2; i++) {
    vec4 ring = uMarkRing[i];
    most = max(most, ring.w * (1.0 - smoothstep(0.15, 0.45, abs(distance(xz, ring.xy) - ring.z))));
  }
  return most;
}
#endif

void main() {
  vec2 root = iPlace.xz;
  float t = uBell.z;
  float c = cos(iPlace.w);
  float s = sin(iPlace.w);
  vec3 local = position * vec3(iBaked.w, iTint.w, iBaked.w);
  local.xz = vec2(local.x * c - local.z * s, local.x * s + local.z * c);
  vec3 n = aNormal.xyz;
  n.xz = vec2(n.x * c - n.z * s, n.x * s + n.z * c);
  n = normalize(n);

  float bend = max(aNormal.w, 0.0);
  // 넓은 물결이 들판을 훑고 지나가고, 포기마다 잘게 떤다
  float gust = sin(dot(root, WIND) * 0.55 - t * 1.5) * 0.6 + sin(dot(root, vec2(-0.21, 0.34)) + t * 0.9) * 0.4;
  float shiver = sin(t * 3.1 + root.x * 5.3 + root.y * 3.7 + position.y * 4.0);
  // 능선의 풀은 늘 바람에 누워 있다
  float push = 0.1 + 0.55 * uLand.y + (0.11 + 0.1 * uLand.y) * gust + 0.025 * shiver;
#ifdef TALL
  // 가지의 휘는 정도는 이미 작다. 잎이 잘게 흔들린다
  local.xz += WIND * bend * (1.6 * push + 0.22 * shiver);
#else
  float tall = iTint.w * 0.5;
  local.xz += WIND * bend * tall * push * 1.6;
  local.y *= 1.0 - 0.32 * uLand.y * bend;
  // 밟히면 플레이어에게서 바깥으로 눕는다. 발밑의 고리가 풀에 묻히지 않는다
  vec2 away = root - uBellPos.xz;
  float far = length(away);
  float trod = 1.0 - smoothstep(0.7, 1.7, far);
  float flat_ = max(max(0.72 * trod, 0.74 * trampled(root)), 0.86 * pressed(root));
  local.xz += away / max(far, 0.05) * trod * bend * tall * 0.7;
  local.y *= 1.0 - flat_;
#endif

  vec3 world = iPlace.xyz + local;
  vWorld = world;
#ifdef TALL
  vHides = hides(world, iPlace.y);
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);

  vec2 p = world.xz - uBellPos.xz;
  float r = length(p);
  float f = bellFalloff(r);
#ifdef TALL
  float moonFace = 0.4 + 1.5 * max(dot(n, MOON_DIR), 0.0);
  float skyFace = 0.62 + 0.38 * n.y;
#else
  float moonFace = 0.7 + 0.9 * max(dot(n, MOON_DIR), 0.0);
  float skyFace = 1.0;
#endif
  vec3 light = uAmbient * skyFace + uMoon * iBaked.x * moonFace;
  light += uLampColor * (iBaked.y * lampOn(root) + iBaked.z) * (1.0 - 0.7 * f);
  // 잎은 얇아 불빛이 뒤로도 비친다
  float bellFace = 0.45 + 0.55 * max(dot(n, normalize(uBellPos.xyz - world)), 0.0);
  float shadow = bellShadow(p, max(r, 0.01), max(world.y - uBellPos.w, 0.0));
  light += bellColor(r) * uBell.y * f * (1.0 - shadow) * bellFace + pointLight(world.xz);
  vec3 albedo = aColor.rgb * aColor.rgb * mix(vec3(1.0), iTint.rgb * iTint.rgb, aColor.a);
  // 빛 안에서도 땅보다 밝게 타지 않는다
  vec3 color = groundCap(albedo * light);
  vColor = veil(color, fogAmount(r, f), world.xz);
}
