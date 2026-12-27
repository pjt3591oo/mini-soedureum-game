// 그을음나방(04의 10.1절). 몸은 뻣뻣하고 두 날개만 접었다 편다. 위치와 방향은 뷰에서 온다
in vec2 aWing;
in vec4 iAt;
// 방향, 위상, 떨어지는 정도 0~1
in vec3 iLook;
uniform vec4 uBell;
// 그림만 키운다. 닿는 거리는 규칙이 따로 정한다. 제 크기(0.25 m)로는 화면에서 점으로 보인다
const float SPREAD = 1.8;
out vec3 vWorld;
flat out float vAsh;
out float vRim;

void main() {
  float falling = iLook.z;
  // 펄럭임은 떼마다 어긋난다. 떨어지는 나방은 날개를 접는다
  float beat = sin(uBell.z * 24.0 + iLook.y);
  float lift = mix(0.35 + 0.75 * beat, 1.35, falling);
  vec3 p = position * SPREAD;
  float side = abs(p.z);
  p.y += side * sin(lift);
  p.z = sign(p.z) * side * cos(lift);
  p *= 1.0 - 0.5 * falling;
  float c = cos(iLook.x);
  float s = sin(iLook.x);
  // 날개를 칠 때마다 몸이 조금 들썩인다
  vec3 at = iAt.xyz + vec3(0.0, -0.035 * beat * (1.0 - falling), 0.0);
  vWorld = at + vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  vRim = aWing.y;
  vAsh = aWing.x;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
