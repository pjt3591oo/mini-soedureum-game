// 채우지 않는다. 0.5 m 선과 0.5 m 틈이 이어진다
uniform float uShow;
in float vIn;
in float vAlong;
in float vNear;
layout(location = 0) out vec4 outColor;

void main() {
  float px = pixelOf(vIn);
  float cut = max(pixelOf(vAlong), 0.01);
  float away = abs(fract(vAlong) - 0.25);
  away = min(away, 1.0 - away);
  float dash = 1.0 - smoothstep(0.25 - cut, 0.25 + cut, away);
  vec4 c = vec4(0.0);
  teleBorder(c, vIn, px);
  c *= dash * uShow * vNear;
  if (c.a < 0.004) discard;
  outColor = c;
#ifdef LOOK_MASK
  if (markClass == 0.0) discard;
  outColor = lookId(markClass, 0.0);
#endif
}
