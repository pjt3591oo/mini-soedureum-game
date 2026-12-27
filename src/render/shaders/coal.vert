// 숯어미가 던지는 숯덩이. 구르며 날고, 떨어진 뒤에는 식으며 주저앉는다
in vec4 iAt;
// 돈 각, 달아오른 정도 0~1, 난수
in vec3 iLook;
out vec3 vWorld;
out vec3 vLocal;
flat out vec2 vLook;

void main() {
  vec3 axis = normalize(vec3(cos(iLook.z * 6.28), 0.4, sin(iLook.z * 6.28)));
  float c = cos(iLook.x);
  vec3 p = position * c + cross(axis, position) * sin(iLook.x) + axis * dot(axis, position) * (1.0 - c);
  vLocal = position;
  vWorld = iAt.xyz + p * iAt.w;
  vLook = iLook.yz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
