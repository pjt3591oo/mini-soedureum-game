// 완벽 회피의 잔상(04의 13.4절). 멈춘 자세가 24틱 동안 옅어진다
in vec4 iDeath;
uniform vec4 uBell;
flat out float vFade;
out vec3 vNormal;
out vec3 vWorld;

void main() {
  vec4 world = actorWorld();
  vWorld = world.xyz;
  vNormal = actorNormal(aSmooth.xyz);
  vFade = 1.0 - clamp((uBell.z - iDeath.z) / 0.4, 0.0, 1.0);
  gl_Position = vFade > 0.0 ? projectionMatrix * viewMatrix * world : vec4(0.0, 0.0, 2.0, 1.0);
}
