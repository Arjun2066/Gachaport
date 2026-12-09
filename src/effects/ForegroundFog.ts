import { Geometry, Mesh, Program, Renderer } from 'ogl'
import { EFFECT_CONFIG } from './effectConfig'

const vertex = `attribute vec2 position; attribute vec2 uv; varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position,0.,1.);}`
const fragment = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uPointer;
uniform vec2 uCharacter;
uniform vec2 uCharacterSize;
uniform vec2 uParallax;
uniform vec4 uCrate0;
uniform vec4 uCrate1;
uniform vec4 uCrate2;
uniform vec4 uCrate3;
uniform float uDither;
uniform float uStrength;
uniform float uMaxAlpha;
uniform float uCursorStrength;
uniform float uCharacterSwirl;
uniform float uFaceProtection;
uniform float uUiThin;
uniform float uDebugFog;
uniform float uFogLowY;
uniform float uFogHeight;
uniform float uFloorDensityBoost;
uniform vec3 uFogScales;
uniform vec3 uFogSpeeds;
uniform vec3 uFogLayers;
uniform vec3 uColor;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=noise(p)*a;p=p*2.03+vec2(7.1,3.7);a*=.5;}return s;}
float cloudLayer(vec2 uv,float scale,float speed,float time){float t=time*speed;vec2 p=vec2((uv.x+uParallax.x*.02)*scale*3.6-t,(uv.y+uParallax.y*.018)*scale*7.+t*.38);float n=fbm(p);return smoothstep(.26,.78,n+sin(uv.x*scale*8.+t)*.11);}
float crateLowerFog(vec4 c,vec2 uv){float h=max(c.w,.001);float x=1.-smoothstep(c.z*.82,c.z,abs(uv.x-c.x));float y=(uv.y-c.y)/h;return x*smoothstep(-.1,.08,y)*(1.-smoothstep(.36,.68,y));}
void main(){
  vec2 uv=vUv;
  if(uDebugFog>.5){
    float band=1.-smoothstep(.26,.36,uv.y);
    vec3 probe=mix(vec3(1.,.02,.72),vec3(.42,.04,1.),smoothstep(0.,.36,uv.y));
    gl_FragColor=vec4(probe*band*.82,band*.82);
    return;
  }
  vec2 toCharacter=uv-uCharacter;
  vec2 feet=vec2(uCharacter.x,uCharacter.y-uCharacterSize.y*1.55);
  float swirl=exp(-dot(uv-feet,uv-feet)/max(uCharacterSize.x*uCharacterSize.x*.44,.001));
  float cursor=exp(-dot(uv-uPointer,uv-uPointer)*26.);
  float cloud0=cloudLayer(uv,uFogScales.x,uFogSpeeds.x,uTime);
  float cloud1=cloudLayer(uv,uFogScales.y,uFogSpeeds.y,uTime);
  float cloud2=cloudLayer(uv,uFogScales.z,uFogSpeeds.z,uTime);
  float clumps=(cloud0*uFogLayers.x+cloud1*uFogLayers.y+cloud2*uFogLayers.z)/max(uFogLayers.x+uFogLayers.y+uFogLayers.z,.001);
  float floorDensity=1.-smoothstep(uFogLowY,uFogHeight,uv.y);
  float sideWisp=(exp(-abs(uv.x-.5)*2.4)*smoothstep(uFogHeight*.56,uFogHeight,uv.y))*clumps*.16;
  float boostedFloorDensity=floorDensity*(1.+uFloorDensityBoost*floorDensity);
  float alpha=clamp((boostedFloorDensity*(.16+clumps*.78)+sideWisp)*uStrength,0.,uMaxAlpha);
  float lowerCrates=max(max(crateLowerFog(uCrate0,uv),crateLowerFog(uCrate1,uv)),max(crateLowerFog(uCrate2,uv),crateLowerFog(uCrate3,uv)));
  alpha=max(alpha,lowerCrates*uMaxAlpha*.66);
  alpha*=1.-cursor*uCursorStrength;
  alpha*=1.-swirl*uCharacterSwirl*(.36+.64*sin(uTime*.72));
  float radius=length((uv-uCharacter)/max(uCharacterSize,vec2(.001)));
  float protectedUpper=1.-smoothstep(.74,1.22,radius);
  float upperZone=smoothstep(.26,.39,uv.y);
  alpha*=1.-protectedUpper*upperZone*uFaceProtection;
  if(uUiThin>.5){
    float labelSide=max(exp(-pow((uv.x-.105)/.105,2.)),exp(-pow((uv.x-.895)/.105,2.)));
    float labelBand=smoothstep(.13,.21,uv.y)*(1.-smoothstep(.3,.39,uv.y));
    float lowerCorners=max(exp(-pow((uv.x-.07)/.17,2.)),exp(-pow((uv.x-.93)/.17,2.)));
    float footer=smoothstep(.09,.16,uv.y)*(1.-smoothstep(.22,.29,uv.y));
    float nameBand=1.-smoothstep(.075,.15,uv.y);
    alpha*=1.-clamp(labelSide*labelBand*.76+lowerCorners*max(footer,nameBand)*.8,0.,.9);
  }
  alpha=clamp(alpha,0.,uMaxAlpha);
  vec3 fog=mix(uColor*.72,uColor*1.12,smoothstep(.22,.79,clumps));
  float dither=(hash(gl_FragCoord.xy)-.5)*uDither;
  fog+=dither;
  gl_FragColor=vec4(fog*alpha,alpha);
}`

type Uniform = { value: number | Float32Array }
export type ForegroundFogHandle = {
  setParallax: (x: number, y: number) => void
  setCharacterBounds: (x: number, y: number, width: number, height: number) => void
  destroy: () => void
}

function validateShaderProgram(gl: WebGLRenderingContext, vertexSource: string, fragmentSource: string) {
  const shaders: WebGLShader[] = []
  let probe: WebGLProgram | null = null
  try {
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]] as const) {
      const shader = gl.createShader(kind)
      if (!shader) throw new Error('WebGL could not allocate a fog shader.')
      shaders.push(shader)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'A fog shader failed to compile.')
    }
    probe = gl.createProgram()
    if (!probe) throw new Error('WebGL could not allocate the fog program.')
    shaders.forEach(shader => gl.attachShader(probe!, shader))
    gl.linkProgram(probe)
    if (!gl.getProgramParameter(probe, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(probe) || 'The fog program failed to link.')
  } finally {
    if (probe) gl.deleteProgram(probe)
    shaders.forEach(shader => gl.deleteShader(shader))
  }
}

export function startForegroundFog(canvas: HTMLCanvasElement, reducedMotion: boolean): ForegroundFogHandle | null {
  const config = EFFECT_CONFIG.fog
  const foreground = config.foreground
  if (!foreground.enabled || !config.enabled) return null
  let renderer: Renderer
  try {
    renderer = new Renderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false, depth: false, dpr: Math.min(window.devicePixelRatio || 1, 2) * foreground.resolutionScale, powerPreference: 'low-power' })
  } catch (error) {
    canvas.remove()
    console.warn('[foreground fog] Pass disabled; background fog remains active.', error)
    return null
  }
  const gl = renderer.gl
  let geometry: Geometry | null = null
  let program: Program | null = null
  let mesh: Mesh | null = null
  const crateItems = EFFECT_CONFIG.loot.items.filter(item => item.enabled && item.type === 'crate').slice(0, 4)
  const crateUniform = (index: number) => {
    const crate = crateItems[index]
    if (!crate) return new Float32Array([0.5, 0, 0, 0])
    const depthScale = EFFECT_CONFIG.loot.farDepthScale + (EFFECT_CONFIG.loot.nearDepthScale - EFFECT_CONFIG.loot.farDepthScale) * crate.depth
    const size = window.innerWidth <= 760 ? crate.mobileSize : crate.size * depthScale
    return new Float32Array([crate.left / 100, crate.floor / 100, size / Math.max(window.innerWidth, 1) * 0.55, size / Math.max(window.innerHeight, 1)])
  }
  const uniforms: Record<string, Uniform> = {
    uTime: { value: 0 },
    uPointer: { value: new Float32Array([0.5, 0.5]) },
    uCharacter: { value: new Float32Array([0.4, 0.54]) },
    uCharacterSize: { value: new Float32Array([0.17, 0.27]) },
    uParallax: { value: new Float32Array([0, 0]) },
    uCrate0: { value: crateUniform(0) },
    uCrate1: { value: crateUniform(1) },
    uCrate2: { value: crateUniform(2) },
    uCrate3: { value: crateUniform(3) },
    uDither: { value: foreground.ditherStrength },
    uStrength: { value: foreground.strength * (reducedMotion ? foreground.reducedMotionStrength : 1) },
    uMaxAlpha: { value: foreground.maxAlpha },
    uCursorStrength: { value: reducedMotion ? 0 : foreground.cursorStrength },
    uCharacterSwirl: { value: reducedMotion ? 0 : foreground.characterSwirl },
    uFaceProtection: { value: foreground.faceProtection },
    uUiThin: { value: foreground.uiThinZones ? 1 : 0 },
    uDebugFog: { value: foreground.debugFog ? 1 : 0 },
    uFogLowY: { value: config.lowY },
    uFogHeight: { value: config.height },
    uFloorDensityBoost: { value: config.floorDensityBoost },
    uFogScales: { value: new Float32Array(config.layers.map(layer => layer.scale)) },
    uFogSpeeds: { value: new Float32Array(config.layers.map(layer => layer.speed)) },
    uFogLayers: { value: new Float32Array(config.layers.map(layer => layer.enabled ? layer.strength : 0)) },
    uColor: { value: new Float32Array([0, 2, 4].map(index => Number.parseInt(config.color.slice(index + 1, index + 3), 16) / 255)) },
  }
  try {
    validateShaderProgram(gl, vertex, fragment)
    gl.clearColor(0, 0, 0, 0)
    geometry = new Geometry(gl, {
      position: { size: 2, data: new Float32Array([-1, -1, 3, -1, -1, 3]) },
      uv: { size: 2, data: new Float32Array([0, 0, 2, 0, 0, 2]) },
    })
    program = new Program(gl, { vertex, fragment, uniforms, transparent: true, depthTest: false, depthWrite: false })
    if (!program.uniformLocations || !gl.getProgramParameter(program.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program.program) || 'Fog shader resources were not initialized.')
    mesh = new Mesh(gl, { geometry, program, mode: gl.TRIANGLES })
    if (!mesh.geometry || !mesh.program || !mesh.beforeRenderCallbacks) throw new Error('Fog mesh resources are incomplete.')
  } catch (error) {
    try { mesh?.program?.remove() } catch {}
    try { program?.remove() } catch {}
    try { geometry?.remove() } catch {}
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    canvas.remove()
    console.warn('[foreground fog] Pass disabled; background fog remains active.', error)
    return null
  }
  const activeGeometry = geometry!
  const activeProgram = program!
  const activeMesh = mesh!
  let frame = 0
  let start = performance.now()
  let elapsed = 0
  let paused = document.hidden
  let stopped = false
  let listenersAttached = false
  let parallaxX = 0
  let parallaxY = 0
  let diagnosticsLogged = false
  const characterElement = document.querySelector<HTMLElement>('.live2d-layer')
  const cleanup = () => {
    cancelAnimationFrame(frame)
    if (listenersAttached) {
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', pointer)
      window.removeEventListener('rice-layout', riceLayout)
      document.removeEventListener('visibilitychange', visibility)
      listenersAttached = false
    }
    try { activeGeometry.remove() } catch {}
    try { activeProgram.remove() } catch {}
    try { gl.getExtension('WEBGL_lose_context')?.loseContext() } catch {}
    canvas.remove()
  }
  const stopWithWarning = (error: unknown) => {
    if (stopped) return
    stopped = true
    cleanup()
    console.warn('[foreground fog] Pass stopped safely; background fog and lobby effects remain active.', error)
  }
  let handle: ForegroundFogHandle
  const render = () => {
    if (stopped) return
    if (!activeMesh.geometry || !activeMesh.program || !activeProgram.uniformLocations || typeof activeProgram.uniformLocations.forEach !== 'function' || !gl.getProgramParameter(activeProgram.program, gl.LINK_STATUS)) {
      stopWithWarning(new Error('Foreground fog resources became unavailable.'))
      return
    }
    try {
      renderer.render({ scene: activeMesh, clear: true })
      if (foreground.debugFog && !diagnosticsLogged) {
        diagnosticsLogged = true
        const layerWeight = (uniforms.uFogLayers.value as Float32Array).reduce((sum, value) => sum + value, 0)
        const backgroundFogStrength = config.strength * EFFECT_CONFIG.overall.intensity * config.backgroundGlow
        const representativeFloorDensity = Math.min(0.7, layerWeight * 0.74 * backgroundFogStrength)
        const representativeForegroundFloorAlpha = Math.min(Number(uniforms.uMaxAlpha.value), (0.16 + 0.5 * 0.78) * Number(uniforms.uStrength.value))
        const diagnostics = {
          uStrength: uniforms.uStrength.value,
          uMaxAlpha: uniforms.uMaxAlpha.value,
          representativeFloorDensity,
          representativeForegroundFloorAlpha,
          backgroundFogStrength,
          uFogLowY: uniforms.uFogLowY.value,
          uFogHeight: uniforms.uFogHeight.value,
          cratePositionsUV: crateItems.map(item => ({ id: item.id, uv: [item.left / 100, item.floor / 100] })),
          characterUV: Array.from(uniforms.uCharacter.value as Float32Array),
          characterSizeUV: Array.from(uniforms.uCharacterSize.value as Float32Array),
          premultipliedAlpha: gl.getContextAttributes()?.premultipliedAlpha,
          blendEnabled: gl.isEnabled(gl.BLEND),
          blendFunc: [gl.getParameter(gl.BLEND_SRC_RGB), gl.getParameter(gl.BLEND_DST_RGB)],
          clearColor: Array.from(gl.getParameter(gl.COLOR_CLEAR_VALUE)),
          foregroundPassEnabled: config.enabled && foreground.enabled,
          reducedMotion,
        }
        console.info(`[foreground fog] one-time diagnostics ${JSON.stringify(diagnostics)}`)
      }
    } catch (error) { stopWithWarning(error) }
  }
  const resize = () => {
    if (stopped) return
    // Render at half the device-pixel resolution, then let CSS smoothly upscale it.
    try {
      renderer.setSize(window.innerWidth, window.innerHeight)
      canvas.style.width = '100vw'
      canvas.style.height = '100vh'
      for (let index = 0; index < 4; index++) {
        const crateUniformValue = uniforms[`uCrate${index}`]?.value
        if (crateUniformValue instanceof Float32Array) crateUniformValue.set(crateUniform(index))
      }
      if (reducedMotion) render()
    } catch (error) { stopWithWarning(error) }
  }
  const draw = (now: number) => {
    if (stopped || paused || document.hidden) return
    try {
      uniforms.uTime.value = reducedMotion ? 0 : elapsed + (now - start) * 0.001
      const parallax = uniforms.uParallax.value as Float32Array
      parallax[0] = parallaxX
      parallax[1] = parallaxY
      if (characterElement?.dataset.riceX) {
        const center = uniforms.uCharacter.value as Float32Array
        center[0] = Number(characterElement.dataset.riceX) / Math.max(window.innerWidth, 1)
      }
      render()
      if (!stopped && !reducedMotion) frame = requestAnimationFrame(draw)
    } catch (error) {
      stopWithWarning(error)
    }
  }
  const visibility = () => {
    if (stopped) return
    if (document.hidden) {
      elapsed = Number(uniforms.uTime.value)
      paused = true
      cancelAnimationFrame(frame)
    } else {
      paused = false
      start = performance.now()
      if (!reducedMotion) frame = requestAnimationFrame(draw)
    }
  }
  const pointer = (event: PointerEvent) => {
    if (stopped) return
    const point = uniforms.uPointer.value as Float32Array
    point[0] = event.clientX / Math.max(window.innerWidth, 1)
    point[1] = 1 - event.clientY / Math.max(window.innerHeight, 1)
  }
  const riceLayout = (event: Event) => {
    if (stopped) return
    const detail = (event as CustomEvent<{ x: number; y: number; width: number; height: number }>).detail
    if (detail) handle.setCharacterBounds(detail.x, detail.y, detail.width, detail.height)
  }
  handle = {
    setParallax(x, y) { parallaxX = x; parallaxY = y },
    setCharacterBounds(x, y, width, height) {
      const center = uniforms.uCharacter.value as Float32Array
      const size = uniforms.uCharacterSize.value as Float32Array
      center[0] = x / Math.max(window.innerWidth, 1)
      center[1] = 1 - (y + height * 0.47) / Math.max(window.innerHeight, 1)
      size[0] = Math.max(width / Math.max(window.innerWidth, 1) * 0.52, 0.08)
      size[1] = Math.max(height / Math.max(window.innerHeight, 1) * 0.34, 0.12)
      if (reducedMotion && !paused) render()
    },
    destroy() { if (!stopped) { stopped = true; cleanup() } },
  }
  window.addEventListener('resize', resize, { passive: true })
  window.addEventListener('pointermove', pointer, { passive: true })
  window.addEventListener('rice-layout', riceLayout)
  document.addEventListener('visibilitychange', visibility)
  listenersAttached = true
  resize()
  const current = document.querySelector<HTMLElement>('.live2d-layer')
  if (current) {
    const x = Number(current.dataset.riceX)
    const y = Number(current.dataset.riceY)
    const width = Number(current.dataset.riceWidth)
    const height = Number(current.dataset.riceHeight)
    if ([x, y, width, height].every(Number.isFinite) && width > 0 && height > 0) handle.setCharacterBounds(x, y, width, height)
  }
  if (reducedMotion) render()
  else if (!paused) frame = requestAnimationFrame(draw)
  return handle
}
