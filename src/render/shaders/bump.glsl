#ifdef SKIN
// 결의 그림이 가리키는 법선. 새로 편 uv가 커지는 두 쪽을 화면 미분으로 찾는다(tools/models/bake.ts)
vec3 bumped(vec3 n, vec2 lean, vec3 at, vec2 uv) {
  vec3 dx = dFdx(at);
  vec3 dy = dFdy(at);
  vec2 ux = dFdx(uv);
  vec2 uy = dFdy(uv);
  vec3 a = cross(dy, n);
  vec3 b = cross(n, dx);
  vec3 t = a * ux.x + b * uy.x;
  vec3 s = a * ux.y + b * uy.y;
  float most = max(dot(t, t), dot(s, s));
  if (most < 1e-20) return n;
  float up = sqrt(max(1.0 - dot(lean, lean), 0.05));
  return normalize((t * lean.x + s * lean.y) * inversesqrt(most) + n * up);
}
#endif
