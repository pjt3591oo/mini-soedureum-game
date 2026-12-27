uniform vec3 uTint;
uniform float uShow;
in vec2 vAway;
layout(location = 0) out vec4 outColor;

void main() {
  float line = 1.0 - smoothstep(0.05, 0.3, abs(vAway.x));
  float haze = 0.22 * (1.0 - smoothstep(0.1, 1.0, abs(vAway.x)));
  float a = uShow * (0.55 * line + haze);
  if (a < 0.003) discard;
  outColor = vec4(uTint * a, 0.0);
}
