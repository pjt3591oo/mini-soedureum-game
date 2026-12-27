// 식은 망치로 친 종에서 번지는 파문 한 줄
uniform vec4 uFrom;
out vec2 vAway;

void main() {
  // position.x는 각, position.y는 띠를 가로지른 자리 −1~1이다
  float reach = uFrom.w + position.y * 0.9;
  vec2 xz = uFrom.xy + vec2(cos(position.x), sin(position.x)) * reach;
  vAway = vec2(position.y, uFrom.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(xz.x, terrainY(xz) + 0.06, xz.y, 1.0);
}
