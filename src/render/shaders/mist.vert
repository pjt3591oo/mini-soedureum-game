// 낮게 깔린 안개 판(05의 13.7절). iLayer = (높이, 세기, 씨앗)
in vec3 iLayer;
out vec3 vWorld;
flat out vec3 vLayer;
void main() {
  // 판은 플레이어를 따라다니고 무늬는 월드에 붙어 있다
  vec2 xz = uBellPos.xz + position.xz;
  // 판의 격자가 땅의 높낮이를 따라간다
  vWorld = vec3(xz.x, terrainY(xz) + iLayer.x, xz.y);
  vLayer = iLayer;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
