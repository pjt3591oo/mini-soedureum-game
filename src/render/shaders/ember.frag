uniform vec3 uHot[2];
in vec2 vQ;
flat in float vHeat;
flat in float vShow;
layout(location = 0) out vec4 outColor;
void main() {
  float d = length(vQ);
  float body = 1.0 - smoothstep(0.15, 0.6, d);
  float halo = 0.22 * pow(max(1.0 - d, 0.0), 2.0);
  // 오르며 식는다
  vec3 color = mix(uHot[0], uHot[1], clamp(1.3 * vHeat - 0.15, 0.0, 1.0));
  outColor = vec4(max(color, 0.0) * (body + halo) * vShow, 0.0);
}
