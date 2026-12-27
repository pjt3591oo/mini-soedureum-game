uniform vec3 uGhost;
flat in float vFade;
in vec3 vNormal;
in vec3 vWorld;
layout(location = 0) out vec4 outColor;

void main() {
  // 안은 옅고 가장자리가 선다. 통째로 칠하면 종이 인형으로 보인다
  float facing = abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld)));
  float alpha = vFade * mix(0.62, 0.2, smoothstep(0.1, 0.75, facing));
  outColor = vec4(uGhost * alpha, alpha);
}
