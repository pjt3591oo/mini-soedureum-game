// 입자(05의 13.5절). CPU는 태어날 때 한 번만 쓰고 여기서 움직인다.
in vec4 pBirth;
in vec4 pMove;
in vec4 pLook;
in vec4 pColor;
in vec4 pBaked;
uniform vec3 uTint[11];
out vec2 vQ;
out vec3 vWorld;
flat out vec4 vColor;
// 모양, 씨앗, 나이 0~1
flat out vec3 vKind;

const float STREAK = 0.0;
const float CORE = 1.0;
const float CHIP = 3.0;

void main() {
  float t = uBell.z - pBirth.w;
  float life = pMove.w;
  vQ = position.xy;
  vWorld = pBirth.xyz;
  vColor = vec4(0.0);
  vKind = vec3(0.0);
  // 죽었거나 아직 태어나지 않은 입자는 한 점으로 접는다
  gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  if (t < 0.0 || t >= life) return;

  float x = t / life;
  float seed = pColor.w;
  float shape = floor(pColor.z * 255.0 + 0.5);
  float drag = max(pLook.w, 0.01);
  float slow = exp(-drag * t);
  vec3 at = pBirth.xyz + pMove.xyz * (1.0 - slow) / drag;
  at.y -= 0.5 * pLook.z * t * t;
  vec3 speed = pMove.xyz * slow - vec3(0.0, pLook.z * t, 0.0);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec2 size = vec2(0.5 * mix(pLook.x, pLook.y, x * (2.0 - x)));
  // 화면을 보는 판의 아래쪽이 지면에 잠기지 않게 한다
  at.y = max(at.y, terrainY(at.xz) + up.y * size.y);

  vec2 axis = vec2(dot(speed, right), dot(speed, up));
  float rush = length(axis);
  axis = rush > 1e-3 ? axis / rush : vec2(1.0, 0.0);
  if (shape == STREAK) {
    size.x += 0.035 * rush;
  } else if (shape == CORE) {
    // 맞은 몸에 묻히지 않게 카메라 쪽으로 당긴다
    at += 0.6 * normalize(cameraPosition - at);
  } else if (shape == CHIP) {
    float a = seed * 6.2831853 + t * 24.0 * (fract(seed * 7.0) - 0.5);
    axis = vec2(cos(a), sin(a));
    size.y *= 0.35 + 0.65 * abs(cos(a * 1.3 + seed * 9.0));
  }
  vec2 p = vQ * size;
  vWorld = at + right * (axis.x * p.x - axis.y * p.y) + up * (axis.y * p.x + axis.x * p.y);

  vec3 tint = uTint[int(pColor.x * 255.0 + 0.5)];
  float r = distance(at.xz, uBellPos.xz);
  float fog = fogAmount(r, bellFalloff(r));
#ifdef ADDITIVE
  // 더하는 빛은 안개만큼 옅어질 뿐 안개색을 더하지 않는다
  float fade = shape == CORE ? 1.0 : 1.0 - smoothstep(0.55, 1.0, x);
  vColor = vec4(tint * pColor.y * 8.0 * fade * (1.0 - fog), 0.0);
#else
  vec3 light = softLight(at.xz, pBaked.xyz * vec3(1.0, 1.6, 2.6));
#ifdef POINTS
  light += 1.6 * pointLight(at.xz);
#endif
  float fade = shape == CHIP ? 1.0 - smoothstep(0.8, 1.0, x)
    : smoothstep(0.0, 0.16, x) * (1.0 - smoothstep(0.33, 1.0, x));
  // 연기의 출력 명도는 150을 넘지 않는다(04의 13.4절)
  vec3 lit = shape == CHIP ? tint * light : capLuminance(tint * light, 0.24);
  vColor = vec4(mix(lit, uFogColor, fog), pColor.y * fade);
#endif
  vKind = vec3(shape, seed, x);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
