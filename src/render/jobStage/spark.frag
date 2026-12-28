in vec2 vUv;
in float vHeat;
layout(location = 0) out vec4 outColor;
void main() {
  float r = dot(vUv, vUv);
  float body = max(1.0 - r, 0.0);
  vec3 color = mix(vec3(1.4, 0.16, 0.02), vec3(3.2, 1.25, 0.3), smoothstep(0.3, 1.0, vHeat));
  outColor = vec4(color * body * body * smoothstep(0.0, 0.35, vHeat), 0.0);
}
