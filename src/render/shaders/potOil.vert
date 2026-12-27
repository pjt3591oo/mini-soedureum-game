// 솥 안의 기름 겉. 솥이 기울어도 물낯은 눕지 않는다
uniform mat4 uPot;
// 물낯의 높이와 넘칠 수 있는 가장 높은 자리(솥의 좌표)
uniform vec2 uLevel;
out vec3 vWorld;
out vec2 vQ;

void main() {
  vec3 up = vec3(uPot[0].y, uPot[1].y, uPot[2].y);
  float slope = -dot(up.xz, position.xz) / max(up.y, 0.35);
  vec3 p = vec3(position.x, clamp(uLevel.x + slope, uLevel.x - 0.09, uLevel.y), position.z);
  vQ = position.xz;
  vWorld = (uPot * vec4(p, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
