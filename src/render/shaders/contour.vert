flat out float vEntity;
void main() {
  vEntity = iState.w * 255.0;
  gl_Position = projectionMatrix * viewMatrix * actorWorld();
}
