/** Low, luminous atmospheric scattering composited into the background pass. */
export const FOG_SHADER = `
float fogFbm(vec2 p) {
  float total = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 4; octave++) {
    total += noise(p) * amplitude;
    p = p * 2.03 + vec2(7.1, 3.7);
    amplitude *= 0.5;
  }
  return total;
}

void fogAt(vec2 uv, float time, float strength, vec3 fogColor, vec3 warmColor,
  float lowY, float fogHeight, float floorDensityBoost, vec3 scales, vec3 speeds, vec3 layerStrength,
  vec2 parallaxOffset, vec2 lamp0, vec2 lamp1, vec2 lamp2, vec2 lamp3, vec2 lamp4, vec2 lamp5,
  inout vec3 color) {
  float layers = 0.0;
  for (int layer = 0; layer < 3; layer++) {
    float scale = scales[layer];
    float speed = speeds[layer];
    float phase = time * speed;
    vec2 p = vec2((uv.x + parallaxOffset.x * 0.28) * scale * 3.6 - phase,
      (uv.y + parallaxOffset.y * 0.16) * scale * 7.0 + phase * 0.38);
    float cloud = fogFbm(p);
    float billow = smoothstep(0.26, 0.78, cloud + sin(uv.x * scale * 8.0 + phase) * 0.11);
    float floorFalloff = 1.0 - smoothstep(lowY, fogHeight, uv.y);
    float sideWisp = exp(-abs(uv.x - 0.5) * 2.2) * smoothstep(fogHeight * 0.48, fogHeight, uv.y) * 0.18;
    layers += (floorFalloff * (0.3 + billow * 0.88) * (1.0 + floorDensityBoost * floorFalloff) + sideWisp * billow) * layerStrength[layer];
  }
  float density = clamp(layers * strength, 0.0, 0.7);
  float lampLight =
    exp(-abs(uv.x - lamp0.x) * 18.0 - abs(uv.y - lamp0.y) * 2.6) + exp(-abs(uv.x - lamp1.x) * 18.0 - abs(uv.y - lamp1.y) * 2.6) +
    exp(-abs(uv.x - lamp2.x) * 18.0 - abs(uv.y - lamp2.y) * 2.6) + exp(-abs(uv.x - lamp3.x) * 18.0 - abs(uv.y - lamp3.y) * 2.6) +
    exp(-abs(uv.x - lamp4.x) * 18.0 - abs(uv.y - lamp4.y) * 2.6) + exp(-abs(uv.x - lamp5.x) * 18.0 - abs(uv.y - lamp5.y) * 2.6);
  float warm = clamp(lampLight * 0.14, 0.0, 0.2);
  float beamCatch = clamp(length(color) * 0.55, 0.0, 0.22);
  vec3 scattering = mix(fogColor * (0.74 + beamCatch), warmColor, warm);
  float edge = smoothstep(0.05, 0.4, abs(uv.x - 0.5));
  scattering = mix(scattering, fogColor * 0.64, edge * 0.54);
  color += scattering * density;
}`
