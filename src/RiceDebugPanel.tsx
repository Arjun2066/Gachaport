import { useEffect, useMemo, useState } from 'react'
import { EFFECT_CONFIG } from './effects/effectConfig'

type DebugControl = (typeof EFFECT_CONFIG.character.interactions.debug.controls)[number]
type DebugState = Record<string, { available: boolean; value: number }>

const send = (detail: Record<string, unknown>) => window.dispatchEvent(new CustomEvent('rice-debug-command', { detail }))

export default function RiceDebugPanel() {
  const config = EFFECT_CONFIG.character.interactions.debug
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<DebugState>({})
  const controls = config.controls as readonly DebugControl[]
  const groups = useMemo(() => [...new Set(controls.map(control => control.group))], [controls])

  useEffect(() => {
    if (!import.meta.env.DEV || !config.enabled) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== config.toggleKey || event.repeat) return
      const target = event.target
      if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
      event.preventDefault()
      setOpen(value => !value)
    }
    const onReady = (event: Event) => setValues((event as CustomEvent<DebugState>).detail)
    const onChange = (event: Event) => setValues((event as CustomEvent<DebugState>).detail)
    window.addEventListener('keydown', onKey)
    window.addEventListener('rice-debug-ready', onReady)
    window.addEventListener('rice-debug-values', onChange)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('rice-debug-ready', onReady)
      window.removeEventListener('rice-debug-values', onChange)
    }
  }, [config.enabled, config.toggleKey])

  if (!import.meta.env.DEV || !config.enabled || !open) return null

  return <aside className="rice-debug-panel" aria-label="Rice Live2D debug controls">
    <header><div><strong>RICE / LIVE2D DEBUG</strong><small>DEV ONLY · ` TO CLOSE</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Close Rice debug panel">×</button></header>
    <section><h2>Motion tests</h2><div className="rice-debug-motions">{['Idle', 'FlickLeft', 'FlickUp', 'Tap@Body'].map(group => <button key={group} type="button" onClick={() => send({ type: 'motion', group })}>{group}</button>)}</div></section>
    {groups.map(group => <section key={group}><h2>{group}</h2>{controls.filter(control => control.group === group).map(control => {
      const state = values[control.id]
      return <label className={`rice-debug-control ${state && !state.available ? 'unavailable' : ''}`} key={control.id}>
        <span><code>{control.id}</code><output>{state ? state.value.toFixed(2) : '—'}</output></span>
        <input type="range" min="0" max="1" step="0.01" disabled={!state?.available} value={state?.value ?? 0.5} onChange={event => {
          const value = Number(event.currentTarget.value)
          setValues(current => ({ ...current, [control.id]: { available: true, value } }))
          send({ type: 'parameter', id: control.id, value })
        }}/>
        {state && !state.available && <small>Not exposed by this model</small>}
      </label>
    })}</section>)}
    <footer><button type="button" onClick={() => send({ type: 'reset' })}>Reset parameters</button><span>Panel only exists in development builds.</span></footer>
  </aside>
}
