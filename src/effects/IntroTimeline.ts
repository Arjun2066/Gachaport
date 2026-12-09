import { gsap } from 'gsap'
import { EFFECT_CONFIG } from './effectConfig'

/** Staggered arrival sequence for the archive scene; returns a full GSAP cleanup. */
export function playIntroTimeline(root: HTMLElement, onComplete: () => void) {
  const config = EFFECT_CONFIG.intro
  if (!config.enabled) {
    root.classList.remove('is-intro')
    onComplete()
    return () => {}
  }
  let timeline: gsap.core.Timeline | undefined
  const context = gsap.context(() => {
    timeline = gsap.timeline({
      defaults: { ease: 'power2.out' },
      onComplete: () => {
        root.classList.remove('is-intro')
        onComplete()
      },
    })
    const targets = (selector: string) => Array.from(root.querySelectorAll(selector))
    const addFromTo = (selector: string, from: gsap.TweenVars, to: gsap.TweenVars, position?: string | number) => {
      const matches = targets(selector)
      if (matches.length) timeline?.fromTo(matches, from, to, position)
    }
    const addTo = (selector: string, vars: gsap.TweenVars, position?: string | number) => {
      const matches = targets(selector)
      if (matches.length) timeline?.to(matches, vars, position)
    }

    addTo('.intro-curtain', { autoAlpha: 0, duration: config.curtainFade, ease: 'power2.inOut' })
    addFromTo('.lantern-glow', { opacity: config.lanternStartOpacity, scale: config.lanternStartScale }, { opacity: config.lanternEndOpacity, scale: 1, duration: config.lanternDuration, stagger: config.lanternStagger, clearProps: 'transform,opacity' })
    addFromTo('.live2d-layer', { opacity: config.characterStartOpacity, y: config.characterY }, { opacity: config.characterEndOpacity, y: 0, duration: config.characterDuration, clearProps: 'transform,opacity' }, `-=${config.characterOverlap}`)
    addFromTo('.lobby-character-meta', { opacity: 0, y: config.metaY }, { opacity: 1, y: 0, duration: config.textDuration, clearProps: 'transform,opacity' }, `-=${config.metaOverlap}`)
    addFromTo('.lobby-character-meta h1', { opacity: 0, filter: `blur(${config.textBlur}px)` }, { opacity: 1, filter: 'blur(0px)', duration: config.textDuration, clearProps: 'filter,opacity' }, `-=${config.textOverlap}`)
    addFromTo('.lobby-topbar > *', { opacity: config.topbarStartOpacity, y: config.topbarY }, { opacity: 1, y: 0, duration: config.topbarDuration, stagger: config.uiStagger, clearProps: 'transform,opacity' }, `-=${config.topbarOverlap}`)
    addFromTo('.game-nav-item', { opacity: config.navStartOpacity, y: config.navY }, { opacity: 1, y: 0, duration: config.uiDuration, stagger: config.uiStagger, clearProps: 'transform,opacity' }, `-=${config.navOverlap}`)
    addFromTo('.nav-gem-wrap', { opacity: 0, y: config.navGemDropY, scale: config.navGemDropScale }, { opacity: 1, y: 0, scale: 1, duration: config.navGemDropDuration, stagger: config.navGemDropStagger, ease: 'back.out(1.15)', clearProps: 'transform,opacity' }, `-=${config.navGemDropOverlap}`)
    addFromTo('.nav-gem-flare', { opacity: 0, scale: 0.48 }, { opacity: 0.82, scale: 1.16, duration: config.navGemFlareDuration, stagger: config.navGemDropStagger, repeat: 1, yoyo: true, clearProps: 'transform,opacity' }, '<')
    if (EFFECT_CONFIG.navConstellation.enabled) {
      const constellation = EFFECT_CONFIG.navConstellation
      addTo('.nav-constellation-glow, .nav-constellation-base', {
        strokeDashoffset: 0,
        duration: constellation.drawDuration,
        ease: 'power1.out',
        stagger: constellation.drawStagger,
        onComplete: () => document.querySelector('.nav-constellations')?.dispatchEvent(new Event('nav-constellation-drawn')),
      })
      addFromTo('.nav-constellation-segment', { opacity: 0 }, { opacity: 1, duration: constellation.drawDuration, stagger: constellation.drawStagger }, '<')
    }
    addFromTo('.lobby-loot-item[data-loot-type="floating"] .loot-intro-rise', { opacity: 0, y: config.lootRiseY }, { opacity: 1, y: 0, duration: config.lootRiseDuration, stagger: config.lootRiseStagger, clearProps: 'transform,opacity' }, `-=${config.lootRiseOverlap}`)
    addFromTo('.lobby-loot-item[data-loot-type="floating"] .loot-intro-flare', { opacity: 0, scale: 0.42 }, { opacity: 0.7, scale: 1.18, duration: config.lootFlareDuration, stagger: config.lootRiseStagger, repeat: 1, yoyo: true, clearProps: 'transform,opacity' }, '<')
    addFromTo('.game-nav-item .nav-label', { opacity: 0, filter: `blur(${config.textBlur}px)` }, { opacity: config.labelEndOpacity, filter: 'blur(0px)', duration: config.labelDuration, stagger: config.labelStagger, clearProps: 'filter,opacity' }, `-=${config.labelOverlap}`)
  }, root)
  const onVisibility = () => timeline?.paused(document.hidden)
  document.addEventListener('visibilitychange', onVisibility)
  onVisibility()
  return () => { document.removeEventListener('visibilitychange', onVisibility); context.revert() }
}

/** Subtle idle float, only active in the clean lobby. */
export function startLobbyIdleMotion(root: HTMLElement) {
  const animations: gsap.core.Animation[] = []
  const navItems = Array.from(root.querySelectorAll('.game-nav-item'))
  const context = gsap.context(() => {
    if (EFFECT_CONFIG.ui.navFloat && navItems.length) animations.push(gsap.to(navItems, { y: -EFFECT_CONFIG.ui.navFloatDistance, duration: EFFECT_CONFIG.ui.navFloatDuration, ease: 'sine.inOut', repeat: -1, yoyo: true, stagger: { each: EFFECT_CONFIG.ui.navFloatStagger, from: 'random' } }))
  }, root)
  const onVisibility = () => animations.forEach(animation => animation.paused(document.hidden))
  document.addEventListener('visibilitychange', onVisibility)
  onVisibility()
  return () => { document.removeEventListener('visibilitychange', onVisibility); context.revert() }
}
