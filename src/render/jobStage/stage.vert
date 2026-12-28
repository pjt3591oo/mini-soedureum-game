// 직업 고르기의 무대와 인물. FIGURE면 파트마다의 행렬(행 셋)로 놓는다.
in vec4 aNormal;
in vec4 aColor;
in vec4 aSoft;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
out vec3 vLocalNormal;
centroid out vec4 vAlbedo;
centroid out float vGlow;
centroid out float vHot;
#ifdef FIGURE
in float aPart;
uniform vec4 uParts[PARTS * 3];
#endif

void main() {
  vec4 at = vec4(position, 1.0);
#ifdef FIGURE
  int i = int(aPart + 0.5) * 3;
  vec4 r0 = uParts[i];
  vec4 r1 = uParts[i + 1];
  vec4 r2 = uParts[i + 2];
  vWorld = vec3(dot(r0, at), dot(r1, at), dot(r2, at));
  // 늘인 파트의 법선은 늘인 만큼 되돌린다
  mat3 m = transpose(mat3(r0.xyz, r1.xyz, r2.xyz));
  vec3 stretch = max(vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])), vec3(1e-6));
  vNormal = m * (aNormal.xyz / stretch);
#else
  vWorld = position;
  vNormal = aNormal.xyz;
#endif
  vLocal = position;
  vLocalNormal = aNormal.xyz;
  vAlbedo = vec4(aColor.rgb * aColor.rgb, aColor.a);
  vGlow = aSoft.w;
  vHot = aNormal.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
