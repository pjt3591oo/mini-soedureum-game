// 무대의 공기: 화덕의 빛이 안개에 번지는 정도를 시선을 따라 적분한다. 모든 재질이 함께 쓴다.
uniform float uClock;
// 화덕 불의 자리와 세기
uniform vec4 uFire;
// 탕도의 z, 고른 사람의 x, 쇳물의 세기, 앞에 나선 정도
uniform vec4 uRun;
uniform sampler2D tGrain;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const vec3 FIRE = vec3(1.0, 0.36, 0.1);
const vec3 MELT = vec3(1.0, 0.3, 0.07);
const vec3 COLD = vec3(0.36, 0.52, 0.72);
const vec3 HAZE = vec3(0.0095, 0.0125, 0.0165);

// 한 점의 불에서 나와 a에서 b까지의 시선에 흩어진 빛
float scatterFrom(vec3 light, vec3 from, vec3 ray, float far) {
  vec3 q = from - light;
  float b = dot(ray, q);
  float h = sqrt(max(dot(q, q) - b * b, 0.02));
  return (atan((far + b) / h) - atan(b / h)) / h;
}
float smokeAt(vec2 p) {
  float a = textureLod(tGrain, p * 0.045 + vec2(uClock * 0.004, -uClock * 0.006), 2.0).a;
  float b = textureLod(tGrain, p * 0.11 + vec2(-uClock * 0.007, -uClock * 0.011), 2.0).a;
  return clamp(0.5 + 1.1 * (a - 0.5) + 0.7 * (b - 0.5), 0.0, 1.3);
}
vec3 throughAir(vec3 color, vec3 at) {
  vec3 ray = at - cameraPosition;
  float far = length(ray);
  ray /= far;
  float deep = max(far - 6.0, 0.0);
  float left = exp(-0.052 * deep);
  // 찬 안개는 바닥에 고이고 위로 옅다
  float low = exp(-max(at.y, 0.0) * 0.55);
  float smoke = smokeAt(at.xy + ray.xy * 2.0);
  vec3 haze = HAZE * (0.55 + 1.1 * low) * (0.5 + smoke);
  color = color * left + haze * (1.0 - left);
  float fire = scatterFrom(uFire.xyz, cameraPosition, ray, far);
  color += FIRE * vec3(1.0, 0.85, 0.8) * fire * uFire.w * 0.0125 * (0.35 + smoke);
  return color;
}
