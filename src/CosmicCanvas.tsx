import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { EFFECT_CONFIG } from './effects/effectConfig'

const cosmic = EFFECT_CONFIG.cosmicParticles
const parallax = EFFECT_CONFIG.parallax

function AmbientParticles({ motionEnabled }: { motionEnabled: boolean }) {
  const motes = useRef<THREE.Points>(null)
  const drift = useRef({ x: 0, y: 0 })
  const geometry = useMemo(() => {
    const positions = new Float32Array(cosmic.count * 3)
    for (let i = 0; i < cosmic.count; i++) {
      positions[i * 3] = (Math.random() - .5) * 17
      positions[i * 3 + 1] = Math.random() * 8 + .3
      positions[i * 3 + 2] = Math.random() * 8 - 4.5
    }
    const particleGeometry = new THREE.BufferGeometry()
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return particleGeometry
  }, [])

  useFrame(({ clock, pointer, viewport }) => {
    if (!motionEnabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !motes.current) return
    const points = motes.current
    const animation = cosmic.motion
    const parallaxOn = parallax.enabled && parallax.layers.particles.enabled && animation.enabled
    const depth = parallaxOn ? parallax.layers.particles.farDepth : 0
    const pxToWorldX = viewport.width / Math.max(window.innerWidth, 1)
    const pxToWorldY = viewport.height / Math.max(window.innerHeight, 1)
    const targetX = parallaxOn ? -pointer.x * parallax.maxOffset * depth * pxToWorldX : 0
    const targetY = parallaxOn ? -pointer.y * parallax.maxOffset * depth * pxToWorldY : 0
    drift.current.x += (targetX - drift.current.x) * parallax.easing
    drift.current.y += (targetY - drift.current.y) * parallax.easing
    points.position.set(drift.current.x, drift.current.y, 0)
    points.rotation.y = (parallaxOn ? pointer.x * animation.parallaxRotation : 0) + Math.sin(clock.elapsedTime * animation.swaySpeed) * animation.swayStrength
    const positions = points.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i) + animation.riseSpeed + (i % 4) * animation.riseVariation
      positions.setY(i, y > 8.4 ? .3 : y)
    }
    positions.needsUpdate = true
  })

  return <points ref={motes} geometry={geometry} renderOrder={2}>
    <pointsMaterial color={cosmic.color} size={cosmic.size} transparent opacity={cosmic.opacity * EFFECT_CONFIG.overall.intensity} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} />
  </points>
}

function PauseWhenHidden() {
  const setFrameloop = useThree(state => state.setFrameloop)
  useEffect(() => {
    const update = () => setFrameloop(document.hidden ? 'never' : 'always')
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [setFrameloop])
  return null
}

export default function CosmicCanvas({ effects = true }: { effects?: boolean }) {
  return <div className="cosmic-canvas" aria-hidden="true">
    <Canvas camera={{ position: [0, 5.2, 15], fov: 43 }} onCreated={({ camera, gl }) => { gl.setClearColor(0x000000, 0); camera.lookAt(0, 1.35, 0) }} dpr={[1, 1.25]} gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}>
      <PauseWhenHidden />
      {cosmic.enabled && <AmbientParticles motionEnabled={effects} />}
      {effects && cosmic.enabled && cosmic.bloom.enabled && <EffectComposer multisampling={0}><Bloom intensity={cosmic.bloom.intensity} luminanceThreshold={cosmic.bloom.threshold} luminanceSmoothing={cosmic.bloom.smoothing} mipmapBlur /></EffectComposer>}
    </Canvas>
  </div>
}
