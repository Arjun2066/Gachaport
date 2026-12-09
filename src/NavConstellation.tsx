import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { gsap } from 'gsap'
import { EFFECT_CONFIG } from './effects/effectConfig'

type Point = { x: number; y: number }
type Box = { left: number; right: number; top: number; bottom: number; kind: 'label' | 'item' }
type NodeId = 'profile' | 'about' | 'skills' | 'contact' | 'achievements' | 'projects'

const sides: { id: 'left' | 'right'; nodes: [NodeId, NodeId, NodeId]; sign: -1 | 1 }[] = [
  { id: 'left', nodes: ['profile', 'about', 'skills'], sign: -1 },
  { id: 'right', nodes: ['contact', 'achievements', 'projects'], sign: 1 },
]
const nodeToSegments: Record<NodeId, string[]> = {
  profile: ['profile-about'], about: ['profile-about', 'about-skills'], skills: ['about-skills'],
  contact: ['contact-achievements'], achievements: ['contact-achievements', 'achievements-projects'], projects: ['achievements-projects'],
}

function cubicFor(a: Point, b: Point, sign: number, outward: number) {
  const dy = b.y - a.y
  const dx = b.x - a.x
  const c1 = { x: a.x + dx * 0.34 + sign * outward, y: a.y + dy * 0.38 }
  const c2 = { x: a.x + dx * 0.66 + sign * outward, y: b.y - dy * 0.38 }
  return { c1, c2, d: `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} C ${c1.x.toFixed(2)} ${c1.y.toFixed(2)}, ${c2.x.toFixed(2)} ${c2.y.toFixed(2)}, ${b.x.toFixed(2)} ${b.y.toFixed(2)}` }
}

function cubicAt(a: Point, b: Point, c1: Point, c2: Point, t: number): Point {
  const u = 1 - t
  return {
    x: u ** 3 * a.x + 3 * u ** 2 * t * c1.x + 3 * u * t ** 2 * c2.x + t ** 3 * b.x,
    y: u ** 3 * a.y + 3 * u ** 2 * t * c1.y + 3 * u * t ** 2 * c2.y + t ** 3 * b.y,
  }
}

function intersectsBox(path: ReturnType<typeof cubicFor>, a: Point, b: Point, box: Box) {
  for (let i = 2; i < 19; i += 1) {
    const point = cubicAt(a, b, path.c1, path.c2, i / 20)
    if (point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom) return true
  }
  return false
}

function makeCurve(side: typeof sides[number], points: Point[], boxes: Box[]) {
  let chosen = 0
  let output: ReturnType<typeof cubicFor>[] = []
  const config = EFFECT_CONFIG.navConstellation
  for (let offset = 0; offset <= config.collisionMaxNudge; offset += config.collisionNudge) {
    const curves = [cubicFor(points[0], points[1], side.sign, offset), cubicFor(points[1], points[2], side.sign, offset)]
    const hasCollision = curves.some((curve, index) => boxes.some(box => intersectsBox(curve, points[index], points[index + 1], box)))
    output = curves
    chosen = offset
    if (!hasCollision) break
  }
  return { curves: output, outward: chosen }
}

function pointOffset(element: Element | null) {
  if (!element) return 0
  const value = Number.parseFloat(String(gsap.getProperty(element, 'y')))
  return Number.isFinite(value) ? value : 0
}

export default function NavConstellation({ panelOpen, introComplete, reducedMotion }: { panelOpen: boolean; introComplete: boolean; reducedMotion: boolean }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [drawn, setDrawn] = useState(reducedMotion || introComplete)
  const [tabHidden, setTabHidden] = useState(() => document.hidden)
  const twinkleTiming = useMemo(() => Array.from({ length: EFFECT_CONFIG.navConstellation.beadCount * 2 }, (_, index) => ({
    '--bead-delay': `${(Math.random() * 3.2 + index * 0.19).toFixed(2)}s`,
    '--bead-duration': `${(1.8 + Math.random() * 2.7).toFixed(2)}s`,
  } as CSSProperties)), [])

  useEffect(() => {
    if (reducedMotion || introComplete) setDrawn(true)
  }, [introComplete, reducedMotion])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !EFFECT_CONFIG.navConstellation.enabled) return
    const onDrawn = () => setDrawn(true)
    svg.addEventListener('nav-constellation-drawn', onDrawn)
    return () => svg.removeEventListener('nav-constellation-drawn', onDrawn)
  }, [])

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !EFFECT_CONFIG.navConstellation.enabled || !drawn || reducedMotion || panelOpen) return
    const config = EFFECT_CONFIG.navConstellation
    const timelines = sides.map(side => {
      const pulses = [...svg.querySelectorAll<SVGPathElement>(`.nav-constellation-pulse[data-side="${side.id}"]`)]
      const timeline = gsap.timeline({ repeat: -1, yoyo: true, repeatDelay: 0.28, delay: side.id === 'right' ? config.rightPulseDelay : 0 })
      timeline.to(pulses, { strokeDashoffset: 0, strokeOpacity: config.pulseOpacity, duration: config.pulseSpeed, ease: 'sine.inOut', stagger: config.pulseStagger })
      return timeline
    })
    const pause = () => timelines.forEach(timeline => timeline.paused(document.hidden))
    document.addEventListener('visibilitychange', pause)
    pause()
    return () => { document.removeEventListener('visibilitychange', pause); timelines.forEach(timeline => timeline.kill()) }
  }, [drawn, panelOpen, reducedMotion])

  useLayoutEffect(() => {
    const svg = svgRef.current
    const nav = document.querySelector<HTMLElement>('.game-nav')
    if (!svg || !nav || !EFFECT_CONFIG.navConstellation.enabled) return
    const config = EFFECT_CONFIG.navConstellation
    const lootConfig = new Map<string, (typeof EFFECT_CONFIG.loot.items)[number]>(EFFECT_CONFIG.loot.items.map(item => [item.id, item]))
    const centers = new Map<NodeId, { element: HTMLElement; base: Point }>()
    let blockers: Box[] = []
    let disposed = false
    let measureFrame = 0

    const measureLayout = () => {
      if (disposed) return
      centers.clear()
      for (const side of sides) for (const id of side.nodes) {
        const item = nav.querySelector<HTMLElement>(`.item-${id}`)
        const gem = item?.querySelector<HTMLElement>('.nav-seal')
        if (!item || !gem) continue
        const rect = gem.getBoundingClientRect()
        centers.set(id, { element: item, base: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 - pointOffset(item) } })
      }
      const nextBlockers: Box[] = []
      for (const label of nav.querySelectorAll<HTMLElement>('.nav-label')) {
        const rect = label.getBoundingClientRect()
        nextBlockers.push({ left: rect.left - 8, right: rect.right + 8, top: rect.top - 8, bottom: rect.bottom + 8, kind: 'label' })
      }
      for (const item of document.querySelectorAll<HTMLElement>('.lobby-loot-item')) {
        const rect = item.getBoundingClientRect()
        const id = item.dataset.lootId
        const details = id ? lootConfig.get(id) : undefined
        const dynamicClearance = details?.type === 'floating' ? Math.max(details.bobAmplitude, details.drift) + config.collisionPadding : config.collisionPadding
        nextBlockers.push({ left: rect.left - dynamicClearance, right: rect.right + dynamicClearance, top: rect.top - dynamicClearance, bottom: rect.bottom + dynamicClearance, kind: 'item' })
      }
      blockers = nextBlockers
      svg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`)
    }

    const updatePaths = () => {
      if (disposed || panelOpen || centers.size !== 6) return
      const measuredPoints = new Map<NodeId, Point>()
      for (const [id, node] of centers) measuredPoints.set(id, { x: node.base.x, y: node.base.y + pointOffset(node.element) })
      for (const side of sides) {
        const points = side.nodes.map(id => measuredPoints.get(id)!).sort((a, b) => a.y - b.y)
        const { curves, outward } = makeCurve(side, points, blockers)
        for (let index = 0; index < 2; index += 1) {
          const segment = `${side.nodes[index]}-${side.nodes[index + 1]}`
          const group = svg.querySelector<SVGGElement>(`[data-segment="${segment}"]`)
          if (!group) continue
          const path = `${curves[index].d}`
          group.querySelectorAll<SVGPathElement>('path').forEach(element => element.setAttribute('d', path))
          group.dataset.nudged = String(outward > 0)
        }
        const beadPoints = [points[0], cubicAt(points[0], points[1], curves[0].c1, curves[0].c2, .5), points[1], cubicAt(points[1], points[2], curves[1].c1, curves[1].c2, .5), points[2]]
        svg.querySelectorAll<SVGGElement>(`.nav-constellation-beads[data-side="${side.id}"] .constellation-bead`).forEach((bead, index) => {
          const point = beadPoints[index]
          if (point) bead.setAttribute('transform', `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)})`)
        })
      }
      if (reducedMotion || introComplete) svg.querySelectorAll<SVGPathElement>('.nav-constellation-glow, .nav-constellation-base').forEach(path => path.style.strokeDashoffset = '0')
    }

    const refresh = () => {
      window.cancelAnimationFrame(measureFrame)
      measureFrame = window.requestAnimationFrame(() => { measureLayout(); updatePaths() })
    }
    const onVisibility = () => {
      if (reducedMotion || panelOpen) return
      if (document.hidden) gsap.ticker.remove(updatePaths)
      else { measureLayout(); updatePaths(); gsap.ticker.add(updatePaths) }
    }
    measureLayout()
    updatePaths()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh)
    observer?.observe(nav)
    for (const element of nav.querySelectorAll<HTMLElement>('.game-nav-item, .nav-label')) observer?.observe(element)
    const loot = document.querySelector<HTMLElement>('.lobby-loot')
    if (loot) observer?.observe(loot)
    window.addEventListener('resize', refresh, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    if (!reducedMotion && !panelOpen) gsap.ticker.add(updatePaths)
    onVisibility()

    const hoveredSegments = (node: NodeId | null) => {
      svg.dataset.hovered = node ?? ''
      svg.querySelectorAll<SVGGElement>('[data-segment]').forEach(group => {
        const visible = node ? nodeToSegments[node].includes(group.dataset.segment || '') : false
        group.dataset.highlighted = String(visible)
      })
    }
    const getNode = (target: EventTarget | null): NodeId | null => {
      const button = target instanceof Element ? target.closest<HTMLElement>('.game-nav-item') : null
      const className = button ? [...button.classList].find(name => name.startsWith('item-'))?.slice(5) : undefined
      return className && className in nodeToSegments ? className as NodeId : null
    }
    const runSurge = (node: NodeId) => {
      if (reducedMotion || panelOpen || !drawn) return
      const paths = nodeToSegments[node].flatMap(segment => [...svg.querySelectorAll<SVGPathElement>(`[data-segment="${segment}"] .nav-constellation-surge` )])
      if (!paths.length) return
      gsap.killTweensOf(paths)
      gsap.set(paths, { strokeDashoffset: 100, strokeOpacity: 0 })
      gsap.to(paths, { strokeDashoffset: -12, strokeOpacity: config.pulseOpacity, duration: config.clickSurgeDuration, ease: 'power2.out', stagger: 0.055, onComplete: () => gsap.set(paths, { strokeDashoffset: 100, strokeOpacity: 0 }) })
    }
    const onPointerOver = (event: PointerEvent) => {
      const node = getNode(event.target)
      if (node && getNode(event.relatedTarget) !== node) { hoveredSegments(node); runSurge(node) }
    }
    const onPointerOut = (event: PointerEvent) => {
      const current = getNode(event.target)
      const next = getNode(event.relatedTarget)
      if (current && current !== next) hoveredSegments(next)
    }
    const onFocusIn = (event: FocusEvent) => { const node = getNode(event.target); if (node && getNode(event.relatedTarget) !== node) { hoveredSegments(node); runSurge(node) } }
    const onFocusOut = (event: FocusEvent) => {
      const current = getNode(event.target)
      const next = getNode(event.relatedTarget)
      if (current && current !== next) hoveredSegments(next)
    }
    const onClick = (event: MouseEvent) => {
      const node = getNode(event.target)
      if (node) runSurge(node)
    }
    nav.addEventListener('pointerover', onPointerOver)
    nav.addEventListener('pointerout', onPointerOut)
    nav.addEventListener('focusin', onFocusIn)
    nav.addEventListener('focusout', onFocusOut)
    nav.addEventListener('click', onClick)

    return () => {
      disposed = true
      window.cancelAnimationFrame(measureFrame)
      gsap.ticker.remove(updatePaths)
      observer?.disconnect()
      window.removeEventListener('resize', refresh)
      document.removeEventListener('visibilitychange', onVisibility)
      nav.removeEventListener('pointerover', onPointerOver)
      nav.removeEventListener('pointerout', onPointerOut)
      nav.removeEventListener('focusin', onFocusIn)
      nav.removeEventListener('focusout', onFocusOut)
      nav.removeEventListener('click', onClick)
    }
  }, [panelOpen, reducedMotion, introComplete])

  if (!EFFECT_CONFIG.navConstellation.enabled) return null
  const config = EFFECT_CONFIG.navConstellation
  return <svg ref={svgRef} className={`nav-constellations${drawn ? ' is-drawn' : ''}${panelOpen ? ' is-panel-open' : ''}${reducedMotion ? ' is-reduced' : ''}${tabHidden ? ' is-paused' : ''}`} aria-hidden="true" focusable="false" preserveAspectRatio="none" style={{ '--constellation-gold': config.gold, '--constellation-teal': config.teal, '--constellation-width': `${config.thickness}px`, '--constellation-glow': config.glowStrength, '--constellation-blur': `${config.glowBlur}px`, '--constellation-opacity': config.lineOpacity, '--constellation-pulse-opacity': config.pulseOpacity, '--constellation-bead-size': `${config.beadSize}px` } as CSSProperties}>
    <defs>
      <linearGradient id="nav-constellation-gradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor={config.gold}/><stop offset="52%" stopColor="#e7e3bf"/><stop offset="100%" stopColor={config.teal}/></linearGradient>
      <filter id="nav-constellation-soft-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={config.glowBlur} result="blur"/><feColorMatrix in="blur" type="matrix" values="1 0 0 0 0.2 0 1 0 0 0.2 0 0 1 0 0.2 0 0 0 0.72 0"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    {sides.map(side => <g className="nav-constellation-side" data-side={side.id} key={side.id}>
      {side.nodes.slice(0, 2).map((node, index) => {
        const segment = `${node}-${side.nodes[index + 1]}`
        return <g className="nav-constellation-segment" data-segment={segment} key={segment}>
          <path className="nav-constellation-glow" data-segment={segment} pathLength="100" d="M 0 0"/>
          <path className="nav-constellation-base" data-segment={segment} pathLength="100" d="M 0 0"/>
          <path className="nav-constellation-pulse" data-side={side.id} pathLength="100" d="M 0 0"/>
          <path className="nav-constellation-surge" pathLength="100" d="M 0 0"/>
        </g>
      })}
      <g className="nav-constellation-beads" data-side={side.id}>{twinkleTiming.slice(side.id === 'left' ? 0 : config.beadCount, side.id === 'left' ? config.beadCount : config.beadCount * 2).map((style, index) => <g className="constellation-bead" key={index}><g className="constellation-twinkle" style={style}><path d="M0 -4.5 1.1 -1.1 4.5 0 1.1 1.1 0 4.5 -1.1 1.1 -4.5 0 -1.1 -1.1Z"/></g></g>)}</g>
    </g>)}
  </svg>
}
