// 메머리의 궤적(04의 13.4절). 띠의 한쪽 끝은 자루 쪽, 다른 쪽은 머리 끝이다
in vec2 aFade;
centroid out vec2 vFade;
void main() {
  vFade = aFade;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
