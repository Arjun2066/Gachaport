import { Geometry, Mesh, Program, Renderer, Texture } from 'ogl'
import { EFFECT_CONFIG } from './effectConfig'
import { FLOOR_SHADER } from './FloorShader'
import { FOG_SHADER } from './FogShader'

const vertexShader = `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}`

const fragmentShader = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform sampler2D uBackground;
uniform vec2 uCoverScale;
uniform vec2 uCoverOffset;
uniform vec2 uFarOffset;
uniform vec2 uMidOffset;
uniform vec2 uFloorOffset;
uniform float uBackgroundZoom;
uniform float uSaturation;
uniform float uContrast;
uniform float uBrightness;
uniform float uShadowStrength;
uniform float uHighlightStrength;
uniform vec2 uWindow0;
uniform vec2 uWindow1;
uniform vec2 uWindow2;
uniform vec2 uWindow3;
uniform vec2 uWindow4;
uniform float uWindowRayStrength;
uniform float uWindowBleedStrength;
uniform float uWindowBeamWidth;
uniform float uWindowBeamReach;
uniform float uWindowDustStrength;
uniform float uFaceClearanceEnabled;
uniform float uFaceClearanceY;
uniform vec2 uFaceClearanceSize;
uniform float uFaceClearanceFeather;
uniform vec3 uWindowColor;
uniform vec4 uWindowArea0;
uniform vec4 uWindowArea1;
uniform vec4 uWindowArea2;
uniform vec4 uWindowArea3;
uniform vec4 uWindowArea4;
uniform float uWindowStarStrength;
uniform float uWindowStarDensity;
uniform float uWindowStarSpeed;
uniform vec3 uWindowStarColor;
uniform vec3 uAuroraColor;
uniform float uAuroraStrength;
uniform float uAuroraSpeed;
uniform vec2 uAuroraScale;
uniform vec3 uGlassColor;
uniform float uGlassStrength;
uniform float uGlassSpeed;
uniform float uGlassDensity;
uniform float uFogLowY;
uniform float uFogHeight;
uniform float uFogFloorDensityBoost;
uniform vec3 uFogScales;
uniform vec3 uFogSpeeds;
uniform vec3 uFogLayers;
uniform float uMirrorStrength;
uniform float uFloorDistortion;
uniform float uLanternReflectionStrength;
uniform float uLanternReflectionSharpness;
uniform vec2 uCharacterCenter;
uniform vec2 uGroundShadowSize;
uniform float uGroundShadowStrength;
uniform float uGroundShadowEdgeSoftness;
uniform vec2 uCharacterGlowCenter;
uniform vec2 uCharacterGlowSize;
uniform float uRimStrength;
uniform vec3 uRimColor;
uniform vec2 uLantern0;
uniform vec2 uLantern1;
uniform vec2 uLantern2;
uniform vec2 uLantern3;
uniform vec2 uLantern4;
uniform vec2 uLantern5;
uniform float uLightIntensity;
uniform float uRayStrength;
uniform float uFogStrength;
uniform float uFloorStrength;
uniform float uRippleStrength;
uniform float uVignette;
uniform float uSkyStrength;
uniform vec3 uLanternColor;
uniform vec3 uFloorColor;
uniform vec3 uSkyColor;
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform vec3 uFogColor;
uniform vec3 uFogWarmColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
${FOG_SHADER}

float archMaskAt(vec2 uv, vec4 area) {
  vec2 p = (uv - area.xy) / area.zw;
  float body = step(abs(p.x), 0.84) * step(-1.0, p.y) * (1.0 - smoothstep(0.36, 0.5, p.y));
  float crown = 1.0 - smoothstep(0.88, 1.02, length(vec2(p.x, p.y - 0.34)));
  return max(body, crown);
}

void windowSkyAt(vec2 uv, vec4 area, float seed, inout vec3 color) {
  float mask = archMaskAt(uv, area);
  if (mask > 0.001) {
    vec2 p = (uv - area.xy) / area.zw;
    if (uWindowStarStrength > 0.0) {
      vec2 grid = p * vec2(10.0, 18.0) + seed;
      vec2 cell = floor(grid);
      vec2 localStar = fract(grid) - 0.5;
      float starPoint = 1.0 - smoothstep(0.025, 0.11, length(localStar));
      float exists = step(uWindowStarDensity, hash(cell + seed * 9.7));
      float twinkle = 0.26 + 0.74 * (0.5 + 0.5 * sin(uTime * uWindowStarSpeed * (0.7 + hash(cell + 4.0)) + hash(cell + 8.0) * 6.283));
      color += uWindowStarColor * starPoint * exists * twinkle * mask * uWindowStarStrength;
    }
    if (uAuroraStrength > 0.0) {
      float cloud = noise(vec2(p.x * uAuroraScale.x + uTime * uAuroraSpeed + seed, p.y * uAuroraScale.y - uTime * uAuroraSpeed * 0.58));
      float ribbon = smoothstep(0.45, 0.81, cloud) * (0.62 + 0.38 * sin(p.x * 8.0 + uTime * uAuroraSpeed * 7.0 + seed));
      color += uAuroraColor * ribbon * mask * uAuroraStrength;
    }
    if (uGlassStrength > 0.0) {
      float glassWave = 0.5 + 0.5 * sin(p.x * 8.0 + p.y * 3.0 - uTime * uGlassSpeed * 9.0 + seed);
      float glassGrain = noise(vec2(p.x * 17.0 + seed, p.y * 23.0 - uTime * uGlassSpeed));
      float glint = smoothstep(1.0 - uGlassDensity, 1.0, glassWave * 0.74 + glassGrain * 0.26);
      color += uGlassColor * glint * mask * uGlassStrength;
    }
  }
}

void lightAt(vec2 p, float seed, inout vec3 color) {
  vec2 delta = vUv - p;
  float distanceToLight = length(delta);
  float flicker = 0.92 + 0.08 * sin(uTime * (1.1 + seed * 0.13) + seed * 13.0);
  float glow = exp(-distanceToLight * distanceToLight * 170.0) * 0.14;
  float wallBleed = exp(-distanceToLight * distanceToLight * 48.0) * 0.022;
  float angle = atan(delta.y, delta.x);
  float rays = pow(max(0.0, cos(angle * (6.0 + mod(seed, 3.0)) + seed)), 18.0);
  rays *= exp(-distanceToLight * 2.6) * (1.0 - smoothstep(0.04, 0.85, distanceToLight));
  rays *= smoothstep(0.02, 0.44, p.y - vUv.y);
  float energy = (glow + wallBleed + rays * uRayStrength * 0.13) * flicker * uLightIntensity;
  color += uLanternColor * energy;
}

void windowLightAt(vec2 p, float seed, inout vec3 color) {
  vec2 delta = vUv - p;
  float endY = max(p.y * (1.0 - uWindowBeamReach), 0.075);
  float travel = clamp((p.y - vUv.y) / max(p.y - endY, 0.12), 0.0, 1.0);
  float centerX = p.x + sin(uTime * 0.13 + seed) * 0.008 * travel;
  float spread = 0.009 + travel * uWindowBeamWidth;
  float lateral = abs(vUv.x - centerX);
  float beam = (1.0 - smoothstep(spread * 0.18, spread, lateral));
  beam *= smoothstep(0.01, 0.12, travel) * (1.0 - smoothstep(0.9, 1.0, travel));
  float faceGuard = 1.0;
  if (uFaceClearanceEnabled > 0.5) {
    vec2 faceDelta = (vUv - vec2(uCharacterCenter.x, uFaceClearanceY)) / uFaceClearanceSize;
    float faceDistance = length(faceDelta);
    faceGuard = smoothstep(1.0, 1.0 + uFaceClearanceFeather, faceDistance);
  }
  float rayTexture = 0.72 + noise(vec2(vUv.x * 11.0 + seed, vUv.y * 14.0 - uTime * 0.024)) * 0.28;
  vec2 dustGrid = vec2(vUv.x * 96.0 + seed * 17.0, vUv.y * 52.0 - uTime * 0.09);
  vec2 dustCell = floor(dustGrid);
  vec2 dustPoint = fract(dustGrid) - 0.5;
  float dustDot = (1.0 - smoothstep(0.035, 0.13, length(dustPoint))) * step(0.82, hash(dustCell));
  float shaft = beam * rayTexture * uWindowRayStrength * faceGuard;
  float dust = dustDot * beam * uWindowDustStrength * faceGuard;
  float glow = exp(-dot(delta * vec2(1.1, 1.45), delta * vec2(1.1, 1.45)) * 58.0) * uWindowBleedStrength;
  color += uWindowColor * (shaft + dust + glow * 0.16);
}
${FLOOR_SHADER}
void main() {
  vec2 uv = vUv;
  float farWeight = smoothstep(0.48, 0.78, uv.y);
  float floorWeight = 1.0 - smoothstep(0.20, 0.32, uv.y);
  float midWeight = max(0.0, 1.0 - farWeight - floorWeight);
  float weightTotal = max(farWeight + midWeight + floorWeight, 0.001);
  vec2 sceneOffset = (uFarOffset * farWeight + uMidOffset * midWeight + uFloorOffset * floorWeight) / weightTotal;
  vec2 backgroundUv = (uv - 0.5) * uCoverScale / uBackgroundZoom + 0.5 + uCoverOffset - sceneOffset;
  vec3 background = texture2D(uBackground, clamp(backgroundUv, vec2(0.0), vec2(1.0))).rgb;
  float luminance = dot(background, vec3(0.2126, 0.7152, 0.0722));
  background = mix(vec3(luminance), background, uSaturation);
  background = (background - 0.5) * uContrast + 0.5;
  background *= uBrightness;
  float shadowMask = 1.0 - smoothstep(0.08, 0.7, luminance);
  background = mix(background, mix(background, uShadowTint, 0.2), shadowMask * uShadowStrength);
  float highlightMask = smoothstep(0.5, 0.96, luminance);
  background = mix(background, mix(background, uHighlightTint, 0.13), highlightMask * uHighlightStrength);
  vec3 color = vec3(0.0);
  vec2 windowMotion = uFarOffset * uBackgroundZoom / uCoverScale;
  lightAt(uLantern0, 1.0, color);
  lightAt(uLantern1, 2.0, color);
  lightAt(uLantern2, 3.0, color);
  lightAt(uLantern3, 4.0, color);
  lightAt(uLantern4, 5.0, color);
  lightAt(uLantern5, 6.0, color);
  windowLightAt(uWindow0 + windowMotion, 1.0, color);
  windowLightAt(uWindow1 + windowMotion, 2.0, color);
  windowLightAt(uWindow2 + windowMotion, 3.0, color);
  windowLightAt(uWindow3 + windowMotion, 4.0, color);
  windowLightAt(uWindow4 + windowMotion, 5.0, color);

  windowSkyAt(uv, uWindowArea0 + vec4(windowMotion, 0.0, 0.0), 1.0, color);
  windowSkyAt(uv, uWindowArea1 + vec4(windowMotion, 0.0, 0.0), 2.0, color);
  windowSkyAt(uv, uWindowArea2 + vec4(windowMotion, 0.0, 0.0), 3.0, color);
  windowSkyAt(uv, uWindowArea3 + vec4(windowMotion, 0.0, 0.0), 4.0, color);
  windowSkyAt(uv, uWindowArea4 + vec4(windowMotion, 0.0, 0.0), 5.0, color);

  // Fine star glints are restricted to the upper sky and stay very low contrast.
  vec2 starGrid = (uv - windowMotion) * vec2(118.0, 68.0);
  vec2 cell = floor(starGrid);
  vec2 localStar = fract(starGrid) - 0.5;
  float starPoint = 1.0 - smoothstep(0.0, 0.055, length(localStar));
  float starExists = step(0.994, hash(cell));
  float starTwinkle = 0.55 + 0.45 * sin(uTime * (0.65 + hash(cell + 4.0)) + hash(cell + 8.0) * 6.28);
  float stars = starPoint * starExists * starTwinkle * smoothstep(0.35, 0.8, uv.y) * 0.13 * uSkyStrength;
  color += uSkyColor * stars;

  fogAt(uv, uTime, uFogStrength, uFogColor, uFogWarmColor, uFogLowY, uFogHeight, uFogFloorDensityBoost,
    uFogScales, uFogSpeeds, uFogLayers, uFloorOffset,
    uLantern0, uLantern1, uLantern2, uLantern3, uLantern4, uLantern5, color);

  // The dedicated floor module creates a rippled lantern reflection at the lower edge.
  floorAt(uv - uFloorOffset, uTime, uFloorStrength, uRippleStrength, uMirrorStrength, uFloorDistortion,
    uFloorColor, uLanternColor, uLanternReflectionStrength, uLanternReflectionSharpness,
    uLantern0, uLantern1, uLantern2, uLantern3, uLantern4, uLantern5, color);

  // Darken the graded image toward its edges to keep focus on Rice and the center.
  float edge = length((uv - 0.5) * vec2(0.92, 0.76));
  float vignette = smoothstep(0.31, 0.76, edge) * uVignette;
  background += color;
  vec2 shadowDelta = (uv - uCharacterCenter) / uGroundShadowSize;
  float groundShadow = exp(-dot(shadowDelta, shadowDelta) * uGroundShadowEdgeSoftness) * uGroundShadowStrength;
  background *= 1.0 - groundShadow * 0.68;
  vec2 haloDelta = (uv - uCharacterGlowCenter) / uCharacterGlowSize;
  float haloDistance = length(haloDelta);
  float rimHalo = exp(-pow((haloDistance - 0.82) * 3.8, 2.0)) + exp(-haloDistance * haloDistance * 2.4) * 0.24;
  background += uRimColor * rimHalo * uRimStrength;
  background = mix(background, vec3(0.008, 0.014, 0.027), vignette * 0.62);
  gl_FragColor = vec4(clamp(background, 0.0, 1.0), 1.0);
}`

type Uniform = { value: number | Float32Array | Texture }

function rgb(hex: string) {
  const value = hex.replace('#', '')
  return new Float32Array([0, 2, 4].map(index => Number.parseInt(value.slice(index, index + 2), 16) / 255))
}

export type LightingHandle = { setBackgroundOffset: (x: number, y: number) => void; setCharacterShift: (shift: number) => void; destroy: () => void }

/** Owns the graded background, lighting and floor composite on a separate OGL canvas. */
export function startLightingLayer(canvas: HTMLCanvasElement, image: HTMLImageElement, reducedMotion = false): LightingHandle | null {
  let renderer: Renderer
  try {
    renderer = new Renderer({ canvas, alpha: false, antialias: false, depth: false, dpr: Math.min(window.devicePixelRatio || 1, 2), powerPreference: 'high-performance' })
  } catch (error) {
    console.warn('OGL lighting is unavailable; keeping the static lobby lighting.', error)
    return null
  }

  const gl = renderer.gl
  gl.clearColor(0, 0, 0, 1)
  const backgroundTexture = new Texture(gl, {
    image,
    generateMipmaps: false,
    minFilter: gl.LINEAR,
    magFilter: gl.LINEAR,
    wrapS: gl.CLAMP_TO_EDGE,
    wrapT: gl.CLAMP_TO_EDGE,
    flipY: true,
  })
  const geometry = new Geometry(gl, {
    position: { size: 2, data: new Float32Array([-1, -1, 3, -1, -1, 3]) },
    uv: { size: 2, data: new Float32Array([0, 0, 2, 0, 0, 2]) },
  })
  const positions = EFFECT_CONFIG.lanterns.positions
  const windows = EFFECT_CONFIG.windowLight.positions
  const grade = EFFECT_CONFIG.colorGrade
  const gradeEnabled = grade.enabled
  const character = EFFECT_CONFIG.character
  const groundShadow = character.groundShadow
  const rimLight = character.rimLight
  const faceClearance = EFFECT_CONFIG.windowLight.faceClearance
  const windowStars = EFFECT_CONFIG.windowStars
  const aurora = EFFECT_CONFIG.aurora
  const glass = EFFECT_CONFIG.glassShimmer
  const parallax = EFFECT_CONFIG.parallax
  const starAreas = windowStars.areas
  const characterCenterX = 0.5 + character.xOffset
  const characterGroundY = 1 - character.footY
  const characterGlowY = 1 - (character.footY - character.heightRatio * 0.5)
  const uniforms: Record<string, Uniform> = {
    uTime: { value: 0 },
    uBackground: { value: backgroundTexture },
    uCoverScale: { value: new Float32Array([1, 1]) },
    uCoverOffset: { value: new Float32Array([0, 0]) },
    uFarOffset: { value: new Float32Array([0, 0]) },
    uMidOffset: { value: new Float32Array([0, 0]) },
    uFloorOffset: { value: new Float32Array([0, 0]) },
    uBackgroundZoom: { value: parallax.depthZoom.enabled ? parallax.depthZoom.scale : 1 },
    uSaturation: { value: gradeEnabled ? grade.saturation * EFFECT_CONFIG.overall.vibrancy : 1 },
    uContrast: { value: gradeEnabled ? grade.contrast : 1 },
    uBrightness: { value: gradeEnabled ? grade.brightness : 1 },
    uShadowStrength: { value: gradeEnabled ? grade.shadowStrength : 0 },
    uHighlightStrength: { value: gradeEnabled ? grade.highlightStrength : 0 },
    uLightIntensity: { value: EFFECT_CONFIG.lighting.enabled && EFFECT_CONFIG.lanterns.enabled ? EFFECT_CONFIG.lighting.intensity * EFFECT_CONFIG.overall.intensity : 0 },
    uRayStrength: { value: EFFECT_CONFIG.lighting.enabled && EFFECT_CONFIG.lanterns.enabled ? EFFECT_CONFIG.lighting.rayStrength * EFFECT_CONFIG.overall.intensity : 0 },
    uWindowRayStrength: { value: EFFECT_CONFIG.windowLight.enabled ? EFFECT_CONFIG.windowLight.rayStrength * EFFECT_CONFIG.overall.intensity : 0 },
    uWindowBleedStrength: { value: EFFECT_CONFIG.windowLight.enabled ? EFFECT_CONFIG.windowLight.bleedStrength * EFFECT_CONFIG.overall.intensity : 0 },
    uWindowBeamWidth: { value: EFFECT_CONFIG.windowLight.beamWidth },
    uWindowBeamReach: { value: EFFECT_CONFIG.windowLight.beamReach },
    uWindowDustStrength: { value: EFFECT_CONFIG.windowLight.enabled ? EFFECT_CONFIG.windowLight.dustStrength * EFFECT_CONFIG.overall.intensity : 0 },
    uFaceClearanceEnabled: { value: faceClearance.enabled ? 1 : 0 },
    uFaceClearanceY: { value: faceClearance.centerY },
    uFaceClearanceSize: { value: new Float32Array([faceClearance.width, faceClearance.height]) },
    uFaceClearanceFeather: { value: faceClearance.feather },
    uFogStrength: { value: EFFECT_CONFIG.fog.enabled ? EFFECT_CONFIG.fog.strength * EFFECT_CONFIG.overall.intensity * EFFECT_CONFIG.fog.backgroundGlow : 0 },
    uFogLowY: { value: EFFECT_CONFIG.fog.lowY },
    uFogHeight: { value: EFFECT_CONFIG.fog.height },
    uFogFloorDensityBoost: { value: EFFECT_CONFIG.fog.floorDensityBoost },
    uFogScales: { value: new Float32Array(EFFECT_CONFIG.fog.layers.map(layer => layer.scale)) },
    uFogSpeeds: { value: new Float32Array(EFFECT_CONFIG.fog.layers.map(layer => layer.speed)) },
    uFogLayers: { value: new Float32Array(EFFECT_CONFIG.fog.layers.map(layer => layer.enabled ? layer.strength : 0)) },
    uFloorStrength: { value: EFFECT_CONFIG.floor.enabled ? EFFECT_CONFIG.floor.reflectionStrength * EFFECT_CONFIG.overall.intensity : 0 },
    uRippleStrength: { value: EFFECT_CONFIG.floor.enabled ? EFFECT_CONFIG.floor.rippleStrength * EFFECT_CONFIG.overall.intensity : 0 },
    uMirrorStrength: { value: EFFECT_CONFIG.floor.enabled ? EFFECT_CONFIG.floor.mirrorStrength : 0 },
    uFloorDistortion: { value: EFFECT_CONFIG.floor.enabled ? EFFECT_CONFIG.floor.distortion : 0 },
    uLanternReflectionStrength: { value: EFFECT_CONFIG.floor.enabled ? EFFECT_CONFIG.floor.lanternReflectionStrength : 0 },
    uLanternReflectionSharpness: { value: EFFECT_CONFIG.floor.lanternReflectionSharpness },
    uVignette: { value: EFFECT_CONFIG.lighting.enabled ? EFFECT_CONFIG.lighting.vignette * EFFECT_CONFIG.overall.intensity : 0 },
    uSkyStrength: { value: EFFECT_CONFIG.sky.enabled && EFFECT_CONFIG.sky.stars ? EFFECT_CONFIG.overall.intensity : 0 },
    uLanternColor: { value: rgb(EFFECT_CONFIG.lanterns.color) },
    uWindowColor: { value: rgb(EFFECT_CONFIG.windowLight.color) },
    uWindowStarStrength: { value: windowStars.enabled ? windowStars.strength * EFFECT_CONFIG.overall.intensity : 0 },
    uWindowStarDensity: { value: windowStars.density },
    uWindowStarSpeed: { value: windowStars.twinkleSpeed },
    uWindowStarColor: { value: rgb(windowStars.color) },
    uAuroraColor: { value: rgb(aurora.color) },
    uAuroraStrength: { value: aurora.enabled ? aurora.strength * EFFECT_CONFIG.overall.intensity : 0 },
    uAuroraSpeed: { value: aurora.driftSpeed },
    uAuroraScale: { value: new Float32Array([aurora.cloudScale.x, aurora.cloudScale.y]) },
    uGlassColor: { value: rgb(glass.color) },
    uGlassStrength: { value: glass.enabled ? glass.strength * EFFECT_CONFIG.overall.intensity : 0 },
    uGlassSpeed: { value: glass.speed },
    uGlassDensity: { value: glass.density },
    uFloorColor: { value: rgb(EFFECT_CONFIG.floor.color) },
    uFogColor: { value: rgb(EFFECT_CONFIG.fog.color) },
    uFogWarmColor: { value: rgb(EFFECT_CONFIG.fog.warmColor) },
    uSkyColor: { value: rgb(EFFECT_CONFIG.sky.starColor) },
    uShadowTint: { value: rgb(grade.shadowTint) },
    uHighlightTint: { value: rgb(grade.highlightTint) },
    uCharacterCenter: { value: new Float32Array([characterCenterX, characterGroundY]) },
    uGroundShadowSize: { value: new Float32Array([groundShadow.width, groundShadow.height]) },
    uGroundShadowStrength: { value: groundShadow.enabled ? groundShadow.strength * EFFECT_CONFIG.overall.intensity : 0 },
    uGroundShadowEdgeSoftness: { value: groundShadow.edgeSoftness },
    uCharacterGlowCenter: { value: new Float32Array([characterCenterX, characterGlowY]) },
    uCharacterGlowSize: { value: new Float32Array([rimLight.width, rimLight.height]) },
    uRimStrength: { value: rimLight.enabled ? rimLight.strength * EFFECT_CONFIG.overall.intensity : 0 },
    uRimColor: { value: rgb(rimLight.color) },
  }
  positions.forEach((point, index) => {
    uniforms[`uLantern${index}`] = { value: new Float32Array([point.x / 100, 1 - point.y / 100]) }
  })
  windows.forEach((point, index) => {
    uniforms[`uWindow${index}`] = { value: new Float32Array([point.x / 100, 1 - point.y / 100]) }
  })
  starAreas.forEach((area, index) => {
    uniforms[`uWindowArea${index}`] = { value: new Float32Array([area.x / 100, 1 - area.y / 100, area.width / 200, area.height / 200]) }
  })
  const program = new Program(gl, { vertex: vertexShader, fragment: fragmentShader, uniforms, transparent: true, depthTest: false, depthWrite: false })
  const mesh = new Mesh(gl, { geometry, program, mode: gl.TRIANGLES })
  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight)
    const imageAspect = image.naturalWidth / image.naturalHeight
    const viewportAspect = window.innerWidth / window.innerHeight
    const coverScale = uniforms.uCoverScale.value as Float32Array
    coverScale[0] = Math.min(1, viewportAspect / imageAspect)
    coverScale[1] = Math.min(1, imageAspect / viewportAspect)
    const objectPosition = EFFECT_CONFIG.parallax.objectPosition
    const zoom = parallax.depthZoom.enabled ? parallax.depthZoom.scale : 1
    const coverOffset = uniforms.uCoverOffset.value as Float32Array
    coverOffset[0] = (objectPosition.x - 0.5) * (1 - coverScale[0])
    coverOffset[1] = ((1 - objectPosition.y) - 0.5) * (1 - coverScale[1])
    windows.forEach((point, index) => {
      const sourceX = point.x / 100
      const sourceY = 1 - point.y / 100
      const viewportX = (sourceX - 0.5 - coverOffset[0]) * zoom / coverScale[0] + 0.5
      const viewportY = (sourceY - 0.5 - coverOffset[1]) * zoom / coverScale[1] + 0.5
      const position = uniforms[`uWindow${index}`].value as Float32Array
      position[0] = viewportX
      position[1] = viewportY
    })
    starAreas.forEach((area, index) => {
      const sourceX = area.x / 100
      const sourceY = 1 - area.y / 100
      const position = uniforms[`uWindowArea${index}`].value as Float32Array
      position[0] = (sourceX - 0.5 - coverOffset[0]) * zoom / coverScale[0] + 0.5
      position[1] = (sourceY - 0.5 - coverOffset[1]) * zoom / coverScale[1] + 0.5
      position[2] = area.width * 0.005 * zoom / coverScale[0]
      position[3] = area.height * 0.005 * zoom / coverScale[1]
    })
    if (reducedMotion && !paused) renderer.render({ scene: mesh, clear: true })
  }
  let frame = 0
  let startedAt = 0
  let elapsedBeforePause = 0
  let paused = document.hidden
  let targetCharacterX = characterCenterX
  let currentCharacterX = characterCenterX
  const draw = (now: number) => {
    if (paused || document.hidden) return
    if (!startedAt) startedAt = now
    uniforms.uTime.value = reducedMotion ? 0 : elapsedBeforePause + (now - startedAt) * 0.001
    currentCharacterX += (targetCharacterX - currentCharacterX) * (reducedMotion ? 1 : 0.065)
    ;(uniforms.uCharacterCenter.value as Float32Array)[0] = currentCharacterX
    ;(uniforms.uCharacterGlowCenter.value as Float32Array)[0] = currentCharacterX
    renderer.render({ scene: mesh, clear: true })
    if (!reducedMotion) frame = window.requestAnimationFrame(draw)
  }
  const onVisibility = () => {
    if (document.hidden) {
      elapsedBeforePause = Number(uniforms.uTime.value)
      paused = true
      window.cancelAnimationFrame(frame)
      return
    }
    paused = false
    startedAt = performance.now()
    frame = window.requestAnimationFrame(draw)
  }
  window.addEventListener('resize', resize, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  resize()
  if (!paused) draw(performance.now())

  return {
    setCharacterShift(shift) {
      targetCharacterX = 0.5 + character.xOffset + shift
      if (reducedMotion) {
        currentCharacterX = targetCharacterX
        ;(uniforms.uCharacterCenter.value as Float32Array)[0] = currentCharacterX
        ;(uniforms.uCharacterGlowCenter.value as Float32Array)[0] = currentCharacterX
        if (!paused) renderer.render({ scene: mesh, clear: true })
      }
    },
    setBackgroundOffset(x, y) {
      const zoom = parallax.depthZoom.enabled ? parallax.depthZoom.scale : 1
      const coverScale = uniforms.uCoverScale.value as Float32Array
      const setOffset = (name: string, config: { enabled: boolean; depth: number }) => {
        const offset = uniforms[name].value as Float32Array
        const depth = parallax.enabled && config.enabled ? config.depth : 0
        offset[0] = (x * depth / Math.max(window.innerWidth, 1)) * coverScale[0] / zoom
        offset[1] = (-y * depth / Math.max(window.innerHeight, 1)) * coverScale[1] / zoom
      }
      setOffset('uFarOffset', parallax.layers.farWindows)
      setOffset('uMidOffset', parallax.layers.shelves)
      setOffset('uFloorOffset', parallax.layers.floor)
    },
    destroy() {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
      geometry.remove()
      program.remove()
      gl.deleteTexture(backgroundTexture.texture)
      const loseContext = gl.getExtension('WEBGL_lose_context')
      loseContext?.loseContext()
    },
  }
}
