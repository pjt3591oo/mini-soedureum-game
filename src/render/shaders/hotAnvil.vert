// 달아오른 모루의 쇠(02의 7절). 놓인 모루에 덧입힌다
in vec4 iAt;
// 번진 열 0~3
in float iHeat;
out vec3 vLocal;
flat out float vHeat;

void main() {
  vLocal = position;
  vHeat = iHeat;
  float c = cos(iAt.w);
  float s = sin(iAt.w);
  vec3 world = iAt.xyz + vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
