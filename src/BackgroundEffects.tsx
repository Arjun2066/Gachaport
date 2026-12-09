import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { EFFECT_CONFIG } from './effects/effectConfig'
import SkyLayer from './effects/SkyLayer'
import type { LightingHandle } from './effects/LightingLayer'
import type { ForegroundFogHandle } from './effects/ForegroundFog'

type Props = {
  enabled: boolean
  live2dReady: boolean
  introComplete: boolean
  characterShift: number
  backgroundRef: RefObject<HTMLDivElement | null>
  lootRef?: RefObject<HTMLDivElement | null>
}

type Offset = { x: number; y: number }
const reducedMotionQuery = '(prefers-reduced-motion: reduce)'
const flickerTiming = EFFECT_CONFIG.lanterns.positions.map(() => ({ duration: 4 + Math.random() * 4, delay: -Math.random() * 6 }))
const intensity = EFFECT_CONFIG.overall.intensity

export default function BackgroundEffects({ enabled, live2dReady, introComplete, characterShift, backgroundRef, lootRef }: Props) {
  const effectLayerRef = useRef<HTMLDivElement>(null)
  const lightingCanvasRef = useRef<HTMLCanvasElement>(null)
  const lightingRef = useRef<LightingHandle | null>(null)
  const foregroundFogRef = useRef<ForegroundFogHandle | null>(null)
  const characterShiftRef = useRef(characterShift)
  const target = useRef<Offset>({ x: 0, y: 0 })
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia(reducedMotionQuery).matches)
  const [compact, setCompact] = useState(() => window.innerWidth <= 760 || (navigator.hardwareConcurrency || 8) <= 4 || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4)
  const [paused, setPaused] = useState(() => document.hidden)

  useEffect(() => {
    const query = window.matchMedia(reducedMotionQuery)
    const update = () => setReducedMotion(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const update = () => setCompact(window.innerWidth <= 760 || (navigator.hardwareConcurrency || 8) <= 4 || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4)
    window.addEventListener('resize', update, { passive: true })
    return () => window.removeEventListener('resize', update)
  }, [])

  useEffect(() => {
    const update = () => setPaused(document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  // Defer the standalone WebGL dependency until the Live2D model is ready.
  useEffect(() => {
    const canvas = lightingCanvasRef.current
    const background = backgroundRef.current
    const image = background?.querySelector('img')
    if (!canvas || !background || !image || !enabled || !live2dReady || !EFFECT_CONFIG.lighting.enabled) return
    let cancelled = false
    let dispose = () => {}
    import('./effects/LightingLayer').then(({ startLightingLayer }) => {
      if (cancelled) return
      const start = async () => {
        try {
          if (!image.complete || !image.naturalWidth) await image.decode()
          if (cancelled) return
          const lighting = startLightingLayer(canvas, image, reducedMotion)
          if (lighting) {
            lightingRef.current = lighting
            lighting.setCharacterShift(characterShiftRef.current)
            background.dataset.shaderBackground = 'true'
            dispose = () => {
              lighting.destroy()
              if (lightingRef.current === lighting) lightingRef.current = null
              background.removeAttribute('data-shader-background')
            }
          }
        } catch (error) {
          console.warn('OGL background grading is unavailable; using the CSS background fallback.', error)
        }
      }
      void start()
    }).catch(error => console.warn('OGL lighting module could not be loaded; using the CSS background fallback.', error))
    return () => { cancelled = true; dispose(); background.removeAttribute('data-shader-background') }
  }, [backgroundRef, enabled, live2dReady, reducedMotion])

  useEffect(() => {
    if (!enabled || !live2dReady || !EFFECT_CONFIG.fog.enabled || !EFFECT_CONFIG.fog.foreground.enabled) return
    let cancelled = false
    let canvas: HTMLCanvasElement | null = document.createElement('canvas')
    canvas.className = 'foreground-fog-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    const mount = backgroundRef.current?.parentElement ?? document.body
    mount.appendChild(canvas)
    import('./effects/ForegroundFog').then(({ startForegroundFog }) => {
      if (cancelled || !canvas) return
      foregroundFogRef.current = startForegroundFog(canvas, reducedMotion)
    }).catch(error => console.warn('Foreground fog could not be loaded.', error))
    return () => {
      cancelled = true
      foregroundFogRef.current?.destroy()
      foregroundFogRef.current = null
      canvas?.remove()
      canvas = null
    }
  }, [backgroundRef, enabled, live2dReady, reducedMotion])

  useEffect(() => {
    characterShiftRef.current = characterShift
    lightingRef.current?.setCharacterShift(characterShift)
  }, [characterShift])

  useEffect(() => {
    const layer = effectLayerRef.current
    const background = backgroundRef.current
    if (!layer || !background || !enabled || reducedMotion || paused) return

    const config = EFFECT_CONFIG.parallax
    let frame = 0
    let x = 0
    let y = 0
    const touchDevice = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 760
    const hasTilt = touchDevice && config.enabled && config.deviceTilt.enabled && 'ondeviceorientation' in window
    const parallaxActive = config.enabled && (!touchDevice || hasTilt)
    const pointerRange = compact ? config.maxOffset * 0.68 : config.maxOffset
    const onPointerMove = (event: PointerEvent) => {
      target.current.x = ((event.clientX / window.innerWidth) - 0.5) * -2 * pointerRange
      target.current.y = ((event.clientY / window.innerHeight) - 0.5) * -2 * pointerRange
    }
    const onPointerLeave = () => { target.current.x = 0; target.current.y = 0 }
    const onTilt = (event: DeviceOrientationEvent) => {
      if (event.gamma === null || event.beta === null) return
      target.current.x = Math.max(-1, Math.min(1, event.gamma / 35)) * config.maxOffset * config.deviceTilt.strength
      target.current.y = Math.max(-1, Math.min(1, event.beta / 45)) * config.maxOffset * config.deviceTilt.strength
    }
    const animate = (time: number) => {
      const swayX = config.enabled && config.cameraSway.enabled ? Math.sin(time * config.cameraSway.speedX) * config.cameraSway.strength : 0
      const swayY = config.enabled && config.cameraSway.enabled ? Math.cos(time * config.cameraSway.speedY) * config.cameraSway.strength * 0.42 : 0
      const destinationX = parallaxActive ? target.current.x : 0
      const destinationY = parallaxActive ? target.current.y : 0
      x += (destinationX + swayX - x) * config.easing
      y += (destinationY + swayY - y) * config.easing
      const layerOffset = (key: 'farWindows' | 'shelves' | 'floor', axis: 'x' | 'y') => config.enabled && config.layers[key].enabled ? (axis === 'x' ? x : y) * config.layers[key].depth : 0
      background.style.setProperty('--background-offset-x', `${layerOffset('shelves', 'x').toFixed(2)}px`)
      background.style.setProperty('--background-offset-y', `${layerOffset('shelves', 'y').toFixed(2)}px`)
      lootRef?.current?.style.setProperty('--loot-farWindows-x', `${layerOffset('farWindows', 'x').toFixed(2)}px`)
      lootRef?.current?.style.setProperty('--loot-farWindows-y', `${layerOffset('farWindows', 'y').toFixed(2)}px`)
      lootRef?.current?.style.setProperty('--loot-shelves-x', `${layerOffset('shelves', 'x').toFixed(2)}px`)
      lootRef?.current?.style.setProperty('--loot-shelves-y', `${layerOffset('shelves', 'y').toFixed(2)}px`)
      lootRef?.current?.style.setProperty('--loot-floor-x', `${layerOffset('floor', 'x').toFixed(2)}px`)
      lootRef?.current?.style.setProperty('--loot-floor-y', `${layerOffset('floor', 'y').toFixed(2)}px`)
      layer.style.setProperty('--far-window-offset-x', `${layerOffset('farWindows', 'x').toFixed(2)}px`)
      layer.style.setProperty('--far-window-offset-y', `${layerOffset('farWindows', 'y').toFixed(2)}px`)
      layer.style.setProperty('--mid-shelf-offset-x', `${layerOffset('shelves', 'x').toFixed(2)}px`)
      layer.style.setProperty('--mid-shelf-offset-y', `${layerOffset('shelves', 'y').toFixed(2)}px`)
      layer.style.setProperty('--floor-offset-x', `${layerOffset('floor', 'x').toFixed(2)}px`)
      layer.style.setProperty('--floor-offset-y', `${layerOffset('floor', 'y').toFixed(2)}px`)
      lightingRef.current?.setBackgroundOffset(x, y)
      foregroundFogRef.current?.setParallax(x / Math.max(window.innerWidth, 1), y / Math.max(window.innerHeight, 1))
      frame = window.requestAnimationFrame(animate)
    }

    if (parallaxActive && !touchDevice) window.addEventListener('pointermove', onPointerMove, { passive: true })
    if (parallaxActive && !touchDevice) window.addEventListener('pointerleave', onPointerLeave, { passive: true })
    if (hasTilt) window.addEventListener('deviceorientation', onTilt, { passive: true })
    frame = window.requestAnimationFrame(animate)
    return () => {
      target.current.x = 0
      target.current.y = 0
      window.cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('deviceorientation', onTilt)
      background.style.removeProperty('--background-offset-x')
      background.style.removeProperty('--background-offset-y')
      for (const name of ['--loot-farWindows-x', '--loot-farWindows-y', '--loot-shelves-x', '--loot-shelves-y', '--loot-floor-x', '--loot-floor-y']) lootRef?.current?.style.removeProperty(name)
      for (const name of ['--far-window-offset-x', '--far-window-offset-y', '--mid-shelf-offset-x', '--mid-shelf-offset-y', '--floor-offset-x', '--floor-offset-y']) layer.style.removeProperty(name)
    }
  }, [backgroundRef, compact, enabled, lootRef, paused, reducedMotion])

  return <div ref={effectLayerRef} className="background-effects" style={{
    '--lantern-opacity-base': 0.42 * intensity,
    '--lantern-opacity-low': 0.28 * intensity,
    '--lantern-opacity-mid': 0.39 * intensity,
    '--lantern-opacity-high': 0.48 * intensity,
    '--lantern-opacity-peak': 0.34 * intensity,
    '--lantern-opacity-reduced': 0.28 * intensity,
    '--lantern-opacity-mobile': 0.3 * intensity,
    '--floor-opacity-base': 0.5 * intensity,
    '--floor-opacity-low': 0.22 * intensity,
    '--floor-opacity-reduced': 0.18 * intensity,
  } as CSSProperties} data-enabled={enabled} data-reduced={reducedMotion} data-paused={paused} data-live2d-ready={live2dReady} data-intro-complete={introComplete} aria-hidden="true">
    <canvas key={`${enabled}-${reducedMotion}`} ref={lightingCanvasRef} className="ogl-lighting-canvas"/>
    {EFFECT_CONFIG.lanterns.enabled && EFFECT_CONFIG.lanterns.positions.map(({ x, y }, index) => <span key={`${x}-${y}`} className="lantern-glow" style={{ left: `${x}%`, top: `${y}%`, '--flicker-duration': `${flickerTiming[index].duration}s`, '--flicker-delay': `${flickerTiming[index].delay}s`, '--lantern-color': EFFECT_CONFIG.lanterns.color } as CSSProperties}/>) }
    {EFFECT_CONFIG.floor.enabled && <span className="floor-breath" style={{ '--floor-color': EFFECT_CONFIG.floor.color } as CSSProperties}/>}
    <div className="far-window-effects"><SkyLayer enabled={enabled && EFFECT_CONFIG.sky.enabled} reducedMotion={reducedMotion} paused={paused}/></div>
  </div>
}
