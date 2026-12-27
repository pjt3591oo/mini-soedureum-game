in vec2 vQ;
in vec3 vWorld;
flat in float vAlpha;
layout(location = 0) out vec4 outColor;

void main() {
  float shape = max(1.0 - dot(vQ, vQ), 0.0);
  float alpha = vAlpha * shape * shape;
  if (alpha < 0.004) discard;
  float r = distance(vWorld.xz, uBellPos.xz);
  float f = bellFalloff(r);
  vec3 light = uAmbient * 1.5 + 0.7 * uMoon + 0.5 * bellColor(r) * uBell.y * f;
  vec3 color = mix(vec3(0.33, 0.32, 0.3) * light, uFogColor, fogAmount(r, f));
  outColor = vec4(color * alpha, alpha);
}
