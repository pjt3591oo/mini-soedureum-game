// 장판의 바닥(05의 10.3절, 04의 13.5절). 정점은 표식 판의 것을 쓴다.
// vPlace = (중심 xz, 방향, 도형), vShape = (반경이나 길이, 반폭, 씨앗, 해로움), vLook = (남은 세기, 종류, 판의 모서리 xz)
uniform vec3 uHot[3];
uniform vec3 uOil;
uniform vec3 uWater;
uniform vec3 uAsh;
uniform vec3 uSheen;
in vec2 vXZ;
flat in vec4 vPlace;
flat in vec4 vShape;
flat in vec4 vLook;
// 구운 빛: 달빛 가시도, 가로등, 고정 불
flat in vec4 vBaked;
layout(location = 0) out vec4 outColor;

const vec3 SOOT = vec3(0.007, 0.006, 0.006);

// 도형까지의 실제 거리. 안쪽이 음수다
float fieldSd(vec2 q) {
  if (vPlace.w < 0.5) return length(q) - vShape.x;
  vec2 d = vec2(abs(q.x - vShape.x * 0.5) - vShape.x * 0.5, abs(q.y) - vShape.y);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// 식어 갈라진 숯덩이의 틈까지 거리(칸의 단위)와 그 덩이의 번호.
// 잡음의 등고선을 틈으로 쓰면 고리와 갈고리가 생긴다. 덩이의 경계는 꺾이고 갈라질 뿐 말리지 않는다
vec2 clinker(vec2 p) {
  ivec2 cell = ivec2(floor(p));
  vec2 f = fract(p);
  float first = 8.0;
  float second = 8.0;
  float id = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      ivec2 at = cell + ivec2(x, y);
      float a = hash01(at, 51u);
      vec2 d = vec2(x, y) + 0.12 + 0.76 * vec2(a, hash01(at, 52u)) - f;
      float away = dot(d, d);
      if (away < first) {
        second = first;
        first = away;
        id = a;
      } else second = min(second, away);
    }
  }
  return vec2(sqrt(second) - sqrt(first), id);
}
// 갈라진 틈의 불. 가장자리는 흑열, 속은 황열이다. 불이 산 자리는 드문드문하고 대부분은 검게 식어 있다
void embers(inout vec4 c, vec2 q, float heat) {
  vec2 p = q + vShape.z * 91.0;
  float live = heat * smoothstep(0.42, 0.72, valueNoise(p * 1.3 + 7.0, 59u));
  if (live < 0.01) return;
  vec2 bend = vec2(valueNoise(p * 5.0, 53u), valueNoise(p * 5.0 + 9.0, 54u)) - 0.5;
  vec2 rock = clinker(p * 3.4 + 0.5 * bend);
  // 틈 둘레의 돌이 은은히 달았다. 덩이마다 단 정도가 다르다
  over(c, uHot[0] * (0.5 + 0.7 * rock.y), 0.55 * live * (1.0 - smoothstep(0.0, 0.5, rock.x)), 0.0);
  float h = live * (1.0 - smoothstep(0.0, 0.09 + 0.1 * live, rock.x)) * (0.55 + 0.6 * valueNoise(p * 9.0, 55u));
  vec3 color = mix(uHot[0], uHot[1], smoothstep(0.12, 0.45, h));
  color = mix(color, uHot[2], smoothstep(0.6, 0.95, h));
  over(c, color, 0.9 * smoothstep(0.05, 0.4, h), 8.0);
}

vec3 groundLight() {
  vec2 p = vXZ - uBellPos.xz;
  float r = length(p);
  float f = bellFalloff(r);
  float blocked = bellShadowGround(p, r, terrainY(vXZ) - uBellPos.w).y;
  vec3 warm = bellColor(r);
  return uAmbient + uMoon * vBaked.x + warm * uBell.y * f * (1.0 - blocked) + shadeBounce(warm, f, blocked) +
    uLampColor * (vBaked.y * lampOn(vXZ) + vBaked.z) * (1.0 - 0.7 * f);
}
vec3 matte(vec3 albedo, vec3 light) {
  return groundCap(albedo * light);
}

void main() {
  vec2 d = vXZ - vPlace.xy;
  vec2 dir = vec2(cos(vPlace.z), sin(vPlace.z));
  vec2 q = vec2(dot(d, dir), d.y * dir.x - d.x * dir.y);
  float s = fieldSd(q);
  float px = pixelOf(s);
  int kind = int(vLook.y + 0.5);
  float ragged = s + 0.34 * (valueNoise(vXZ * 3.0 + vShape.z * 17.0, 53u) - 0.5);
  vec4 c = vec4(0.0);
  if (kind <= 1) {
    // 지면에 깔리는 흐린 빛. 더하지 않고 덮어서 겹쳐도 제 색을 넘지 않는다
    float away = 1.0 - smoothstep(0.0, 1.5, max(s, 0.0));
    over(c, mix(uHot[0], uHot[1], 0.7), 0.1 * away * away, 0.0);
    float inside = 1.0 - smoothstep(-0.16, 0.06, ragged);
    if (kind == 0) {
      over(c, SOOT, 0.72 * inside, 0.0);
      embers(c, q, inside * (1.0 - 0.75 * abs(q.y) / vShape.y));
    } else {
      over(c, uOil * 0.6, 0.8 * inside, 0.0);
      // 검은 기름에 비친 불빛이 천천히 일렁인다
      float glint = valueNoise(vXZ * vec2(2.1, 2.9) + vec2(uBell.z * 0.35, vShape.z * 23.0), 54u);
      over(c, uHot[0], 0.3 * inside * smoothstep(0.6, 0.9, glint), 0.0);
      // 불은 웅덩이의 가장자리에서 타고 가운데는 검은 기름으로 남는다
      embers(c, q * 0.8, inside * smoothstep(-0.9, -0.15, s));
    }
  } else if (kind == 2) {
    // 바람에 쓸려 뭉치고 끊긴 재. 범위는 가장자리로 갈수록 성겨지는 농도로 읽힌다
    vec3 color = matte(uAsh * 0.95, groundLight());
    vec2 p = vXZ + vShape.z * 37.0;
    vec2 w = vec2(0.8 * p.x + 0.6 * p.y, 0.8 * p.y - 0.6 * p.x);
    float inside = 1.0 - smoothstep(-1.1, 0.15, s + 0.7 * (valueNoise(p * 1.3, 53u) - 0.5));
    float drift = valueNoise(w * vec2(1.1, 2.3), 55u) * 0.5 + valueNoise(p * 3.7, 56u) * 0.3 +
      valueNoise(w * 9.1, 60u) * 0.2;
    over(c, color, 0.38 * inside, 0.0);
    over(c, color, 0.62 * inside * smoothstep(0.72 - 0.3 * inside, 0.9 - 0.26 * inside, drift), 0.0);
    // 덩이에 붙은 자잘한 조각. 크기와 모양이 제각각이다
    float flake = valueNoise(w * vec2(13.0, 21.0), 61u) * 0.6 + valueNoise(p * 31.0, 62u) * 0.4;
    over(c, color * 1.25, 0.4 * inside * smoothstep(0.3, 0.6, drift) * smoothstep(0.62, 0.74, flake), 0.0);
  } else {
    vec3 light = groundLight();
    float inside = 1.0 - smoothstep(-0.3, 0.1, ragged);
    bool oil = kind == 4;
    over(c, matte(oil ? uOil * 0.6 : uWater, light), (oil ? 0.8 : 0.62) * inside, 0.0);
    // 물결은 젖은 자리에만 지나간다. 받은 빛만 되비치므로 스스로 빛나지 않는다
    // 카메라가 비스듬히 보므로 윤기가 화면 가로로 길게 눕는다
    float t = oil ? 0.0 : uBell.z * 0.5;
    vec2 w = vec2(vXZ.x + vXZ.y, vXZ.x - vXZ.y) * 0.7071;
    float wave = valueNoise(vec2(w.x * 0.9 + 0.3 * t, w.y * 4.2 + t), 57u) * 0.6 +
      valueNoise(vec2(w.x * 1.6 - 0.4 * t, w.y * 7.5 - 0.7 * t), 58u) * 0.4;
    float crest = smoothstep(0.56, 0.74, wave);
    vec3 gloss = groundCap(uSheen * dot(light, LUMA) * 0.35);
    over(c, gloss, 0.55 * crest * inside, 0.0);
  }
  c *= vLook.x;
  if (vShape.w > 0.0) {
    // 떼로 흩어지는 불씨의 테두리는 옅다. 둘레가 온통 고리로 덮이면 예고가 묻힌다
    vec4 bare = c;
    teleBorder(c, -s, px);
    c = mix(bare, c, vShape.w);
  }
  if (c.a < 0.002) discard;
  outColor = c;
#ifdef LOOK_MASK
  if (markClass == 0.0) discard;
  outColor = lookId(markClass, 0.0);
#endif
}
