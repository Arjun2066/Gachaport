import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { gsap } from 'gsap'
import { EFFECT_CONFIG } from './effectConfig'

type Props = { enabled: boolean; reducedMotion: boolean; paused: boolean }

/** Sequenced shooting-star accent, kept independent from the GLSL sky specks. */
export default function SkyLayer({ enabled, reducedMotion, paused }: Props) {
  const starRef = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(false)
  const [position, setPosition] = useState({ left: 38, top: 14 })
  const config = EFFECT_CONFIG.sky
  const shootingStars = config.shootingStars

  useEffect(() => {
    if (!enabled || !shootingStars.enabled || reducedMotion || paused || visible) return
    const delay = shootingStars.minDelay + Math.random() * (shootingStars.maxDelay - shootingStars.minDelay)
    const call = gsap.delayedCall(delay / 1000, () => {
      const area = shootingStars.areas[Math.floor(Math.random() * shootingStars.areas.length)]
      setPosition({ left: area.x + (Math.random() - 0.5) * area.width, top: area.y + (Math.random() - 0.5) * area.height })
      setVisible(true)
    })
    return () => { call.kill() }
  }, [enabled, paused, reducedMotion, shootingStars, visible])

  useEffect(() => {
    if (!visible || !starRef.current || paused) return
    const context = gsap.context(() => {
      gsap.fromTo(starRef.current, { x: 0, scaleX: 0.2, autoAlpha: 0 }, {
        x: shootingStars.distance,
        scaleX: 1,
        autoAlpha: 0.92 * EFFECT_CONFIG.overall.intensity,
        duration: shootingStars.duration,
        ease: 'power1.out',
        onComplete: () => setVisible(false),
      })
    })
    return () => context.revert()
  }, [paused, shootingStars, visible])

  if (!visible || !enabled || reducedMotion || !shootingStars.enabled) return null
  return <span ref={starRef} className="shooting-star" style={{ left: `${position.left}%`, top: `${position.top}%`, '--star-color': config.starColor, '--shooting-angle': shootingStars.angle } as CSSProperties} aria-hidden="true"/>
}
