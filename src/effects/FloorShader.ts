/** GLSL helper for the shallow reflective floor band. Kept separate for tuning. */
export const FLOOR_SHADER = `
void floorAt(
  vec2 uv,
  float time,
  float floorStrength,
  float rippleStrength,
  float mirrorStrength,
  float distortion,
  vec3 floorColor,
  vec3 lampColor,
  float lanternReflectionStrength,
  float lanternReflectionSharpness,
  vec2 lamp0, vec2 lamp1, vec2 lamp2,
  vec2 lamp3, vec2 lamp4, vec2 lamp5,
  inout vec3 color
) {
  const float horizon = 0.29;
  float floorMask = 1.0 - smoothstep(horizon - 0.055, horizon + 0.14, uv.y);
  float floorNoise = noise(vec2(uv.x * 9.0, uv.y * 31.0 + time * 0.055));
  float wave = sin(uv.y * 104.0 + time * 0.62 + sin(uv.x * 20.0 + floorNoise * 3.0));
  float ripple = wave * 0.5 + 0.5;
  float floorCenter = exp(-abs(uv.x - 0.5) * 8.5);
  float breathing = 0.88 + 0.12 * sin(time * 0.2);
  float reflection = floorMask * floorCenter * ripple * (0.28 + floorNoise * 0.72) * rippleStrength * floorStrength * breathing;
  float reflectY = horizon + (horizon - uv.y) * 0.76;
  float reflectX = uv.x + wave * distortion * (0.3 + floorMask);
  vec3 roomReflection = texture2D(uBackground, clamp(vec2(reflectX, reflectY), vec2(0.0), vec2(1.0))).rgb;
  float mirror = floorMask * mirrorStrength * floorStrength * (0.22 + ripple * 0.78) * (0.48 + floorNoise * 0.52);
  float lampReflection = floorMask * (
    exp(-abs(uv.x - lamp0.x) * lanternReflectionSharpness) + exp(-abs(uv.x - lamp1.x) * lanternReflectionSharpness) +
    exp(-abs(uv.x - lamp2.x) * lanternReflectionSharpness) + exp(-abs(uv.x - lamp3.x) * lanternReflectionSharpness) +
    exp(-abs(uv.x - lamp4.x) * lanternReflectionSharpness) + exp(-abs(uv.x - lamp5.x) * lanternReflectionSharpness)
  ) * (0.2 + ripple * 0.8) * floorStrength * lanternReflectionStrength;
  color += roomReflection * mirror * 0.2 + floorColor * reflection + lampColor * lampReflection;
}`
