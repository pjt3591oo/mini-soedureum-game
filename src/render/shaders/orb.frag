in vec3 vShape;
in vec3 vFacing;
in vec3 vEye;
layout(location = 0) out vec4 outColor;

// 덥힌 기름의 빛깔. 채도가 낮아 불과 섞여 보이지 않는다
const vec3 DEEP = vec3(0.2, 0.07, 0.035);
const vec3 WARM = vec3(0.78, 0.45, 0.25);
const vec3 PALE = vec3(1.0, 0.86, 0.66);

void main() {
#ifdef TAIL
  float back = clamp(vShape.x, 0.0, 1.0);
  float width = mix(1.0, 0.12, pow(back, 0.7));
  float body = 1.0 - smoothstep(0.1, 1.0, abs(vShape.y) / width);
  float a = 0.5 * body * pow(1.0 - back, 1.5) * smoothstep(0.05, 0.4, vShape.z);
  if (a < 0.004) discard;
  outColor = vec4(WARM * 0.7 * a, a);
#else
  vec3 n = normalize(vFacing);
  vec3 eye = normalize(vEye);
  float front = max(dot(n, eye), 0.0);
  // 속은 비쳐 밝고 가장자리는 어둡게 감긴다. 왼쪽 위의 달빛이 맺힌다
  vec3 color = mix(DEEP, WARM, smoothstep(0.1, 0.85, front));
  color += PALE * 0.35 * smoothstep(0.02, -0.13, vShape.y) * front;
  float glint = pow(max(dot(n, normalize(eye + vec3(-0.75, 1.1, 0.2))), 0.0), 26.0);
  color += PALE * 0.9 * glint;
  outColor = vec4(color, 1.0);
#endif
}
