// 먼동종의 금. 놓인 종의 자리와 방향으로 옮긴다
in float aHigh;
in vec4 iAt;
out vec3 vLocal;
out float vHigh;

void main() {
  vLocal = position;
  vHigh = aHigh;
  float c = cos(iAt.w);
  float s = sin(iAt.w);
  vec3 world = iAt.xyz + vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
