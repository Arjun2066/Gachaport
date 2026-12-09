import * as PIXI from 'pixi.js'
import { EFFECT_CONFIG } from './effectConfig'

type Particle = {
  sprite: PIXI.Sprite
  x: number
  y: number
  speed: number
  sway: number
  phase: number
  alpha: number
  size: number
  near: boolean
}

type StarFragment = {
  sprite: PIXI.Sprite
  trail: PIXI.Sprite
  x: number
  y: number
  speed: number
  phase: number
}

export type ParticleSystemHandle = { setEnabled: (enabled: boolean) => void; destroy: () => void }

function makeDustTexture(color: string, focused: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const context = canvas.getContext('2d')
  if (context) {
    const radius = focused ? 22 : 31
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, radius)
    gradient.addColorStop(0, `${color}ff`)
    gradient.addColorStop(0.16, `${color}aa`)
    gradient.addColorStop(focused ? 0.52 : 0.37, `${color}28`)
    gradient.addColorStop(1, `${color}00`)
    context.fillStyle = gradient
    context.fillRect(0, 0, 64, 64)
  }
  return PIXI.Texture.from(canvas)
}

function makeStarTexture(color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 48
  canvas.height = 48
  const context = canvas.getContext('2d')
  if (context) {
    const gradient = context.createRadialGradient(24, 24, 0, 24, 24, 23)
    gradient.addColorStop(0, '#fff9e8')
    gradient.addColorStop(0.12, `${color}ee`)
    gradient.addColorStop(0.42, `${color}68`)
    gradient.addColorStop(1, `${color}00`)
    context.fillStyle = gradient
    context.fillRect(0, 0, 48, 48)
  }
  return PIXI.Texture.from(canvas)
}

function makeTrailTexture(color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 12
  const context = canvas.getContext('2d')
  if (context) {
    const gradient = context.createLinearGradient(0, 6, 96, 6)
    gradient.addColorStop(0, `${color}00`)
    gradient.addColorStop(0.62, `${color}18`)
    gradient.addColorStop(0.9, `${color}88`)
    gradient.addColorStop(1, '#fff8e2')
    context.fillStyle = gradient
    context.fillRect(0, 0, 96, 12)
  }
  return PIXI.Texture.from(canvas)
}

/** Adds the ambient particles to the already-running Live2D Pixi application. */
export function createParticleSystem(app: PIXI.Application, initiallyEnabled: boolean): ParticleSystemHandle {
  const config = EFFECT_CONFIG.particles
  const parallax = EFFECT_CONFIG.parallax
  const particleDepths = parallax.layers.particles
  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const compact = window.innerWidth <= 760 || (navigator.hardwareConcurrency || 8) <= 4 || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4
  const count = reducedMotion ? config.compactCount : compact ? config.compactCount : config.desktopCount
  const container = new PIXI.Container()
  container.visible = initiallyEnabled && config.enabled
  container.alpha = EFFECT_CONFIG.overall.intensity
  const farTexture = makeDustTexture(config.gold, false)
  const nearTexture = makeDustTexture(config.gold, true)
  const starTexture = makeStarTexture(config.gold)
  const trailTexture = makeTrailTexture(config.gold)
  const blurFilter = new PIXI.filters.BlurFilter(2)
  const particles: Particle[] = []
  const fragments: StarFragment[] = []
  const width = () => app.screen.width
  const height = () => app.screen.height
  const touchDevice = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 760
  const pointerRange = compact ? parallax.maxOffset * 0.68 : parallax.maxOffset

  for (let i = 0; i < count; i++) {
    const near = i < Math.max(6, Math.floor(count * 0.14))
    const sprite = new PIXI.Sprite(near ? nearTexture : farTexture)
    const size = near ? 8 + Math.random() * 11 : 2.5 + Math.random() * 4.5
    sprite.anchor.set(0.5)
    sprite.width = size
    sprite.height = size
    sprite.alpha = near ? 0.36 + Math.random() * 0.3 : 0.18 + Math.random() * 0.36
    sprite.blendMode = near ? PIXI.BLEND_MODES.ADD : PIXI.BLEND_MODES.SCREEN
    if (near) sprite.filters = [blurFilter]
    const particle: Particle = {
      sprite,
      x: Math.random() * width(),
      y: Math.random() * height(),
      speed: (near ? 0.12 + Math.random() * 0.2 : 0.22 + Math.random() * 0.34) * config.speed,
      sway: 0.16 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      alpha: sprite.alpha,
      size,
      near,
    }
    sprite.position.set(particle.x, particle.y)
    particles.push(particle)
    container.addChild(sprite)
  }

  if (!reducedMotion) {
    for (let i = 0; i < config.starFragments; i++) {
      const trail = new PIXI.Sprite(trailTexture)
      trail.anchor.set(1, 0.5)
      trail.width = 56
      trail.height = 6
      trail.alpha = 0.25
      trail.blendMode = PIXI.BLEND_MODES.ADD
      const sprite = new PIXI.Sprite(starTexture)
      sprite.anchor.set(0.5)
      sprite.width = 22
      sprite.height = 22
      sprite.blendMode = PIXI.BLEND_MODES.ADD
      const fragment = { sprite, trail, x: Math.random() * width(), y: Math.random() * height(), speed: (0.045 + Math.random() * 0.035) * config.speed, phase: Math.random() * Math.PI * 2 }
      sprite.position.set(fragment.x, fragment.y)
      trail.position.set(fragment.x, fragment.y)
      fragments.push(fragment)
      container.addChild(trail, sprite)
    }
  }

  app.stage.addChild(container)
  let pointerX = -10000
  let pointerY = -10000
  let parallaxX = 0
  let parallaxY = 0
  let targetParallaxX = 0
  let targetParallaxY = 0
  const hasTilt = touchDevice && parallax.enabled && particleDepths.enabled && parallax.deviceTilt.enabled && 'ondeviceorientation' in window
  let enabled = initiallyEnabled && config.enabled
  const onPointerMove = (event: PointerEvent) => {
    pointerX = event.clientX
    pointerY = event.clientY
    targetParallaxX = ((event.clientX / window.innerWidth) - 0.5) * -2 * pointerRange
    targetParallaxY = ((event.clientY / window.innerHeight) - 0.5) * -2 * pointerRange
  }
  const onPointerLeave = () => { pointerX = -10000; pointerY = -10000; targetParallaxX = 0; targetParallaxY = 0 }
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  const onMotionPreference = (event: MediaQueryListEvent) => { reducedMotion = event.matches }
  const onTilt = (event: DeviceOrientationEvent) => {
    if (event.gamma === null || event.beta === null) return
    targetParallaxX = Math.max(-1, Math.min(1, event.gamma / 35)) * parallax.maxOffset * parallax.deviceTilt.strength
    targetParallaxY = Math.max(-1, Math.min(1, event.beta / 45)) * parallax.maxOffset * parallax.deviceTilt.strength
  }
  const ticker = (delta: number) => {
    if (!enabled || reducedMotion || document.hidden) return
    const dt = Math.min(delta, 2.5)
    const w = width()
    const h = height()
    const parallaxAllowed = parallax.enabled && particleDepths.enabled && (!touchDevice || hasTilt)
    parallaxX += ((parallaxAllowed ? targetParallaxX : 0) - parallaxX) * parallax.easing
    parallaxY += ((parallaxAllowed ? targetParallaxY : 0) - parallaxY) * parallax.easing
    for (const particle of particles) {
      particle.phase += 0.018 * dt
      particle.y -= particle.speed * dt
      particle.x += Math.sin(particle.phase) * particle.sway * dt

      const depth = parallaxAllowed ? (particle.near ? particleDepths.nearDepth : particleDepths.farDepth) : 0
      const dx = particle.x + parallaxX * depth - pointerX
      const dy = particle.y + parallaxY * depth - pointerY
      const distanceSquared = dx * dx + dy * dy
      const radius = config.mouseRadius
      if (distanceSquared < radius * radius) {
        const distance = Math.sqrt(distanceSquared) || 1
        const force = (1 - distance / radius) * 0.9 * dt
        particle.x += (dx / distance * force * 10) - (dy / distance * force * 2.2)
        particle.y += dy / distance * force * 8
      }
      if (particle.y < -particle.size) {
        particle.y = h + particle.size
        particle.x = Math.random() * w
      }
      particle.sprite.position.set(particle.x + parallaxX * depth, particle.y + parallaxY * depth)
      let lanternInfluence = 0
      if (EFFECT_CONFIG.lanterns.enabled) {
        for (const lantern of EFFECT_CONFIG.lanterns.positions) {
          const lx = lantern.x * 0.01
          const ly = lantern.y * 0.01
          const dx = particle.x / w - lx
          const dy = particle.y / h - ly
          const distance = Math.sqrt(dx * dx + dy * dy)
          lanternInfluence = Math.max(lanternInfluence, Math.max(0, 1 - distance / 0.17))
        }
      }
      particle.sprite.alpha = particle.alpha * (0.83 + Math.sin(particle.phase * 1.8) * 0.17) * (1 + lanternInfluence * 0.42)
    }
    for (const fragment of fragments) {
      fragment.phase += 0.006 * dt
      fragment.y -= fragment.speed * dt
      fragment.x += Math.sin(fragment.phase) * 0.25 * dt
      if (fragment.y < -32) {
        fragment.y = h + 32
        fragment.x = Math.random() * w
      }
      const depth = parallaxAllowed ? particleDepths.starDepth : 0
      fragment.sprite.position.set(fragment.x + parallaxX * depth, fragment.y + parallaxY * depth)
      fragment.trail.position.set(fragment.x + parallaxX * depth, fragment.y + parallaxY * depth)
      fragment.sprite.rotation = Math.sin(fragment.phase * 0.8) * 0.22
      fragment.trail.rotation = fragment.sprite.rotation
      fragment.sprite.alpha = 0.48 + Math.sin(fragment.phase * 1.2) * 0.2
      fragment.trail.alpha = 0.16 + Math.sin(fragment.phase) * 0.08
    }
  }

  if (!reducedMotion) {
    if (parallax.enabled && particleDepths.enabled && !touchDevice) window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave, { passive: true })
    if (hasTilt) window.addEventListener('deviceorientation', onTilt, { passive: true })
  }
  app.ticker.add(ticker)
  motionPreference.addEventListener('change', onMotionPreference)

  return {
    setEnabled(value) {
      enabled = value && config.enabled
      container.visible = enabled
    },
    destroy() {
      app.ticker.remove(ticker)
      if (parallax.enabled && particleDepths.enabled && !touchDevice) window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      if (hasTilt) window.removeEventListener('deviceorientation', onTilt)
      motionPreference.removeEventListener('change', onMotionPreference)
      app.stage.removeChild(container)
      container.destroy({ children: true })
      blurFilter.destroy()
      farTexture.destroy(true)
      nearTexture.destroy(true)
      starTexture.destroy(true)
      trailTexture.destroy(true)
    },
  }
}
