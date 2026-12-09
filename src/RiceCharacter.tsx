import { useEffect, useLayoutEffect, useRef } from 'react'
import * as PIXI from 'pixi.js'
import { Live2DModel } from 'pixi-live2d-display/cubism4'
import { createParticleSystem, type ParticleSystemHandle } from './effects/ParticleSystem'
import { EFFECT_CONFIG } from './effects/effectConfig'
import { publicAsset } from './publicAsset'

Live2DModel.registerTicker(PIXI.Ticker)

// ---- Edit these -------------------------------------------------------------
const MODEL_URL = publicAsset('models/rice/rice_pro_t03.model3.json')
const interactionConfig = EFFECT_CONFIG.character.interactions
const HEIGHT_RATIO = EFFECT_CONFIG.character.heightRatio // character height as a share of the screen height
const FOOT_Y = EFFECT_CONFIG.character.footY // where her feet sit, as a share of screen height
const FLIP = false // Rice faces sideways; set true to mirror her
const X_OFFSET = EFFECT_CONFIG.character.xOffset // nudges her sideways; negative = left, positive = right
const CHARACTER_GRADE_FRAGMENT = `
precision mediump float;
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
uniform float uTintStrength;
uniform float uBaseToneWeight;
uniform float uShadowBias;
uniform float uHighlightBias;
uniform float uBrightness;
uniform float uFaceProtection;
uniform float uFaceEdgeSoftness;
uniform vec2 uFaceCenter;
uniform vec2 uFaceRadii;
uniform vec2 uShadowLuminanceRange;
uniform vec2 uHighlightLuminanceRange;
uniform vec3 uChannelShift;
void main(void) {
  vec4 color = texture2D(uSampler, vTextureCoord);
  float luminance = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
  float shadowWeight = 1.0 - smoothstep(uShadowLuminanceRange.x, uShadowLuminanceRange.y, luminance);
  float highlightWeight = smoothstep(uHighlightLuminanceRange.x, uHighlightLuminanceRange.y, luminance);
  float tonalWeight = clamp(uBaseToneWeight + shadowWeight * uShadowBias + highlightWeight * uHighlightBias, 0.0, 1.0);
  vec2 faceDelta = (vTextureCoord - uFaceCenter) / max(uFaceRadii, vec2(0.001));
  float faceDistance = length(faceDelta);
  float outsideFace = mix(1.0, smoothstep(1.0 - uFaceEdgeSoftness, 1.0 + uFaceEdgeSoftness, faceDistance), uFaceProtection);
  float tintAmount = uTintStrength * tonalWeight * outsideFace;
  vec3 coolMultiply = vec3(1.0 - uTintStrength * uChannelShift.x, 1.0 - uTintStrength * uChannelShift.y, 1.0 + uTintStrength * uChannelShift.z);
  color.rgb *= mix(vec3(1.0), coolMultiply, tintAmount / max(uTintStrength, 0.0001));
  color.rgb *= uBrightness;
  gl_FragColor = color;
}`
// -----------------------------------------------------------------------------

type RiceCoreParameters = {
  getParameterValueById: (id: string) => number
  getParameterIndex: (id: string) => number
  getParameterMinimumValue: (index: number) => number
  getParameterMaximumValue: (index: number) => number
  setParameterValueById: (id: string, value: number) => void
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))

type Props = {
  /** Horizontal shift as a fraction of screen width (e.g. -0.18 slides her left when a panel opens). */
  shiftX?: number
  /** Increase this number to make her play POKE_MOTION. */
  pokeSignal?: number
  /** Normalized viewport coordinate Rice should glance toward while a nav node is hovered or focused. */
  glanceTarget?: { x: number; y: number } | null
  /** Open portfolio section, used to trigger model-native reactions. */
  section?: string | null
  /** Ambient Pixi particles follow the lobby effects setting. */
  effectsEnabled?: boolean
  /** Controls the Live2D magic family, including the overlay glow and embers. */
  magicEffectsEnabled?: boolean
  /** Controls code-driven section/book reactions while preserving gaze and basic motions. */
  gesturesEnabled?: boolean
  /** Controls scheduled random motion variations. */
  idleSurprisesEnabled?: boolean
  /** Keep gaze, idle/greeting motions and particles dormant until the lobby is revealed. */
  active?: boolean
  /** Called once the Live2D model has finished loading. */
  onReady?: (loaded: boolean, error?: unknown) => void
  /** Called when the pointer enters or leaves Rice's body hit area. */
  onBodyHover?: (hovered: boolean) => void
  /** Called on a click/tap on Rice's body. */
  onBodyActivate?: () => void
}

export default function RiceCharacter({ shiftX = 0, pokeSignal = 0, glanceTarget = null, section = null, effectsEnabled = true, magicEffectsEnabled = true, gesturesEnabled = true, idleSurprisesEnabled = true, active = true, onReady, onBodyHover, onBodyActivate }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  const shiftRef = useRef(shiftX)
  const particleSystemRef = useRef<ParticleSystemHandle | null>(null)
  const playRef = useRef<((group: string, interrupt?: boolean) => void) | null>(null)
  const glanceRef = useRef(glanceTarget)
  const sectionRef = useRef(section)
  const sectionActionRef = useRef<((next: string | null) => void) | null>(null)
  const firstPoke = useRef(true)
  const effectsEnabledRef = useRef(effectsEnabled)
  const activeRef = useRef(active)
  const magicEffectsRef = useRef(magicEffectsEnabled)
  const gesturesRef = useRef(gesturesEnabled)
  const idleSurprisesRef = useRef(idleSurprisesEnabled)
  const preferenceSyncRef = useRef<((previous: { magicEffectsEnabled: boolean; gesturesEnabled: boolean; idleSurprisesEnabled: boolean }, next: { magicEffectsEnabled: boolean; gesturesEnabled: boolean; idleSurprisesEnabled: boolean }) => void) | null>(null)
  const activateModelRef = useRef<(() => void) | null>(null)
  const bodyHoverCallbackRef = useRef(onBodyHover)
  const bodyActivateCallbackRef = useRef(onBodyActivate)

  useEffect(() => { shiftRef.current = shiftX }, [shiftX])
  useEffect(() => { glanceRef.current = glanceTarget }, [glanceTarget])
  useEffect(() => { sectionRef.current = section; sectionActionRef.current?.(section) }, [section])
  useEffect(() => { effectsEnabledRef.current = effectsEnabled }, [effectsEnabled])
  useEffect(() => { activeRef.current = active; particleSystemRef.current?.setEnabled(effectsEnabled && active) }, [active, effectsEnabled])
  useEffect(() => { bodyHoverCallbackRef.current = onBodyHover }, [onBodyHover])
  useEffect(() => { bodyActivateCallbackRef.current = onBodyActivate }, [onBodyActivate])
  useEffect(() => { if (active) activateModelRef.current?.() }, [active])
  useLayoutEffect(() => {
    const previous = { magicEffectsEnabled: magicEffectsRef.current, gesturesEnabled: gesturesRef.current, idleSurprisesEnabled: idleSurprisesRef.current }
    const next = { magicEffectsEnabled, gesturesEnabled, idleSurprisesEnabled }
    magicEffectsRef.current = magicEffectsEnabled
    gesturesRef.current = gesturesEnabled
    idleSurprisesRef.current = idleSurprisesEnabled
    preferenceSyncRef.current?.(previous, next)
  }, [magicEffectsEnabled, gesturesEnabled, idleSurprisesEnabled])

  useEffect(() => {
    if (firstPoke.current) { firstPoke.current = false; return }
    const triggers = EFFECT_CONFIG.character.interactions.triggers
    if (activeRef.current && triggers.navClick.enabled) playRef.current?.(EFFECT_CONFIG.character.interactions.motion.nav)
  }, [pokeSignal])

  useEffect(() => {
    const host = wrap.current
    if (!host) return
    host.style.setProperty('--character-rim-color', EFFECT_CONFIG.character.rimLight.color)
    host.style.setProperty('--character-rim-mix', `${Math.round(EFFECT_CONFIG.character.rimLight.strength * 100)}%`)
    const characterLighting = EFFECT_CONFIG.character.lighting
    const warmRim = characterLighting.warmRim
    host.style.setProperty('--character-warm-rim-color', warmRim.color)
    host.style.setProperty('--character-warm-rim-mix', `${Math.round((characterLighting.enabled && warmRim.enabled ? warmRim.strength : 0) * 100)}%`)
    host.style.setProperty('--character-warm-rim-x', `${warmRim.offsetX}px`)
    host.style.setProperty('--character-warm-rim-blur', `${warmRim.blur}px`)
    const ambientGlow = EFFECT_CONFIG.character.ambientGlow
    host.style.setProperty('--character-glow-color', ambientGlow.color)
    host.style.setProperty('--character-glow-core-mix', `${Math.round(ambientGlow.strength * 1000) / 10}%`)
    host.style.setProperty('--character-glow-mid-mix', `${Math.round(ambientGlow.midStrength * 1000) / 10}%`)
    host.style.setProperty('--character-glow-mid-stop', ambientGlow.midStop)
    host.style.setProperty('--character-glow-fade-stop', ambientGlow.fadeStop)
    host.style.setProperty('--character-glow-blur', ambientGlow.blur)
    host.style.setProperty('--character-glow-opacity', ambientGlow.enabled ? '1' : '0')
    let dead = false
    let model: Live2DModel | null = null
    let idleTimer = 0
    let lastHit = false
    let bodyHovered = false
    let lastBodyClick = -Infinity
    let lastPointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

    // Create the canvas here (not in JSX) so React StrictMode's double mount gets a fresh WebGL context.
    const view = document.createElement('canvas')
    host.appendChild(view)
    const app = new PIXI.Application({
      view,
      resizeTo: host,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    })

    const particleSystem = createParticleSystem(app, effectsEnabled && active)
    particleSystemRef.current = particleSystem

    // This transparent overlay lifts only flame-reactive embers above the nav.
    // It reads Rice's own Cubism flame/light parameters; it never generates a replacement flame.
    const emberConfig = interactionConfig.emberOverlay
    const overlayCanvas = document.createElement('canvas')
    overlayCanvas.className = 'rice-native-effects-overlay'
    overlayCanvas.setAttribute('aria-hidden', 'true')
    host.dataset.nativeEffectActive = 'false'
    host.parentElement?.appendChild(overlayCanvas)
    const overlayContext = overlayCanvas.getContext('2d')
    let overlayDpr = 1
    const resizeOverlay = () => {
      overlayDpr = Math.min(window.devicePixelRatio || 1, 2)
      overlayCanvas.width = Math.round(window.innerWidth * overlayDpr)
      overlayCanvas.height = Math.round(window.innerHeight * overlayDpr)
      overlayCanvas.style.width = `${window.innerWidth}px`
      overlayCanvas.style.height = `${window.innerHeight}px`
      overlayContext?.setTransform(overlayDpr, 0, 0, overlayDpr, 0, 0)
    }
    resizeOverlay()
    window.addEventListener('resize', resizeOverlay, { passive: true })

    const emberTexture = document.createElement('canvas')
    emberTexture.width = 32
    emberTexture.height = 32
    const emberTextureContext = emberTexture.getContext('2d')
    if (emberTextureContext) {
      const gradient = emberTextureContext.createRadialGradient(16, 16, 0, 16, 16, 16)
      gradient.addColorStop(0, '#fff3d3')
      gradient.addColorStop(0.22, `${emberConfig.color}dd`)
      gradient.addColorStop(0.68, `${emberConfig.color}55`)
      gradient.addColorStop(1, `${emberConfig.color}00`)
      emberTextureContext.fillStyle = gradient
      emberTextureContext.fillRect(0, 0, 32, 32)
    }
    const lightTexture = document.createElement('canvas')
    lightTexture.width = 96
    lightTexture.height = 96
    const lightTextureContext = lightTexture.getContext('2d')
    if (lightTextureContext) {
      const gradient = lightTextureContext.createRadialGradient(48, 48, 0, 48, 48, 48)
      gradient.addColorStop(0, `${emberConfig.color}28`)
      gradient.addColorStop(0.35, `${emberConfig.color}12`)
      gradient.addColorStop(1, `${emberConfig.color}00`)
      lightTextureContext.fillStyle = gradient
      lightTextureContext.fillRect(0, 0, 96, 96)
    }
    const embers = Array.from({ length: emberConfig.count }, () => ({ x: 0, y: 0, vx: 0, vy: 0, age: 1, size: 0, phase: 0 }))
    const corePoint = new PIXI.Point()
    const flameWorldPoint = new PIXI.Point()
    let overlayActive = false
    let reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionPreference = (event: MediaQueryListEvent) => { reducedMotion = event.matches }
    motionPreference.addEventListener('change', onMotionPreference)
    const parameterIndices = new Map<string, number>()
    const parameterBaselines = new Map<string, number>()
    const debugOverrides = new Map<string, number>()
    const parameterAnimations = new Map<string, { from: number; to: number; elapsed: number; holdMs: number; phase: 'in' | 'hold' | 'out' }>()
    const magicParameterIds = interactionConfig.nativeEffects.magicParameterIds
    const magicFade = { value: magicEffectsRef.current ? 1 : 0, from: magicEffectsRef.current ? 1 : 0, target: magicEffectsRef.current ? 1 : 0, elapsed: 0 }
    const parameter = (core: RiceCoreParameters, id: string) => {
      let index = parameterIndices.get(id)
      if (index === undefined) {
        index = core.getParameterIndex(id)
        parameterIndices.set(id, index)
      }
      if (index < 0) return 0
      const value = core.getParameterValueById(id)
      const min = core.getParameterMinimumValue(index)
      const max = core.getParameterMaximumValue(index)
      return clamp01((value - min) / Math.max(max - min, 0.0001))
    }
    const setParameter = (core: RiceCoreParameters, id: string, value: number) => {
      let index = parameterIndices.get(id)
      if (index === undefined) {
        index = core.getParameterIndex(id)
        parameterIndices.set(id, index)
      }
      if (index < 0) return false
      const min = core.getParameterMinimumValue(index)
      const max = core.getParameterMaximumValue(index)
      core.setParameterValueById(id, min + clamp01(value) * (max - min))
      return true
    }
    const setRawParameter = (core: RiceCoreParameters, id: string, value: number) => {
      let index = parameterIndices.get(id)
      if (index === undefined) {
        index = core.getParameterIndex(id)
        parameterIndices.set(id, index)
      }
      if (index < 0) return false
      const min = core.getParameterMinimumValue(index)
      const max = core.getParameterMaximumValue(index)
      core.setParameterValueById(id, Math.max(min, Math.min(max, value)))
      return true
    }
    const animateParameters = (targets: Record<string, number>, holdMs = 0) => {
      if (!model) return
      const core = model.internalModel.coreModel as unknown as RiceCoreParameters
      for (const [id, to] of Object.entries(targets)) {
        const from = parameter(core, id)
        if (!parameterBaselines.has(id)) parameterBaselines.set(id, from)
        parameterAnimations.set(id, { from, to: clamp01(to), elapsed: 0, holdMs, phase: 'in' })
      }
    }
    const restoreParameters = (ids: string[]) => {
      const targets: Record<string, number> = {}
      for (const id of ids) targets[id] = parameterBaselines.get(id) ?? 0
      animateParameters(targets)
    }

    const onVisibilityChange = () => {
      if (document.hidden) app.ticker.stop()
      else app.ticker.start()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    if (document.hidden) app.ticker.stop()

    // A restrained cool grade favors bright whites and shadows while preserving a configurable face oval.
    const coolTint = characterLighting.coolTint
    const faceProtection = coolTint.faceProtection
    const characterGrade = new PIXI.Filter(undefined, CHARACTER_GRADE_FRAGMENT, {
      uTintStrength: characterLighting.enabled && coolTint.enabled ? coolTint.strength : 0,
      uBaseToneWeight: coolTint.baseToneWeight,
      uShadowBias: coolTint.shadowBias,
      uHighlightBias: coolTint.highlightBias,
      uBrightness: characterLighting.enabled && characterLighting.brightness.enabled ? characterLighting.brightness.multiplier : 1,
      uFaceProtection: characterLighting.enabled && coolTint.enabled && faceProtection.enabled ? 1 : 0,
      uFaceEdgeSoftness: faceProtection.edgeSoftness,
      uFaceCenter: new Float32Array([faceProtection.center.x, faceProtection.center.y]),
      uFaceRadii: new Float32Array([faceProtection.radii.x, faceProtection.radii.y]),
      uShadowLuminanceRange: new Float32Array(coolTint.shadowLuminanceRange),
      uHighlightLuminanceRange: new Float32Array(coolTint.highlightLuminanceRange),
      uChannelShift: new Float32Array([coolTint.channelShift.redDrop, coolTint.channelShift.greenDrop, coolTint.channelShift.blueLift]),
    })
    characterGrade.resolution = app.renderer.resolution

    // Soft contact shadow under her feet.
    const shadow = new PIXI.Graphics()
    const groundShadow = EFFECT_CONFIG.character.groundShadow
    shadow.beginFill(0x020611, groundShadow.strength).drawEllipse(-50, -50, 100, 100).endFill()
    shadow.filters = [new PIXI.filters.BlurFilter(groundShadow.spriteBlur)]
    shadow.visible = false
    app.stage.addChild(shadow)

    function publishModelBounds() {
      if (!model || !host) return
      const detail = { x: model.x, y: model.y - model.height, width: Math.abs(model.width), height: Math.abs(model.height) }
      host.dataset.riceX = String(detail.x)
      host.dataset.riceY = String(detail.y)
      host.dataset.riceWidth = String(detail.width)
      host.dataset.riceHeight = String(detail.height)
      window.dispatchEvent(new CustomEvent('rice-layout', { detail }))
    }

    const layout = () => {
      if (!model) return
      const h = app.screen.height
      model.scale.set(1) // measure at scale 1, then fit
      const s = (h * HEIGHT_RATIO) / model.height
      model.scale.set(FLIP ? -s : s, s)
      model.anchor.set(0.5, 1)
      model.y = h * FOOT_Y
      shadow.width = Math.abs(model.width) * groundShadow.spriteWidth
      shadow.height = shadow.width * groundShadow.spriteHeight
      shadow.x = model.x
      shadow.y = model.y
      publishModelBounds()
    }

    let motionActive = false
    let currentMotion: string = interactionConfig.motion.idle
    const scheduleIdleVariation = () => {
      window.clearTimeout(idleTimer)
      const idleConfig = interactionConfig.idleVariation
      if (!interactionConfig.enabled || !interactionConfig.motion.enabled || !idleConfig.enabled || !idleSurprisesRef.current || dead) return
      const delay = idleConfig.minDelayMs + Math.random() * (idleConfig.maxDelayMs - idleConfig.minDelayMs)
      idleTimer = window.setTimeout(() => {
        if (!idleSurprisesRef.current) return
        if (motionActive) { scheduleIdleVariation(); return }
        const groups = idleConfig.groups
        void play(groups[Math.floor(Math.random() * groups.length)], true)
      }, delay)
    }
    let motionManager: { loadMotion: (group: string, index: number) => Promise<unknown>; on: (event: string, listener: (...args: any[]) => void) => void; off: (event: string, listener: (...args: any[]) => void) => void } | null = null
    let currentMotionIsRandom = false
    const onMotionStart = (group: string) => {
      currentMotion = group
      motionActive = group !== interactionConfig.motion.idle
      if (motionActive) window.clearTimeout(idleTimer)
    }
    const onMotionFinish = () => {
      if (currentMotion === interactionConfig.motion.idle) return
      currentMotion = interactionConfig.motion.idle
      motionActive = false
      currentMotionIsRandom = false
      const hoverFlame = interactionConfig.triggers.bodyHoverFlame
      if (bodyHovered && hoverFlame.enabled && magicEffectsRef.current) animateParameters({ ParamFlameOn: hoverFlame.flameOn, ParamFlame: hoverFlame.flame, ParamFlameShaking: hoverFlame.shaking }, hoverFlame.holdMs)
      scheduleIdleVariation()
    }
    const play = async (group: string, randomVariation = false) => {
      if (!model || !interactionConfig.enabled || !interactionConfig.motion.enabled || motionActive) return false
      window.clearTimeout(idleTimer)
      motionActive = group !== interactionConfig.motion.idle
      currentMotion = group
      currentMotionIsRandom = randomVariation
      const accepted = await model.motion(group, 0, group === interactionConfig.motion.idle ? 1 : interactionConfig.motion.priority)
      if (!accepted && group !== interactionConfig.motion.idle) {
        motionActive = false
        currentMotion = interactionConfig.motion.idle
        currentMotionIsRandom = false
        scheduleIdleVariation()
      }
      if (accepted && group === interactionConfig.motion.idle) { currentMotionIsRandom = false; scheduleIdleVariation() }
      return accepted
    }
    playRef.current = (group) => { void play(group) }

    const sectionReaction = (next: string | null) => {
      if (!model || !interactionConfig.enabled || !gesturesRef.current) return
      const reaction = interactionConfig.triggers.section
      if (next === 'about' && reaction.about.enabled) animateParameters(reaction.about.params, reaction.about.holdMs)
      else if ((next === 'projects' || next === 'skills') && reaction.projectsSkills.enabled && magicEffectsRef.current) animateParameters(reaction.projectsSkills.params, reaction.projectsSkills.holdMs)
      else if (next === 'achievements' && reaction.achievements.enabled && magicEffectsRef.current) animateParameters(reaction.achievements.params, reaction.achievements.holdMs)
      else if (next === 'contact' && reaction.contact.enabled) animateParameters({ ParamAngleZ: reaction.contact.headTilt }, reaction.contact.holdMs)
      else if (next !== 'contact') restoreParameters(['ParamAngleZ'])
    }
    sectionActionRef.current = sectionReaction

    preferenceSyncRef.current = (previous, next) => {
      if (previous.magicEffectsEnabled !== next.magicEffectsEnabled) {
        magicFade.from = magicFade.value
        magicFade.target = next.magicEffectsEnabled ? 1 : 0
        magicFade.elapsed = 0
        if (!next.magicEffectsEnabled) {
          for (const id of magicParameterIds) {
            parameterAnimations.delete(id)
            debugOverrides.delete(id)
          }
        }
      }
      if (previous.gesturesEnabled && !next.gesturesEnabled) {
        for (const id of ['ParamBookPage', 'ParamAngleZ']) parameterAnimations.delete(id)
        const restorable = ['ParamBookPage', 'ParamAngleZ'].filter(id => parameterBaselines.has(id))
        if (restorable.length) restoreParameters(restorable)
      }
      if (previous.idleSurprisesEnabled !== next.idleSurprisesEnabled) {
        window.clearTimeout(idleTimer)
        if (!next.idleSurprisesEnabled && currentMotionIsRandom && motionActive) {
          model?.internalModel.motionManager.stopAllMotions()
          currentMotion = interactionConfig.motion.idle
          currentMotionIsRandom = false
          motionActive = false
          void play(interactionConfig.motion.idle)
        } else if (next.idleSurprisesEnabled && !motionActive) scheduleIdleVariation()
      }
    }

    const debugConfig = interactionConfig.debug
    const debugControls = debugConfig.controls
    const emitDebugValues = () => {
      if (!model || !import.meta.env.DEV || !debugConfig.enabled) return
      const core = model.internalModel.coreModel as unknown as RiceCoreParameters
      const values = Object.fromEntries(debugControls.map(({ id }) => {
        let index = parameterIndices.get(id)
        if (index === undefined) { index = core.getParameterIndex(id); parameterIndices.set(id, index) }
        const value = parameter(core, id)
        if (!parameterBaselines.has(id)) parameterBaselines.set(id, value)
        return [id, { available: index >= 0, value }]
      }))
      window.dispatchEvent(new CustomEvent('rice-debug-ready', { detail: values }))
    }
    const onDebugCommand = (event: Event) => {
      if (!model || !import.meta.env.DEV || !debugConfig.enabled) return
      const detail = (event as CustomEvent<{ type?: string; group?: string; id?: string; value?: number }>).detail
      if (detail.type === 'motion' && detail.group) {
        if (detail.group === interactionConfig.motion.idle && !motionActive) {
          model.internalModel.motionManager.stopAllMotions()
          currentMotion = interactionConfig.motion.idle
          void play(detail.group)
        } else void play(detail.group)
        return
      }
      if (detail.type === 'parameter' && detail.id && detail.value !== undefined) {
        debugOverrides.set(detail.id, clamp01(detail.value))
        parameterAnimations.delete(detail.id)
        const core = model.internalModel.coreModel as unknown as RiceCoreParameters
        setParameter(core, detail.id, detail.value)
        emitDebugValues()
      }
      if (detail.type === 'reset') {
        debugOverrides.clear()
        const baselineTargets = Object.fromEntries([...parameterBaselines.entries()])
        animateParameters(baselineTargets)
        window.dispatchEvent(new CustomEvent('rice-debug-values', { detail: Object.fromEntries(debugControls.map(({ id }) => [id, { available: parameterIndices.get(id)! >= 0, value: parameterBaselines.get(id) ?? 0 }])) }))
      }
    }
    window.addEventListener('rice-debug-command', onDebugCommand)
    const updateModelParameters = () => {
      if (!model) return
      const core = model.internalModel.coreModel as unknown as RiceCoreParameters
      const easeMs = interactionConfig.triggers.parameterEaseMs
      const deltaMs = PIXI.Ticker.shared.deltaMS
      for (const [id, animation] of parameterAnimations) {
        if (animation.phase === 'in') {
          animation.elapsed += deltaMs
          const raw = Math.min(1, animation.elapsed / easeMs)
          const eased = raw * raw * (3 - 2 * raw)
          setParameter(core, id, animation.from + (animation.to - animation.from) * eased)
          if (raw >= 1) { animation.phase = animation.holdMs > 0 ? 'hold' : 'out'; animation.elapsed = 0 }
        } else if (animation.phase === 'hold') {
          setParameter(core, id, animation.to)
          animation.elapsed += deltaMs
          if (animation.elapsed >= animation.holdMs) { animation.phase = 'out'; animation.elapsed = 0 }
        } else {
          animation.elapsed += deltaMs
          const raw = Math.min(1, animation.elapsed / easeMs)
          const eased = raw * raw * (3 - 2 * raw)
          setParameter(core, id, animation.to + (animation.from - animation.to) * eased)
          if (raw >= 1) { setParameter(core, id, animation.from); parameterAnimations.delete(id) }
        }
      }
      for (const [id, value] of debugOverrides) setParameter(core, id, value)

      if (magicFade.value !== magicFade.target) {
        magicFade.elapsed += deltaMs
        const raw = Math.min(1, magicFade.elapsed / EFFECT_CONFIG.character.settings.magicFadeMs)
        const eased = raw * raw * (3 - 2 * raw)
        magicFade.value = magicFade.from + (magicFade.target - magicFade.from) * eased
        if (raw >= 1) magicFade.value = magicFade.target
      }
      if (magicFade.value < 1) {
        for (const id of magicParameterIds) {
          const index = parameterIndices.get(id) ?? core.getParameterIndex(id)
          parameterIndices.set(id, index)
          if (index < 0) continue
          const min = core.getParameterMinimumValue(index)
          const max = core.getParameterMaximumValue(index)
          const offValue = Math.max(min, Math.min(max, 0))
          const current = core.getParameterValueById(id)
          setRawParameter(core, id, offValue + (current - offValue) * magicFade.value)
        }
      }
    }

    const onMove = (e: PointerEvent) => {
      if (!activeRef.current || !model || reduce || !interactionConfig.enabled) return
      lastPointer = { x: e.clientX, y: e.clientY }
      const r = view.getBoundingClientRect()
      const pointerX = e.clientX - r.left
      const pointerY = e.clientY - r.top
      const navTarget = interactionConfig.gaze.enabled && interactionConfig.gaze.navGlance ? glanceRef.current : null
      const gazeX = navTarget ? navTarget.x * window.innerWidth - r.left : pointerX
      const gazeY = navTarget ? navTarget.y * window.innerHeight - r.top : pointerY
      // Live2D's eased focus controller drives ParamAngleX/Z and ParamEyeBallX/Y;
      // Rice's existing physics3.json uses those head angles for hair and cloth sway.
      if (sectionRef.current !== 'contact' && interactionConfig.gaze.enabled && (navTarget || interactionConfig.gaze.pointerFollow)) model.focus(gazeX, gazeY)
      const hit = model.hitTest(pointerX, pointerY).includes('HitAreaBody')
      if (hit !== lastHit) {
        bodyHovered = hit
        host.dataset.bodyHovered = String(hit)
        bodyHoverCallbackRef.current?.(hit)
        const hoverFlame = interactionConfig.triggers.bodyHoverFlame
        if (hoverFlame.enabled && magicEffectsRef.current) {
          if (hit && !motionActive) animateParameters({ ParamFlameOn: hoverFlame.flameOn, ParamFlame: hoverFlame.flame, ParamFlameShaking: hoverFlame.shaking }, hoverFlame.holdMs)
          else if (!hit) restoreParameters(['ParamFlameOn', 'ParamFlame', 'ParamFlameShaking'])
        }
      }
      lastHit = hit
    }

    const onDown = (e: PointerEvent) => {
      if (!activeRef.current || !model || !interactionConfig.enabled) return
      if ((e.target as Element | null)?.closest('button, a, input, [role="dialog"], .lobby-panel-window')) return
      const r = view.getBoundingClientRect()
      if (model.hitTest(e.clientX - r.left, e.clientY - r.top).includes('HitAreaBody')) {
        bodyActivateCallbackRef.current?.()
        host.dataset.bodyHovered = 'false'
        bodyHoverCallbackRef.current?.(false)
        if (!interactionConfig.motion.enabled) return
        const click = interactionConfig.triggers.bodyClick
        if (!click.enabled || performance.now() - lastBodyClick < click.cooldownMs || motionActive) return
        lastBodyClick = performance.now()
        void play(interactionConfig.motion.tap).then(accepted => {
          const flame = interactionConfig.triggers.bodyFlame
          if (accepted && flame.enabled && magicEffectsRef.current) animateParameters(flame.params, flame.holdMs)
        })
      }
    }

    const onPointerLeave = () => {
      if (!lastHit) return
      lastHit = false
      bodyHovered = false
      host.dataset.bodyHovered = 'false'
      bodyHoverCallbackRef.current?.(false)
      const hoverFlame = interactionConfig.triggers.bodyHoverFlame
      if (hoverFlame.enabled) restoreParameters(['ParamFlameOn', 'ParamFlame', 'ParamFlameShaking'])
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerleave', onPointerLeave)
    app.renderer.on('resize', layout)

    // Ease toward the target x so the character glides when a panel opens or closes.
    app.ticker.add(() => {
      if (!model) return
      const target = app.screen.width * (0.5 + X_OFFSET + shiftRef.current)
      model.x += (target - model.x) * (reduce ? 1 : 0.08)
      host.dataset.riceX = String(model.x)
      shadow.x = model.x
      host.style.setProperty('--character-shift-x', `${(model.x - app.screen.width / 2).toFixed(2)}px`)
      const navTarget = interactionConfig.gaze.enabled && interactionConfig.gaze.navGlance ? glanceRef.current : null
      if (activeRef.current && !reduce && interactionConfig.gaze.enabled) {
        const bounds = view.getBoundingClientRect()
        if (sectionRef.current === 'contact' && gesturesRef.current && interactionConfig.triggers.section.contact.enabled) {
          model.focus(window.innerWidth * 0.5 - bounds.left, window.innerHeight * interactionConfig.triggers.section.contact.gazeY - bounds.top)
        } else if (navTarget) model.focus(navTarget.x * window.innerWidth - bounds.left, navTarget.y * window.innerHeight - bounds.top)
        else if (interactionConfig.gaze.pointerFollow) model.focus(lastPointer.x - bounds.left, lastPointer.y - bounds.top)
      }

      if (!overlayContext) return
      overlayContext.clearRect(0, 0, window.innerWidth, window.innerHeight)
      if (!activeRef.current || !interactionConfig.enabled || !interactionConfig.nativeEffects.enabled || !interactionConfig.emberOverlay.enabled || !effectsEnabledRef.current) {
        if (overlayActive) overlayCanvas.dataset.nativeEffectActive = 'false'
        overlayActive = false
        host.dataset.nativeEffectActive = 'false'
        return
      }
      const core = model.internalModel.coreModel as unknown as RiceCoreParameters
      const tickerDelta = app.ticker.deltaMS
      const flame = interactionConfig.nativeEffects.flame
      const flameValue = parameter(core, flame[1])
      const flameOn = parameter(core, flame[0])
      const flameShake = parameter(core, flame[2])
      const bookPage = parameter(core, interactionConfig.nativeEffects.book[0])
      const nativeEnergy = flameOn
      const energy = interactionConfig.enabled && interactionConfig.nativeEffects.enabled && emberConfig.enabled && effectsEnabledRef.current
        ? clamp01(nativeEnergy * Math.max(0.35, flameValue, flameShake * 0.7) * (0.9 + bookPage * 0.1) * magicFade.value)
        : 0
      if (overlayActive !== (energy > 0.05)) {
        overlayActive = energy > 0.05
        overlayCanvas.dataset.nativeEffectActive = String(overlayActive)
        host.dataset.nativeEffectActive = String(overlayActive)
      }
      if (energy <= 0.01) return

      const flameX = parameter(core, flame[3])
      const flameY = parameter(core, flame[4])
      corePoint.set((flameX - 0.5) * model.width, (flameY - 1) * model.height)
      model.toGlobal(corePoint, flameWorldPoint)
      const feetDistance = (model.y - flameWorldPoint.y) / Math.max(model.height, 1)
      const insideFaceSafeZone = feetDistance > emberConfig.faceSafeBodyY && Math.abs(flameWorldPoint.x - model.x) < model.width * emberConfig.faceSafeWidth
      if (insideFaceSafeZone) return

      overlayContext.globalCompositeOperation = 'lighter'
      if (emberConfig.warmFlicker) {
        overlayContext.globalAlpha = (reducedMotion ? emberConfig.reducedMotionOpacity : emberConfig.activeOpacity) * energy
        overlayContext.drawImage(lightTexture, flameWorldPoint.x - 48, flameWorldPoint.y - 48, 96, 96)
      }
      overlayContext.globalAlpha = 1

      if (!reducedMotion) {
        let spawned = 0
        for (const ember of embers) {
          if (ember.age >= 1 && spawned < emberConfig.maxEmbersPerFrame && Math.random() < emberConfig.spawnProbability) {
            ember.x = flameWorldPoint.x + (Math.random() - 0.5) * emberConfig.spreadX
            ember.y = flameWorldPoint.y + (Math.random() - 0.5) * emberConfig.spreadY
            ember.vx = (Math.random() - 0.5) * 0.16
            ember.vy = -emberConfig.riseSpeed * (0.55 + Math.random() * 0.9)
            ember.age = 0
            ember.size = emberConfig.sizeMin + Math.random() * (emberConfig.sizeMax - emberConfig.sizeMin)
            ember.phase = Math.random() * Math.PI * 2
            spawned++
          }
          if (ember.age >= 1) continue
          ember.age = Math.min(1, ember.age + tickerDelta / emberConfig.lifeMs)
          ember.x += ember.vx * tickerDelta + Math.sin(ember.phase + ember.age * 5) * 0.12
          ember.y += ember.vy * tickerDelta
          overlayContext.globalAlpha = (1 - ember.age) * emberConfig.opacity * energy
          overlayContext.drawImage(emberTexture, ember.x - ember.size, ember.y - ember.size, ember.size * 2, ember.size * 2)
        }
      }
      overlayContext.globalAlpha = 1
      overlayContext.globalCompositeOperation = 'source-over'
    })

    Live2DModel.from(MODEL_URL, { autoInteract: false })
      .then(async (m) => {
        if (dead) { m.destroy(); return }
        model = m
        m.filters = [characterGrade]
        app.stage.addChild(m)
        layout()
        m.x = app.screen.width * (0.5 + X_OFFSET + shiftRef.current)
        publishModelBounds()
        shadow.visible = groundShadow.enabled
        motionManager = m.internalModel.motionManager as unknown as NonNullable<typeof motionManager>
        m.internalModel.on('beforeModelUpdate', updateModelParameters)
        motionManager.on('motionStart', onMotionStart)
        motionManager.on('motionFinish', onMotionFinish)
        const oneShotGroups = ['FlickLeft', 'FlickUp', 'Tap@Body']
        await Promise.all(oneShotGroups.map(async group => {
          const loaded = await motionManager?.loadMotion(group, 0) as { setIsLoop?: (loop: boolean) => void } | undefined
          loaded?.setIsLoop?.(false)
        }))
        if (dead) return
        emitDebugValues()
        let activated = false
        activateModelRef.current = () => {
          if (activated || dead || !model || !activeRef.current) return
          activated = true
          void (async () => {
            if (interactionConfig.enabled && interactionConfig.motion.enabled) {
              if (interactionConfig.greeting.enabled) await play(interactionConfig.greeting.motion)
              else await play(interactionConfig.motion.idle)
            }
            sectionReaction(sectionRef.current)
          })()
        }
        onReady?.(true)
        activateModelRef.current()
      })
      .catch((err) => {
        console.error('Rice Live2D model initialization failed.', { modelUrl: MODEL_URL, error: err, message: err instanceof Error ? err.message : String(err), stack: err instanceof Error ? err.stack : undefined })
        if (!dead) onReady?.(false, err)
      })

    return () => {
      dead = true
      window.clearTimeout(idleTimer)
      motionManager?.off('motionStart', onMotionStart)
      motionManager?.off('motionFinish', onMotionFinish)
      model?.internalModel.off('beforeModelUpdate', updateModelParameters)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('resize', resizeOverlay)
      window.removeEventListener('rice-debug-command', onDebugCommand)
      motionPreference.removeEventListener('change', onMotionPreference)
      overlayCanvas.remove()
      playRef.current = null
      activateModelRef.current = null
      particleSystemRef.current = null
      sectionActionRef.current = null
      preferenceSyncRef.current = null
      particleSystem.destroy()
      app.destroy(false, { children: true })
      view.remove()
    }
  }, [])

  return <div ref={wrap} className="live2d-layer" aria-hidden="true" />
}
