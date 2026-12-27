// 굳은 쇳물 천장의 틈으로 드는 빛줄기. aBeam = (틈의 길이 방향 0~1, 땅에서 천장 쪽으로 0~1, 틈마다의 씨앗)
in vec3 aBeam;
out vec3 vWorld;
out vec3 vBeam;
void main() {
  vWorld = position;
  vBeam = aBeam;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
