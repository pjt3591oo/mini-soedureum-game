// 직업의 효과가 공중에 긋는 띠 하나. 두 점을 잇고 옆면이 늘 카메라를 본다
in vec4 iFrom;
in vec4 iTo;
in vec4 iLook;
out vec2 vQ;
out vec3 vWorld;
flat out vec4 vLook;
// 길이, 반폭(m), 종류
flat out vec3 vShape;

void main() {
  vec3 span = iTo.xyz - iFrom.xyz;
  float long_ = max(length(span), 1e-3);
  vec3 at = iFrom.xyz + span * position.x;
  vec3 side = normalize(cross(span / long_, normalize(cameraPosition - at)) + vec3(0.0, 1e-4, 0.0));
  vQ = position.xy;
  vWorld = at + side * position.y * iFrom.w;
  vLook = iLook;
  vShape = vec3(long_, iFrom.w, iTo.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  // 베기(4), 곧은 베임(8), 그림자 날(10)은 덩치 큰 적의 등 뒤에서도 보이게 깊이만 카메라 쪽으로 당긴다
  if (iTo.w == 4.0 || iTo.w == 8.0 || iTo.w == 10.0) {
    vec4 near_ = projectionMatrix * viewMatrix * vec4(vWorld + 2.6 * normalize(cameraPosition - vWorld), 1.0);
    gl_Position.z = near_.z / near_.w * gl_Position.w;
  }
}
