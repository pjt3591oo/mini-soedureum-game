in vec2 vQ;
flat in vec4 vColor;
layout(location = 0) out vec4 outColor;
void main() {
  float alpha = vColor.a * (1.0 - smoothstep(0.35, 1.0, length(vQ)));
  if (alpha < 0.01) discard;
  outColor = vec4(vColor.rgb * alpha, alpha);
}
