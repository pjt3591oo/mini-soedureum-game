flat in float vEntity;
layout(location = 0) out vec4 outColor;
void main() {
  // 플레이어의 번호는 0이라 빈 곳과 갈리게 1을 더한다
  outColor = vec4(vEntity + 1.0, 1.0 / gl_FragCoord.w, 0.0, 1.0);
}
