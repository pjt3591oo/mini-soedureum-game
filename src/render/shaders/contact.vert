in vec4 iDisc;
out vec2 vLocal;
out vec2 vXZ;
void main() {
  vLocal = position.xz;
  vXZ = iDisc.xy + position.xz * iDisc.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vXZ.x, terrainY(vXZ) + 0.02, vXZ.y, 1.0);
}
