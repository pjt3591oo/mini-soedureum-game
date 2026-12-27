// 추가 아직 지나지 않은 띠. position.x는 매단 자리에서 잰 길이(m), position.y는 띠를 가로지른 자리(m)다
uniform vec3 uPlace;
out vec2 vAt;

void main() {
  vec2 way = vec2(cos(uPlace.z), sin(uPlace.z));
  vec2 xz = uPlace.xy + way * position.x + vec2(-way.y, way.x) * position.y;
  vAt = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(xz.x, terrainY(xz) + 0.045, xz.y, 1.0);
}
