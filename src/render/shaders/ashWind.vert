// 재바람의 앞뒤로 숯어미를 드나드는 재. 자리는 모두 시계에서 구해 CPU는 유니폼만 고친다
in vec3 aSeed;
uniform vec4 uBell;
// 몸의 가운데와, 들이쉬는 세기 0~1
uniform vec4 uBreath;
// 내뿜는 진행 0~1. 음수면 내뿜지 않는다
uniform float uBlow;
out vec2 vQ;
out vec3 vWorld;
flat out float vAlpha;

void main() {
  vQ = position.xy;
  vAlpha = 0.0;
  gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  bool blowing = uBlow >= 0.0;
  if (!blowing && uBreath.w <= 0.0) return;
  float turn = aSeed.x * 6.2831853;
  float t = blowing ? uBlow : fract(uBell.z * (0.55 + 0.35 * aSeed.y) + aSeed.z);
  // 들숨은 7 m 밖에서 감겨 들며 빨라지고, 날숨은 낮게 깔려 퍼진다
  float away = blowing ? mix(1.2, 5.0 + 9.0 * aSeed.y, 1.0 - pow(1.0 - t, 2.0)) : mix(3.8 + 3.4 * aSeed.y, 0.7, t * t);
  turn += blowing ? 0.4 * t : 1.3 * t * t;
  float high = blowing ? mix(1.1, 0.35 + 1.2 * aSeed.z, t) : mix(0.15 + 0.5 * aSeed.z, 1.5, t * t);
  vec2 way = vec2(cos(turn), sin(turn));
  vec3 at = vec3(uBreath.x + way.x * away, uBreath.y + high, uBreath.z + way.y * away);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  // 움직이는 쪽으로 길게 눕는다
  vec3 dir = vec3(way.x, 0.0, way.y);
  vec2 axis = normalize(vec2(dot(dir, right), dot(dir, up)) + 1e-4);
  vec2 size = vec2(0.32 + 0.34 * aSeed.z, 0.07 + 0.07 * aSeed.y) * (blowing ? 1.6 : 1.0);
  vec2 p = vQ * size;
  vWorld = at + right * (axis.x * p.x - axis.y * p.y) + up * (axis.y * p.x + axis.x * p.y);
  float fade = smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(blowing ? 0.35 : 0.8, 1.0, t));
  vAlpha = fade * (blowing ? 0.34 : 0.5 * uBreath.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
