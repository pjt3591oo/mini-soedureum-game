// 접지 그림자(05의 11.7절). 가운데 0.78에서 가장자리 0으로 옅어지고 예고 안에서는 절반이다
in vec2 vLocal;
in vec2 vXZ;
layout(location = 0) out vec4 outColor;
void main() {
  float alpha = 0.78 * (1.0 - smoothstep(0.2, 1.0, length(vLocal)));
  if (telegraphSd(vXZ) < 0.0) alpha *= 0.5;
  outColor = vec4(0.0, 0.0, 0.0, alpha);
}
