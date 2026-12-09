import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { EFFECT_CONFIG } from './effects/effectConfig'

type Props = {
  progress: number
  reducedMotion: boolean
  waitingOnSkip: boolean
  ready: boolean
  closing: boolean
  onSkip: () => void
}

export default function WarpReveal({ progress, reducedMotion, waitingOnSkip, ready, closing, onSkip }: Props) {
  const [showStillLoading, setShowStillLoading] = useState(false)
  const [tabHidden, setTabHidden] = useState(() => document.hidden)
  const stars = useMemo(() => Array.from({ length: EFFECT_CONFIG.warpReveal.starCount }, (_, index) => ({
    '--star-x': `${(index * 47.17 + 3) % 100}%`,
    '--star-y': `${(index * 31.73 + 5) % 100}%`,
    '--star-size': `${index % 13 === 0 ? 2 : 1}px`,
    '--star-delay': `${(index * 0.41) % 7}s`,
    '--star-duration': `${4 + (index % 7)}s`,
  } as CSSProperties)), [])

  useEffect(() => {
    const timer = window.setTimeout(() => setShowStillLoading(true), EFFECT_CONFIG.warpReveal.stillLoadingMs)
    return () => window.clearTimeout(timer)
  }, [])
  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  return <section className={`warp-overlay${reducedMotion ? ' warp-reduced' : ''}${ready ? ' warp-ready' : ''}${closing ? ' warp-closing' : ''}${tabHidden ? ' warp-paused' : ''}`} style={{ '--warp-close-duration': `${EFFECT_CONFIG.warpReveal.skipFadeMs}ms`, '--warp-accent': EFFECT_CONFIG.warpReveal.progressColor } as CSSProperties} aria-label="Loading portfolio" aria-modal="true" role="dialog">
    <div className="warp-stars" aria-hidden="true">{stars.map((style, index) => <i key={index} style={style}/>)}</div>
    {!reducedMotion && <div className="warp-nebula" aria-hidden="true"/>}
    <div className="warp-content">
      <p className="warp-kicker">PERSONAL DEVELOPER ARCHIVE</p>
      <h1>My Gacha Portfolio<span aria-hidden="true">&gt;</span></h1>
      <p className="warp-status">{waitingOnSkip ? 'PREPARING LOBBY' : 'ESTABLISHING CONNECTION'}</p>
      <div className="warp-progress-track" role="progressbar" aria-label="Loading portfolio assets" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
        <span style={{ transform: `scaleX(${Math.max(0, Math.min(100, progress)) / 100})` }}/>
      </div>
      <div className="warp-progress-meta"><span>{waitingOnSkip ? 'CHARACTER / ENVIRONMENT' : 'ARCHIVE SYNCHRONIZATION'}</span><b>{progress}%</b></div>
      {showStillLoading && progress < 100 && <p className="warp-loading-note">Still loading...</p>}
    </div>
    <button className="warp-skip" type="button" onClick={onSkip} disabled={waitingOnSkip}>{waitingOnSkip ? 'PREPARING…' : 'SKIP'}<span aria-hidden="true">↗</span></button>
  </section>
}
