// 무너진 문틀을 지나는 달빛. 구멍의 세로 줄마다 삼각형 하나다. aBeam = (폭 0~1, 구멍 위끝까지 남은 거리, 나아간 거리)
in vec3 aBeam;
// 문틀이 선 땅에서 잰 높이
in float aHeight;
out float vHeight;
out vec3 vWorld;
out vec3 vBeam;
void main() {
  vWorld = position;
  vBeam = aBeam;
  vHeight = aHeight;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
