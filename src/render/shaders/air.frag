in vec2 vQ;
flat in vec4 vColor;
flat in float vSeed;
layout(location = 0) out vec4 outColor;
void main() {
  float edge = 0.72 + 0.16 * sin(2.0 * atan(vQ.y, vQ.x) + vSeed * 30.0);
  float alpha = vColor.a * (1.0 - smoothstep(edge - 0.3, edge, length(vQ)));
  if (alpha < 0.01) discard;
  outColor = vec4(vColor.rgb * alpha, alpha);
}
