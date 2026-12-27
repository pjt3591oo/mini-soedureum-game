// 솥에서 쏟아진 기름 덩이. 나는 쪽으로 길게 늘어난다
in vec4 iAt;
// 나는 쪽(단위 벡터가 아니어도 된다)과 달아오른 정도
in vec4 iWay;
out vec3 vWorld;
out vec3 vNormal;
flat out float vHot;

void main() {
  float speed = length(iWay.xyz);
  vec3 dir = speed > 0.001 ? iWay.xyz / speed : vec3(0.0, 1.0, 0.0);
  // 이웃한 덩이와 이어져 한 줄기로 보인다
  float stretch = 1.0 + min(speed * 7.0, 1.4);
  float along = dot(position, dir);
  // 덩이마다 다르게 울퉁불퉁하다
  vec3 lump = position * (1.0 + 0.22 * sin(position.yzx * 3.7 + float(gl_InstanceID) * 1.9));
  vec3 p = lump + dir * along * (stretch - 1.0);
  p -= (position - dir * along) * (1.0 - 1.0 / sqrt(stretch));
  vWorld = iAt.xyz + p * iAt.w;
  vNormal = normalize(position);
  vHot = iWay.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
