in vec3 vColor;
in vec3 vWorld;
#ifdef TALL
in float vHides;
#endif
layout(location = 0) out vec4 outColor;
void main() {
#ifdef TALL
  float grain = crumble(vWorld);
  if (standing(vWorld, gl_FragCoord.xy * uOutput.z, 1.0 / gl_FragCoord.w, grain) < 0.5) discard;
  // 뒤에 선 적의 몸이 비치게 잎과 가지가 결을 따라 성겨진다
  if (vHides > mix(0.25, 0.85, grain)) discard;
#endif
  outColor = vec4(vColor, 1.0);
}
