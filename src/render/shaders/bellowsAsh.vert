// 큰풀무의 숨에 실린 재(02의 10.3절). 자리는 모두 시계에서 구해 CPU는 유니폼만 고친다
// 난수 셋과 쓰임: 0은 찬바람, 1은 돌풍, 2는 주름 찍기의 먼지
in vec4 aSeed;
uniform vec4 uBell;
// 주둥이의 자리(높이까지)와 방향
uniform vec4 uNozzle;
// 부는 세기, 빨아들이는 세기, 돌풍과 찍기의 진행(음수면 없다)
uniform vec4 uFlow;
// 돌풍이 떠난 자리와 방향
uniform vec3 uLane;
uniform vec2 uBody;
uniform vec2 uAnvil[3];
out vec2 vQ;
out vec3 vWorld;
flat out float vAlpha;

const float REACH = 28.0;

void main() {
  vQ = position.xy;
  vAlpha = 0.0;
  gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  vec2 way;
  vec2 xz;
  float high;
  vec2 size;
  if (aSeed.w < 0.5) {
    bool blowing = uFlow.x > 0.0;
    // 들숨은 다섯에 하나만 움직인다
    if (!blowing && (uFlow.y <= 0.0 || aSeed.y > 0.36)) return;
    float spread = (aSeed.x - 0.5) * (blowing ? 1.01 : 1.7);
    float angle = uNozzle.w + spread;
    way = vec2(cos(angle), sin(angle));
    float pace = blowing ? (15.0 + 7.0 * aSeed.z) / REACH : 0.8 + 0.5 * aSeed.z;
    float t = fract(uBell.z * pace + aSeed.y * 7.31 + aSeed.z);
    float r = blowing ? 0.3 + REACH * t : mix(7.5, 0.2, t * t);
    xz = uNozzle.xz + way * r;
    // 곧은 빛줄기로 보이지 않게 한 올마다 조금씩 굽이친다
    float bend = sin(r * (0.5 + 0.5 * aSeed.z) + 40.0 * aSeed.x - uBell.z * 5.0) * 0.022 * min(r, 14.0);
    if (blowing) xz += vec2(-way.y, way.x) * bend;
    float rise = 0.12 + 1.3 * aSeed.z * aSeed.z;
    high = mix(uNozzle.y, rise, smoothstep(0.0, blowing ? 7.0 : 5.0, r));
    float open = 1.0;
    if (blowing) {
      // 모루에 부딪힌 바람은 폭 2.4 m의 그늘을 돌아 나간다. 그늘에는 재가 없고 그 가장자리가 짙다
      vec2 dir = vec2(cos(uNozzle.w), sin(uNozzle.w));
      for (int i = 0; i < 3; i++) {
        vec2 off = xz - uAnvil[i];
        float along = dot(off, dir);
        float side = off.y * dir.x - off.x * dir.y;
        float lee = smoothstep(-1.5, -0.3, along) * (1.0 - smoothstep(3.7, 4.6, along));
        float turned = 1.28 + 0.3 * abs(side);
        if (lee <= 0.0 || turned <= abs(side)) continue;
        float to = mix(abs(side), turned, lee) * (side < 0.0 ? -1.0 : 1.0);
        xz += vec2(-dir.y, dir.x) * (to - side);
        // 막 돌아 들어온 것은 비스듬히 보이므로 옅게 한다
        open = mix(1.0, 0.75, lee);
      }
      vAlpha = 0.52 * uFlow.x * open * smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.86, 1.0, t));
      // 넷에 하나는 덩이진 재, 나머지는 짧은 올이다
      bool clump = aSeed.y > 0.75;
      size = clump ? vec2(0.3, 0.13) * (0.7 + 0.8 * aSeed.z) : vec2(0.24 + 0.42 * aSeed.z, 0.045 + 0.03 * aSeed.y);
      vAlpha *= clump ? 0.7 : 1.0;
    } else {
      vAlpha = 0.5 * uFlow.y * smoothstep(0.0, 0.3, t) * (1.0 - smoothstep(0.85, 1.0, t));
      size = vec2(0.3 + 0.5 * t, 0.05 + 0.03 * aSeed.y);
    }
  } else if (aSeed.w < 1.5) {
    float t = uFlow.z;
    if (t < 0.0) return;
    way = vec2(cos(uLane.z), sin(uLane.z));
    float gone = 27.0 * t - 7.0 * aSeed.y;
    if (gone < 0.0 || gone > 20.0) return;
    xz = uLane.xy + way * gone + vec2(-way.y, way.x) * (aSeed.x - 0.5) * 2.8;
    high = mix(uNozzle.y, 0.15 + 1.2 * aSeed.z, smoothstep(0.0, 4.0, gone));
    vAlpha = 0.5 * smoothstep(0.0, 1.0, gone) * (1.0 - smoothstep(14.0, 20.0, gone));
    size = vec2(0.8 + 0.8 * aSeed.z, 0.07 + 0.08 * aSeed.y);
  } else {
    float t = uFlow.w;
    if (t < 0.0) return;
    float angle = aSeed.x * 6.2831853;
    way = vec2(cos(angle), sin(angle));
    float out_ = 1.0 - pow(1.0 - t, 2.6);
    xz = uBody + way * mix(1.8, 4.2 + 1.7 * aSeed.y, out_);
    high = 0.12 + (0.3 + 0.7 * aSeed.z) * out_;
    vAlpha = 0.34 * smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.3, 1.0, t));
    size = vec2(0.22 + 0.42 * out_, 0.16 + 0.3 * out_) * (0.7 + 0.7 * aSeed.z);
  }
  vec3 at = vec3(xz.x, terrainY(xz) + high, xz.y);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 dir = vec3(way.x, 0.0, way.y);
  vec2 axis = normalize(vec2(dot(dir, right), dot(dir, up)) + 1e-4);
  vec2 p = vQ * size;
  vWorld = at + right * (axis.x * p.x - axis.y * p.y) + up * (axis.y * p.x + axis.x * p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
