// 날아가는 쇠침 하나. 나는 쪽으로 누운 띠가 늘 카메라를 본다. 앞의 0.5 m가 침이고 뒤가 꼬리다
in vec4 iAt;
// 나는 쪽의 단위 벡터(x, z)와 나이(0~1)
in vec3 iWay;
out vec2 vQ;
out vec3 vWorld;
flat out float vTail;

void main() {
  float tail = 0.85 * iWay.z;
  vTail = tail;
  vec3 dir = vec3(iWay.x, 0.0, iWay.y);
  float along = mix(-tail, 0.5, position.x);
  vec3 at = iAt.xyz + dir * along;
  vec3 toEye = normalize(cameraPosition - at);
  vec3 side = normalize(cross(dir, toEye) + vec3(0.0, 1e-4, 0.0));
  vQ = vec2(along, position.y);
  vWorld = at + side * position.y * iAt.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
