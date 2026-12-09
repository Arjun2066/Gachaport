import { Fragment, forwardRef, lazy, Suspense, useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type FocusEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import * as Dialog from '@radix-ui/react-dialog'
import { BookOpen, Code2, Github, Globe2, IdCard, Mail, Orbit, Settings2, Trophy, UserRound, X } from 'lucide-react'
import BackgroundEffects from './BackgroundEffects'
import NavConstellation from './NavConstellation'
import WarpReveal from './WarpReveal'
import { preloadLobbyAssets } from './effects/preloadLobbyAssets'
import { EFFECT_CONFIG } from './effects/effectConfig'
import { publicAsset } from './publicAsset'
import RiceChat from './chat/RiceChat'
import resonatorProfile from '../assets/characters/Resonator_Roccia.webp'
import resonatorAbout from '../assets/characters/Resonator_Qiuyuan.webp'
import resonatorSkills from '../assets/characters/Resonator_Mornye.webp'
import resonatorProjects from '../assets/characters/Resonator_Lingyang.webp'
import resonatorAchievements from '../assets/characters/Resonator_Jiyan.webp'
import resonatorContact from '../assets/characters/Resonator_Jianxin.webp'
import portrait320 from '../assets/characters/arjun-portrait-320.webp'
import portrait640 from '../assets/characters/arjun-portrait-640.webp'
import baizhiAvatar from '../assets/characters/Baizhi_Sticker_Slice_of_Life_01_08.webp'

const CosmicCanvas = lazy(() => import('./CosmicCanvas'))
const RiceCharacter = lazy(() => import('./RiceCharacter'))
const RiceDebugPanel = import.meta.env.DEV ? lazy(() => import('./RiceDebugPanel')) : null
type Screen = 'profile' | 'about' | 'skills' | 'projects' | 'achievements' | 'contact'
type RiceControlValues = { magicEffects: boolean; gestures: boolean; idleSurprises: boolean }
type RiceControls = RiceControlValues & { calmMode: boolean; beforeCalm: RiceControlValues | null }
const readRiceControls = (): RiceControls => {
  const config = EFFECT_CONFIG.character.settings
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const defaults = { ...config.defaults, magicEffects: reduced ? config.reducedMotionDefaults.magicEffects : config.defaults.magicEffects, idleSurprises: reduced ? config.reducedMotionDefaults.idleSurprises : config.defaults.idleSurprises }
  const validControls = (value: unknown): RiceControlValues | null => {
    if (!value || typeof value !== 'object') return null
    const candidate = value as Record<string, unknown>
    return typeof candidate.magicEffects === 'boolean' && typeof candidate.gestures === 'boolean' && typeof candidate.idleSurprises === 'boolean'
      ? { magicEffects: candidate.magicEffects, gestures: candidate.gestures, idleSurprises: candidate.idleSurprises }
      : null
  }
  try {
    const stored = localStorage.getItem(config.storageKey)
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<RiceControls>
      const calmMode = parsed.calmMode === true
      const individual = validControls(parsed)
      const beforeCalm = validControls(parsed.beforeCalm)
      if (calmMode) return { magicEffects: false, gestures: false, idleSurprises: false, calmMode: true, beforeCalm: beforeCalm ?? individual ?? defaults }
      return { ...(individual ?? defaults), calmMode: false, beforeCalm: null }
    }
  } catch { /* Use in-memory defaults when storage is blocked or malformed. */ }
  return { ...defaults, calmMode: false, beforeCalm: null }
}
type LoadGate = { promise: Promise<void>; resolve: () => void }
const createLoadGate = (): LoadGate => {
  let resolve = () => {}
  const promise = new Promise<void>(done => { resolve = done })
  return { promise, resolve }
}
const waitWhileVisible = (durationMs: number) => new Promise<void>(resolve => {
  let remaining = durationMs
  let startedAt = 0
  let timer = 0
  const finish = () => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    resolve()
  }
  const resume = () => {
    if (document.hidden) return
    startedAt = performance.now()
    timer = window.setTimeout(finish, remaining)
  }
  const onVisibilityChange = () => {
    if (document.hidden) {
      window.clearTimeout(timer)
      remaining = Math.max(0, remaining - (performance.now() - startedAt))
    } else resume()
  }
  document.addEventListener('visibilitychange', onVisibilityChange)
  if (durationMs <= 0) finish()
  else resume()
})
const screens: { id: Screen; label: string; icon: typeof UserRound }[] = [
  { id: 'profile', label: 'Profile', icon: IdCard }, { id: 'about', label: 'About', icon: BookOpen },
  { id: 'skills', label: 'Skills', icon: Orbit }, { id: 'projects', label: 'Projects', icon: Code2 },
  { id: 'achievements', label: 'Achievements', icon: Trophy }, { id: 'contact', label: 'Contact', icon: Mail },
]
const sectionResonators: Record<Screen, { src: string; tone: string }> = {
  profile: { src: resonatorProfile, tone: '#d7a0d5' },
  about: { src: resonatorAbout, tone: '#9eb6a8' },
  skills: { src: resonatorSkills, tone: '#a7b8ef' },
  projects: { src: resonatorProjects, tone: '#e3b08c' },
  achievements: { src: resonatorAchievements, tone: '#78a9c7' },
  contact: { src: resonatorContact, tone: '#8fcbb4' },
}
const creditsSparkles = Array.from({ length: EFFECT_CONFIG.creditsIcon.sparkleCount }, () => ({
  '--credit-spark-x': `${30 + Math.random() * 40}%`,
  '--credit-spark-y': `${28 + Math.random() * 44}%`,
  '--credit-spark-delay': `${Math.random() * EFFECT_CONFIG.creditsIcon.sparkleDelayMax}s`,
} as CSSProperties))
const CreditsEntry = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(function CreditsEntry({ onClick, className = '', ...buttonProps }, ref) {
  const config = EFFECT_CONFIG.creditsIcon
  return <button {...buttonProps} ref={ref} type="button" className={`credits-entry ${className}`} aria-label="Open Credits" title="Credits" onClick={onClick}>
    <span className="credits-art-wrap" aria-hidden="true">
      <img className="credits-art" src={config.source96} srcSet={`${config.source96} 1x, ${config.source192} 2x`} alt="" draggable={false}/>
      <span className="credits-sweep"/>
      <span className="credits-sparkles">{creditsSparkles.map((style, i) => <i className="credits-twinkle" key={i} style={style}/>)}</span>
      <span className="credits-ripple"/><span className="credits-burst"><i/><i/><i/><i/></span>
    </span>
    <span className="credits-entry-label">Credits</span>
  </button>
})
function SettingsSwitch({ id, label, description, checked, disabled = false, onChange }: { id: string; label: string; description: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return <div className="settings-switch-row">
    <div className="settings-switch-copy"><strong id={`${id}-label`}>{label}</strong><small id={`${id}-description`}>{description}</small></div>
    <button type="button" className="settings-switch" role="switch" aria-checked={checked} aria-labelledby={`${id}-label`} aria-describedby={`${id}-description`} disabled={disabled} onClick={() => onChange(!checked)}><span/></button>
  </div>
}
const navSparkleStyles = Object.fromEntries(screens.map(({ id }) => [id, Array.from({ length: EFFECT_CONFIG.ui.navGemSparkleCount }, () => ({
  '--gem-spark-x': `${20 + Math.random() * 60}%`,
  '--gem-spark-y': `${20 + Math.random() * 60}%`,
  '--gem-spark-delay': `${Math.random() * EFFECT_CONFIG.ui.navGemSparkleDelayMax}s`,
} as CSSProperties))])) as Record<Screen, CSSProperties[]>
const projects = [
  { name: 'LocAI', type: 'LOCAL-FIRST AI · IN DEVELOPMENT', status: 'EARLY DEVELOPMENT', summary: 'A browser-based AI research workspace designed for private document libraries, semantic search, and evidence-grounded answers. The README describes this as an early-stage project.', tags: ['TypeScript', 'React', 'Vite', 'WebLLM', 'IndexedDB'], stackNote: 'ROADMAP STACK FROM PROJECT README', repo: 'https://github.com/Arjun2066/LocAI' },
  { name: 'FloodGuard AI', type: 'HACKATHON · TEAM OF FOUR', status: 'TEAM PROJECT', summary: 'An AI flood prediction and early-warning concept focused on local risk maps and safer evacuation routes.', tags: ['JavaScript', 'Python', 'CSS', 'HTML'], stackNote: 'LANGUAGES REPORTED BY GITHUB', repo: 'https://github.com/Arjun2066/Innohack_hackathon' },
  { name: 'TeamBrain', type: 'AGENT COORDINATION · MCP', status: 'PUBLIC REPOSITORY', summary: 'A shared MCP server for a team of AI agents, keeping API contracts, design decisions, messages, and work status in one place.', tags: ['Python', 'MCP'], stackNote: 'LANGUAGE AND ARCHITECTURE FROM REPOSITORY', repo: 'https://github.com/Arjun2066/TEAMBrain' },
  { name: 'Sabagents', type: 'MULTI-AGENT COLLABORATION', status: 'PUBLIC REPOSITORY', summary: 'A collaborative environment for connecting AI coding agents and sharing project context across a team.', tags: ['JavaScript'], stackNote: 'LANGUAGE REPORTED BY GITHUB', repo: 'https://github.com/Arjun2066/Sabagents' },
]
const skills = {
  Languages: ['C', 'C++', 'Python', 'Java', 'Rust · learning'],
  Frontend: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Tailwind CSS', 'Bootstrap'],
  'Backend + data': ['Node.js · learning', 'Express · learning', 'MySQL', 'MongoDB', 'Firebase'],
  Tools: ['Git', 'GitHub', 'Windows', 'VS Code'],
}
const records = [
  { date: '10 DEC 2026', state: 'MERGED', title: 'Neo.mjs · Data Pipeline Comparison Export', note: 'Added JSON comparison report downloads with worker performance metadata, stage timings, and heartbeat metrics. Extended Playwright E2E coverage for successful downloads and failed-run preservation. Tech: JavaScript · Neo.mjs · Playwright. PR #23641.', href: 'https://github.com/neomjs/neo/pull/23641', linkText: 'View Pull Request' },
  { date: '06 DEC 2026', state: 'MERGED', title: 'unslop-anything · Animate.css Entrance Detection', note: 'Extended the entrance-everywhere rule to detect repeated directional entrance animations from Animate.css v3 and v4, including WOW.js. Tech: JavaScript · Node.js · Regex. Issue #790 · PR #816.', href: 'https://github.com/erkamyaman/unslop-anything/pull/816', linkText: 'View Pull Request' },
  { date: '02 DEC 2026', state: 'OPEN', title: 'Open-Agents · Copy system prompt button', note: 'Clipboard action, accessible label, and copied feedback.', href: 'https://github.com/DivyashreeR008/Open-Agents/pull/2715' },
  { date: '01 DEC 2026', state: 'OPEN', title: 'SkillHawk · MC-012 community tip', note: 'Added SKILL.md trust-boundary guidance.', href: 'https://github.com/Berserk-hub150/skillhawk/pull/298' },
  { date: '30 NOV 2026', state: 'MERGED', title: 'Claude Bulkhead · Kilo Code tracking', note: 'Added Kilo Code CLI detection to agent tracking.', href: 'https://github.com/dooly6276/claude-bulkhead/pull/26' },
  { date: '30 NOV 2026', state: 'OPEN', title: 'Productivity · API input validation', note: 'Validation for daily records and goal-management routes.', href: 'https://github.com/CopperFlame14/productivity/pull/9' },
  { date: '28 NOV 2026', state: 'MERGED', title: 'First Contributions · contributor record', note: 'Added Arjun Verma to the public contributors list.', href: 'https://github.com/firstcontributions/first-contributions/pull/129187' },
]

function Panel({ screen, setScreen }: { screen: Screen; setScreen: (s: Screen) => void }) {
  const [skill, setSkill] = useState<keyof typeof skills>('Languages')
  const [project, setProject] = useState(0)
  switch (screen) {
    case 'profile': return <><p className="eyebrow">PLAYER PROFILE / 001</p><h1>Arjun<br/><em>Verma</em></h1><p className="role">COMPUTER SCIENCE · WEB DEVELOPER</p><p className="lead">A second-year CSE student building real-world web applications and progressing in DSA and web development.</p><div className="chips"><span>FRONTEND</span><span>DATABASES</span><span>BACKEND · LEARNING</span></div><div className="stat-row"><div><b>25</b><small>PUBLIC REPOS</small></div><div><b>14</b><small>FOLLOWERS</small></div><div><b>JUL ’25</b><small>ON GITHUB SINCE</small></div></div><button className="primary-action" onClick={() => setScreen('projects')}>ENTER PROJECT ARCHIVE <span>↗</span></button></>
    case 'about': return <><p className="eyebrow">ORIGIN LOG / 01</p><h2>A builder in<br/><em>progress.</em></h2><p className="lead">“Computer Science student who loves building real-world web applications.”</p><p>Your GitHub profile describes a frontend developer with database experience who is learning backend development. You’re interested in clean code, scalable systems, and APIs.</p><p>Outside the stack, you’re progressing in data structures and algorithms and exploring how software can solve practical problems.</p><div className="fact-line"><span>ACADEMIC TRACK</span><b>SECOND-YEAR CSE</b></div><div className="fact-line"><span>FOCUS</span><b>DSA · WEB DEVELOPMENT</b></div></>
    case 'skills': return <><p className="eyebrow">TECH LOADOUT / SELF-REPORTED</p><h2>Skills &amp;<br/><em>systems.</em></h2><div className="skill-tabs">{Object.keys(skills).map((key) => <button key={key} className={skill === key ? 'active' : ''} onClick={() => setSkill(key as keyof typeof skills)}>{key}</button>)}</div><div className="skill-grid">{skills[skill].map((x) => <span key={x}>{x}</span>)}</div><p className="subtle">No proficiency scores added. Rust and the backend tools are marked as learning based on your public profile.</p></>
    case 'projects': { const item = projects[project]; return <><p className="eyebrow">PROJECT ARCHIVE / {String(project + 1).padStart(2, '0')}—04</p><h2>Choose a<br/><em>mission.</em></h2><div className="project-tabs" role="tablist" aria-label="Projects">{projects.map((p, i) => <button role="tab" aria-selected={i === project} className={i === project ? 'active' : ''} key={p.name} onClick={() => setProject(i)}>{p.name}</button>)}</div><AnimatePresence mode="wait"><motion.article key={item.name} className="project-detail" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: .24 }}><p className="eyebrow">{item.type}</p><h3>{item.name}</h3><span className="status">{item.status}</span><p>{item.summary}</p><small className="subtle">{item.stackNote}</small><div className="chips">{item.tags.map(t => <span key={t}>{t}</span>)}</div><a className="primary-action link-action" href={item.repo} target="_blank" rel="noreferrer">OPEN GITHUB REPOSITORY <span>↗</span></a></motion.article></AnimatePresence></> }
    case 'achievements': return <><p className="eyebrow">FIELD RECORDS / OPEN SOURCE</p><h2>Signals from<br/><em>the field.</em></h2><div className="record-list">{records.map((r) => <a href={r.href} key={r.href} target="_blank" rel="noreferrer" className="record"><small>{r.date} · {r.state}</small><b>{r.title}</b><span>{r.note}</span>{'linkText' in r && <span className="record-link-text">{r.linkText} ↗</span>}<i>↗</i></a>)}</div></>
    case 'contact': return <><p className="eyebrow">TRANSMISSION / CHANNEL OPEN</p><h2>Let’s build<br/><em>what’s next.</em></h2><p className="lead">Your public profile links to your portfolio site. Reach out or explore the source work there.</p><a className="primary-action link-action" href="https://github.com/Arjun2066" target="_blank" rel="noreferrer"><Github size={17}/> GITHUB PROFILE <span>↗</span></a><a className="secondary-action" href="https://arjun2066.github.io/WEB_PROJECT/" target="_blank" rel="noreferrer"><Globe2 size={17}/> PERSONAL PORTFOLIO <span>↗</span></a><a className="secondary-action" href="https://leetcode.com/u/arjunverma07/" target="_blank" rel="noreferrer"><Code2 size={17}/> LEETCODE <span>↗</span></a><p className="subtle">No public email is listed on GitHub.</p></>
  }
}

function App() {
  const warpConfig = EFFECT_CONFIG.warpReveal
  const [warpVisible, setWarpVisible] = useState(() => {
    if (!warpConfig.enabled) return false
    try { return warpConfig.alwaysPlay || sessionStorage.getItem(warpConfig.sessionKey) !== 'played' } catch { return true }
  })
  const [warpReady, setWarpReady] = useState(false)
  const [warpClosing, setWarpClosing] = useState(false)
  const [waitingOnSkip, setWaitingOnSkip] = useState(false)
  const [lobbyActive, setLobbyActive] = useState(false)
  const [staticProgress, setStaticProgress] = useState(0)
  const [staticReady, setStaticReady] = useState(false)
  const [riceSettled, setRiceSettled] = useState(false)
  const [riceFailed, setRiceFailed] = useState(false)
  const loadGates = useRef<{ rice: LoadGate; background: LoadGate } | null>(null)
  if (!loadGates.current) loadGates.current = { rice: createLoadGate(), background: createLoadGate() }
  const revealStarted = useRef(false)
  const skipStarted = useRef(false)
  const loadStartedAt = useRef(performance.now())
  const [screen, setScreen] = useState<Screen | null>(null)
  const [riceControls, setRiceControls] = useState<RiceControls>(readRiceControls)
  const [activeRelic, setActiveRelic] = useState<string | null>(null)
  const [pinnedRelic, setPinnedRelic] = useState<string | null>(null)
  const touchPrimedRelic = useRef<string | null>(null)
  const [creditsOpen, setCreditsOpen] = useState(false)
  const [effects, setEffects] = useState(true)
  const [pokeSignal, setPokeSignal] = useState(0)
  const [chatOpenSignal, setChatOpenSignal] = useState(0)
  const [riceHovered, setRiceHovered] = useState(false)
  const [live2dReady, setLive2dReady] = useState(false)
  const [glanceTarget, setGlanceTarget] = useState<{ x: number; y: number } | null>(null)
  const [greetingText, setGreetingText] = useState<string | null>(null)
  const [tabHidden, setTabHidden] = useState(() => document.hidden)
  const greetingTimer = useRef<number | null>(null)
  const [introComplete, setIntroComplete] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const intro = useRef<HTMLDivElement>(null)
  const backgroundRef = useRef<HTMLDivElement>(null)
  const lootLayerRef = useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()
  const showWarp = warpVisible && warpConfig.enabled
  const panelSide = screen === null ? null : ['profile', 'about', 'skills'].includes(screen) ? 'left' : 'right'
  const characterShift = panelSide === 'left' ? 0.18 : panelSide === 'right' ? -0.18 : 0
  const updateRiceControl = (key: keyof RiceControlValues | 'calmMode', checked: boolean) => setRiceControls(previous => {
    if (key === 'calmMode') {
      if (checked) return { magicEffects: false, gestures: false, idleSurprises: false, calmMode: true, beforeCalm: { magicEffects: previous.magicEffects, gestures: previous.gestures, idleSurprises: previous.idleSurprises } }
      return { ...(previous.beforeCalm ?? EFFECT_CONFIG.character.settings.defaults), calmMode: false, beforeCalm: null }
    }
    return { ...previous, [key]: checked }
  })
  useEffect(() => {
    try { localStorage.setItem(EFFECT_CONFIG.character.settings.storageKey, JSON.stringify(riceControls)) } catch { /* Settings remain active for this page session. */ }
  }, [riceControls])
  useEffect(() => {
    const closeOnKeysAndOutside = (event: KeyboardEvent | PointerEvent) => {
      if (event instanceof KeyboardEvent && event.key === 'Escape' && EFFECT_CONFIG.loot.relics.closeOnEscape) {
        setActiveRelic(null); setPinnedRelic(null); touchPrimedRelic.current = null
      }
      if (event instanceof PointerEvent && EFFECT_CONFIG.loot.relics.closeOnOutsideTap && event.target instanceof Element && !event.target.closest('.loot-relic, .loot-relic-card')) {
        setActiveRelic(null); setPinnedRelic(null); touchPrimedRelic.current = null
      }
    }
    document.addEventListener('keydown', closeOnKeysAndOutside)
    document.addEventListener('pointerdown', closeOnKeysAndOutside)
    return () => { document.removeEventListener('keydown', closeOnKeysAndOutside); document.removeEventListener('pointerdown', closeOnKeysAndOutside) }
  }, [])
  useEffect(() => {
    if (screen !== null) { setActiveRelic(null); setPinnedRelic(null); touchPrimedRelic.current = null }
  }, [screen])
  useEffect(() => () => { if (greetingTimer.current !== null) window.clearTimeout(greetingTimer.current) }, [])
  useEffect(() => {
    let cancelled = false
    void preloadLobbyAssets(progress => { if (!cancelled) setStaticProgress(progress) }).then(() => {
      if (!cancelled) setStaticReady(true)
    })
    return () => { cancelled = true; revealStarted.current = false }
  }, [])
  useEffect(() => {
    const onVisibilityChange = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])
  const handleRiceReady = (loaded: boolean, _error?: unknown) => {
    setRiceSettled(true)
    setLive2dReady(loaded)
    setRiceFailed(!loaded)
    loadGates.current?.rice.resolve()
  }
  const settleBackground = () => loadGates.current?.background.resolve()
  const showGreeting = () => {
    const greeting = EFFECT_CONFIG.character.interactions.greeting
    if (!live2dReady || !EFFECT_CONFIG.character.interactions.enabled || !greeting.enabled) return
    const hour = new Date().getHours()
    const time = hour < greeting.morningUntil ? 'morning' : hour < greeting.afternoonUntil ? 'afternoon' : 'evening'
    setGreetingText(greeting.messages[time])
    if (greetingTimer.current !== null) window.clearTimeout(greetingTimer.current)
    greetingTimer.current = window.setTimeout(() => setGreetingText(null), greeting.showDurationMs)
  }
  const finishSkippedReveal = async () => {
    if (skipStarted.current) return
    skipStarted.current = true
    setWaitingOnSkip(true)
    await Promise.race([
      Promise.all([loadGates.current!.rice.promise, loadGates.current!.background.promise]),
      new Promise<void>(resolve => window.setTimeout(resolve, warpConfig.stillLoadingMs)),
    ])
    setIntroComplete(true)
    intro.current?.classList.remove('is-intro')
    setWarpClosing(true)
    await waitWhileVisible(warpConfig.skipFadeMs)
    try { sessionStorage.setItem(warpConfig.sessionKey, 'played') } catch { /* session storage may be disabled */ }
    setLobbyActive(true)
    setWarpVisible(false)
  }
  useEffect(() => {
    if (!staticReady || !riceSettled || revealStarted.current || skipStarted.current) return
    revealStarted.current = true
    if (!showWarp) {
      setLobbyActive(true)
      return
    }
    const remaining = Math.max(0, warpConfig.minimumDisplayMs - (performance.now() - loadStartedAt.current))
    let cancelled = false
    const reveal = async () => {
      await waitWhileVisible(remaining)
      if (cancelled) return
      setWarpReady(true)
      const revealTime = reducedMotion ? warpConfig.skipFadeMs : warpConfig.revealDurationMs
      const fadeStart = Math.max(0, revealTime - warpConfig.skipFadeMs)
      await waitWhileVisible(fadeStart)
      if (cancelled) return
      setWarpClosing(true)
      await waitWhileVisible(warpConfig.skipFadeMs)
      if (cancelled) return
      try { sessionStorage.setItem(warpConfig.sessionKey, 'played') } catch { /* session storage may be disabled */ }
      setWarpVisible(false)
      setLobbyActive(true)
    }
    void reveal()
    return () => { cancelled = true; revealStarted.current = false }
  }, [staticReady, riceSettled, showWarp, reducedMotion, warpConfig, waitingOnSkip])
  useEffect(() => {
    if (lobbyActive && live2dReady) showGreeting()
  }, [lobbyActive, live2dReady])
  const focusNav = (event: FocusEvent<HTMLButtonElement> | MouseEvent<HTMLButtonElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    setGlanceTarget({ x: (bounds.left + bounds.width / 2) / window.innerWidth, y: (bounds.top + bounds.height / 2) / window.innerHeight })
  }
  const tiltNavGem = (event: MouseEvent<HTMLButtonElement>) => {
    const gem = event.currentTarget.querySelector<HTMLElement>('.nav-seal')
    const bounds = gem?.getBoundingClientRect()
    if (!gem || !bounds) return
    const amount = EFFECT_CONFIG.ui.navGemTiltDegrees
    const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2
    const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2
    gem.style.setProperty('--gem-tilt-x', `${x * amount}deg`)
    gem.style.setProperty('--gem-tilt-y', `${-y * amount}deg`)
  }
  const resetNavGemTilt = (event: MouseEvent<HTMLButtonElement>) => {
    const gem = event.currentTarget.querySelector<HTMLElement>('.nav-seal')
    gem?.style.removeProperty('--gem-tilt-x')
    gem?.style.removeProperty('--gem-tilt-y')
  }
  useEffect(() => {
    const root = intro.current
    if (reducedMotion) {
      setIntroComplete(true)
      root?.classList.remove('is-intro')
      return
    }
    if (!root || !riceSettled || !lobbyActive || skipStarted.current) return
    let cancelled = false
    let cleanup = () => {}
    root.classList.add('is-intro')
    import('./effects/IntroTimeline').then(({ playIntroTimeline }) => {
      if (!cancelled) cleanup = playIntroTimeline(root, () => setIntroComplete(true))
    })
    return () => { cancelled = true; cleanup() }
  }, [riceSettled, lobbyActive, reducedMotion])
  useEffect(() => {
    const root = intro.current
    if (!root || !introComplete || reducedMotion || screen !== null) return
    let cancelled = false
    let cleanup = () => {}
    import('./effects/IntroTimeline').then(({ startLobbyIdleMotion }) => {
      if (!cancelled) cleanup = startLobbyIdleMotion(root)
    })
    return () => { cancelled = true; cleanup() }
  }, [introComplete, reducedMotion, screen])
  const renderLootItem = (item: (typeof EFFECT_CONFIG.loot.items)[number], index: number) => {
    const depthScale = EFFECT_CONFIG.loot.farDepthScale + (EFFECT_CONFIG.loot.nearDepthScale - EFFECT_CONFIG.loot.farDepthScale) * item.depth
    const itemHeight = item.type === 'floating' ? item.height : 100 - item.floor
    const isFloating = item.type === 'floating'
    const sparkles = Array.from({ length: item.sparkleCount }, (_, sparkleIndex) => ({
      '--loot-spark-x': `${22 + ((sparkleIndex * 37 + index * 19) % 58)}%`,
      '--loot-spark-y': `${18 + ((sparkleIndex * 29 + index * 13) % 62)}%`,
      '--loot-spark-delay': `${(sparkleIndex * 0.73 + index * 0.39) % 3.5}s`,
    } as CSSProperties))
    const relic = 'relic' in item ? item.relic : undefined
    const isRelicActive = relic && activeRelic === item.id && screen === null
    const handleRelicEnter = () => { if (relic && screen === null) setActiveRelic(item.id) }
    const handleRelicLeave = (event: ReactPointerEvent<HTMLElement>) => {
      const related = event.relatedTarget
      if (related instanceof Node && event.currentTarget.closest('.lobby-loot-item')?.contains(related)) return
      if (pinnedRelic !== item.id) setActiveRelic(null)
    }
    const handleRelicFocus = () => { if (relic && screen === null) setActiveRelic(item.id) }
    const handleRelicBlur = (event: FocusEvent<HTMLElement>) => {
      if (pinnedRelic !== item.id && !event.currentTarget.contains(event.relatedTarget as Node | null)) setActiveRelic(null)
    }
    const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
      if (!relic || relic.kind !== 'link' || !window.matchMedia('(pointer: coarse)').matches || !EFFECT_CONFIG.loot.relics.touchFirstTapPins) return
      if (touchPrimedRelic.current !== item.id || pinnedRelic !== item.id) {
        event.preventDefault()
        touchPrimedRelic.current = item.id
        setPinnedRelic(item.id)
        setActiveRelic(item.id)
      } else {
        touchPrimedRelic.current = null
        setPinnedRelic(null)
      }
    }
    return <Fragment key={item.id}>
      <span className={`loot-ground-anchor loot-ground-${item.type}`} aria-hidden="true" style={{ '--loot-left': `${item.left}%`, '--loot-floor': `${item.floor}%`, '--loot-ground-width': `${item.size * depthScale}px`, '--loot-ground-scale': isFloating ? Math.max(0.58, 1 - item.height * 0.004) : 1, '--loot-ground-opacity': isFloating ? Math.max(0.16, 0.54 - item.height * 0.004) : 0.65, '--loot-period': `${item.period || 6}s`, '--loot-delay': `${index * 0.17}s`, '--loot-glow': item.glowColor, '--loot-glow-strength': EFFECT_CONFIG.loot.glowEnabled ? item.glowStrength : 0 } as CSSProperties}><i className="loot-ground-shadow"/><i className="loot-ground-glow"/></span>
      <span className={`lobby-loot-item loot-${item.type} ${relic ? 'has-relic' : ''} ${isRelicActive ? 'is-relic-active' : ''}`} data-loot-type={item.type} data-loot-id={item.id} data-relic-id={relic ? item.id : undefined} onPointerEnter={relic ? handleRelicEnter : undefined} onPointerLeave={relic ? handleRelicLeave : undefined} style={{ '--loot-left': `${item.left}%`, '--loot-height': `${itemHeight}%`, '--loot-floor': `${item.floor}%`, '--loot-size': `${item.size * depthScale}px`, '--loot-mobile-size': `${item.mobileSize}px`, '--loot-depth': item.depth, '--loot-depth-scale': depthScale, '--loot-depth-blur': `${(1 - item.depth) * EFFECT_CONFIG.loot.blurMax}px`, '--loot-parallax-x': `var(--loot-${item.parallaxLayer}-x, 0px)`, '--loot-parallax-y': `var(--loot-${item.parallaxLayer}-y, 0px)`, '--loot-rotation': `${item.rotation}deg`, '--loot-glow': item.glowColor, '--loot-glow-strength': EFFECT_CONFIG.loot.glowEnabled ? (relic?.glow ?? item.glowStrength) * (relic ? EFFECT_CONFIG.fog.foreground.relicGlowSoftening : 1) : 0, '--loot-bob-amplitude': `${item.bobAmplitude}px`, '--loot-period': `${item.period}s`, '--loot-drift': `${item.drift}px`, '--loot-delay': `${index * 0.17}s`, '--loot-sparkle-duration': `${3.1 + (index % 4) * 0.47}s`, '--loot-mask': `url("${publicAsset(`assets/loot/${item.asset}-96.png`)}")`, '--relic-hover-scale': EFFECT_CONFIG.loot.relics.hoverScale, '--relic-hover-lift': `${EFFECT_CONFIG.loot.relics.hoverLift}px`, '--relic-card-width': `${EFFECT_CONFIG.loot.relics.cardWidth}px`, '--relic-card-gap': `${EFFECT_CONFIG.loot.relics.cardGap}px`, '--relic-tint': relic?.tint === 'teal' ? '#7de2de' : '#edcf8d', '--relic-viewport-x': `${item.left}vw`, '--relic-viewport-y': `${itemHeight}vh` } as CSSProperties}>
        {relic ? <span className="relic-interactive-wrap">
          {relic.kind === 'link' ? <a className="loot-relic loot-relic-link" href={relic.href} target={relic.href.startsWith('mailto:') ? undefined : '_blank'} rel={relic.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'} aria-label={relic.ariaLabel} aria-describedby={isRelicActive ? `relic-card-${item.id}` : undefined} onClick={handleLinkClick} onPointerEnter={handleRelicEnter} onPointerLeave={handleRelicLeave} onFocus={handleRelicFocus} onBlur={handleRelicBlur}>
            <span className="loot-intro-rise"><span className="loot-motion"><img className="loot-art" src={publicAsset(`assets/loot/${item.asset}-96.png`)} srcSet={`${publicAsset(`assets/loot/${item.asset}-96.png`)} 1x, ${publicAsset(`assets/loot/${item.asset}-192.png`)} 2x`} alt="" draggable={false}/>{isFloating && <><i className="loot-alpha-sweep"/>{sparkles.map((style, sparkleIndex) => <i className="loot-sparkle" key={`spark-${sparkleIndex}`} style={style}/>)}<i className="loot-orbit"/><i className="loot-ripple"/></>}</span></span>
          </a> : <button type="button" className="loot-relic loot-relic-info" aria-label={relic.ariaLabel} aria-describedby={isRelicActive ? `relic-card-${item.id}` : undefined} onClick={() => { setPinnedRelic(item.id); setActiveRelic(item.id) }} onPointerEnter={handleRelicEnter} onPointerLeave={handleRelicLeave} onFocus={handleRelicFocus} onBlur={handleRelicBlur}>
            <span className="loot-intro-rise"><span className="loot-motion"><img className="loot-art" src={publicAsset(`assets/loot/${item.asset}-96.png`)} srcSet={`${publicAsset(`assets/loot/${item.asset}-96.png`)} 1x, ${publicAsset(`assets/loot/${item.asset}-192.png`)} 2x`} alt="" draggable={false}/>{isFloating && <><i className="loot-alpha-sweep"/>{sparkles.map((style, sparkleIndex) => <i className="loot-sparkle" key={`spark-${sparkleIndex}`} style={style}/>)}<i className="loot-orbit"/><i className="loot-ripple"/></>}</span></span>
          </button>}</span> : <span className="loot-intro-rise" aria-hidden="true"><span className="loot-motion"><img className="loot-art" src={publicAsset(`assets/loot/${item.asset}-96.png`)} srcSet={`${publicAsset(`assets/loot/${item.asset}-96.png`)} 1x, ${publicAsset(`assets/loot/${item.asset}-192.png`)} 2x`} alt="" draggable={false}/>{isFloating && <><i className="loot-alpha-sweep"/>{sparkles.map((style, sparkleIndex) => <i className="loot-sparkle" key={`spark-${sparkleIndex}`} style={style}/>)}<i className="loot-orbit"/><i className="loot-ripple"/></>}</span></span>}
        {relic && <span className={`loot-relic-card relic-card-${relic.kind}`} id={`relic-card-${item.id}`} data-side={item.left < 50 ? 'right' : 'left'} role="status" aria-hidden={!isRelicActive}>
          {relic.kind === 'link' && <><span>{relic.title}</span><b aria-hidden="true">↗</b></>}
          {relic.kind === 'info' && <><strong>{relic.title}</strong><span className="relic-chips">{relic.chips?.map(chip => <i key={chip}>{chip}</i>)}</span></>}
          {relic.kind === 'photo' && <><img className="relic-photo" src={portrait320} srcSet={`${portrait320} 1x, ${portrait640} 2x`} alt={relic.imageAlt}/><strong>{relic.title}</strong><span>{relic.subtitle}</span></>}
        </span>}
        {isFloating && <i className="loot-intro-flare"/>}
      </span>
    </Fragment>
  }

  return <><div ref={intro} inert={!lobbyActive} aria-hidden={!lobbyActive} data-panel-open={screen !== null} data-tab-hidden={tabHidden} className={`app-shell lobby-shell ${effects && !reducedMotion ? 'fx-on' : 'fx-off'} ${!introComplete && !reducedMotion ? 'is-intro' : ''}`} style={{
    '--label-text-shadow': EFFECT_CONFIG.ui.labelShadow,
    '--nav-gem-mask-image': `url("${publicAsset('assets/gems/astrite-256.webp')}")`,
    '--notice-icon-mask-image': `url("${EFFECT_CONFIG.creditsIcon.source96}")`,
    '--scene-zoom': EFFECT_CONFIG.parallax.depthZoom.enabled ? EFFECT_CONFIG.parallax.depthZoom.scale : 1,
    '--nav-ring-color': EFFECT_CONFIG.ui.navRingColor,
    '--nav-ring-hover-color': EFFECT_CONFIG.ui.navRingHoverColor,
    '--nav-ring-duration': `${EFFECT_CONFIG.ui.navRingDuration}s`,
    '--nav-hover-scale': EFFECT_CONFIG.ui.navHoverScale,
    '--nav-hover-glow-strength': EFFECT_CONFIG.ui.navGlowStrength,
    '--nav-idle-glow': EFFECT_CONFIG.ui.navIdleGlow,
    '--nav-glass-highlight': EFFECT_CONFIG.ui.navGlassHighlight,
    '--nav-glass-base': EFFECT_CONFIG.ui.navGlassBase,
    '--nav-glass-blur': `${EFFECT_CONFIG.ui.navGlassBlur}px`,
    '--nav-icon-size': `${EFFECT_CONFIG.ui.navIconSize}px`,
    '--nav-icon-size-mobile': `${EFFECT_CONFIG.ui.navIconSizeMobile}px`,
    '--nav-gem-size': `${EFFECT_CONFIG.ui.navGemSize}px`,
    '--nav-gem-size-mobile': `${EFFECT_CONFIG.ui.navGemSizeMobile}px`,
    '--nav-gem-size-open': `${EFFECT_CONFIG.ui.navGemSizeOpen}px`,
    '--nav-gem-size-open-mobile': `${EFFECT_CONFIG.ui.navGemSizeOpenMobile}px`,
    '--nav-gem-glow-strength': EFFECT_CONFIG.ui.navGemGlowStrength,
    '--nav-gem-hover-glow-strength': EFFECT_CONFIG.ui.navGemHoverGlowStrength,
    '--nav-gem-active-glow-strength': EFFECT_CONFIG.ui.navGemActiveGlowStrength,
    '--nav-gem-sweep-duration': `${EFFECT_CONFIG.ui.navGemSweepDuration}s`,
    '--nav-gem-hover-sweep-duration': `${EFFECT_CONFIG.ui.navGemHoverSweepDuration}s`,
    '--nav-gem-sparkle-duration': `${EFFECT_CONFIG.ui.navGemSparkleDuration}s`,
    '--nav-gem-click-flash-duration': `${EFFECT_CONFIG.ui.navGemClickFlashDuration}s`,
    '--nav-gem-orbit-duration': `${EFFECT_CONFIG.ui.navGemOrbitDuration}s`,
    '--nav-hint-duration': `${EFFECT_CONFIG.ui.navHintPulseDuration}s`,
    '--nav-hint-start-scale': EFFECT_CONFIG.ui.navHintStartScale,
    '--nav-hint-scale': EFFECT_CONFIG.ui.navHintScale,
    '--nav-hint-peak-opacity': EFFECT_CONFIG.ui.navHintPeakOpacity,
    '--nav-spark-distance': `${EFFECT_CONFIG.ui.navSparkDistance}px`,
    '--nav-spark-duration': `${EFFECT_CONFIG.ui.navSparkDuration}s`,
    '--nav-spark-delay': `${EFFECT_CONFIG.ui.navSparkDelay}s`,
    '--footer-font-size': EFFECT_CONFIG.ui.footerFontSize,
    '--footer-mobile-font-size': EFFECT_CONFIG.ui.footerMobileFontSize,
    '--footer-padding': EFFECT_CONFIG.ui.footerPadding,
    '--footer-mobile-padding': EFFECT_CONFIG.ui.footerMobilePadding,
    '--footer-text-color': EFFECT_CONFIG.ui.footerTextColor,
    '--footer-background': EFFECT_CONFIG.ui.footerBackground,
    '--footer-border': EFFECT_CONFIG.ui.footerBorder,
    '--credits-icon-size': `${EFFECT_CONFIG.creditsIcon.size}px`,
    '--credits-icon-size-mobile': `${EFFECT_CONFIG.creditsIcon.sizeMobile}px`,
    '--credits-glow-strength': EFFECT_CONFIG.creditsIcon.glowStrength,
    '--credits-hover-glow-strength': EFFECT_CONFIG.creditsIcon.hoverGlowStrength,
    '--credits-sweep-duration': `${EFFECT_CONFIG.creditsIcon.sweepDuration}s`,
    '--credits-hover-sweep-duration': `${EFFECT_CONFIG.creditsIcon.hoverSweepDuration}s`,
    '--credits-ripple-duration': `${EFFECT_CONFIG.creditsIcon.rippleDuration}s`,
    '--credits-sparkle-duration': `${EFFECT_CONFIG.creditsIcon.sparkleDuration}s`,
    '--credits-float-distance': `${EFFECT_CONFIG.creditsIcon.floatDistance}px`,
    '--credits-float-duration': `${EFFECT_CONFIG.creditsIcon.floatDuration}s`,
    '--credits-hover-scale': EFFECT_CONFIG.creditsIcon.hoverScale,
    '--credits-click-duration': `${EFFECT_CONFIG.creditsIcon.clickDuration}s`,
    '--credits-gold': EFFECT_CONFIG.creditsIcon.gold,
    '--credits-teal': EFFECT_CONFIG.creditsIcon.teal,
    '--credits-animation-enabled': EFFECT_CONFIG.creditsIcon.animationEnabled ? 'running' : 'paused',
    '--loot-teal': EFFECT_CONFIG.loot.teal,
    '--loot-animation-enabled': EFFECT_CONFIG.loot.animationEnabled ? 'running' : 'paused',
    '--name-shimmer-width': EFFECT_CONFIG.ui.nameShimmerWidth,
    '--name-shimmer-highlight': EFFECT_CONFIG.ui.nameShimmerHighlight,
  } as CSSProperties}>
    <div className="intro-curtain" aria-hidden="true"/>
    <div ref={backgroundRef} className="lobby-backdrop" aria-hidden="true">
      <img src={publicAsset('assets/characters/lobby_2.jpg')} alt="" fetchPriority="high" onLoad={settleBackground} onError={settleBackground}/>
    </div>
    {lobbyActive && <BackgroundEffects enabled={effects} live2dReady={live2dReady} introComplete={introComplete || Boolean(reducedMotion)} characterShift={characterShift} backgroundRef={backgroundRef} lootRef={lootLayerRef}/>}
    {lobbyActive && <Suspense fallback={null}><CosmicCanvas effects={effects && !reducedMotion}/></Suspense>}
    {lobbyActive && <NavConstellation panelOpen={screen !== null} introComplete={introComplete} reducedMotion={Boolean(reducedMotion)}/>}
    {EFFECT_CONFIG.loot.enabled && <div ref={lootLayerRef} className="lobby-loot" data-panel-open={screen !== null} data-show-panel-open={EFFECT_CONFIG.loot.showWhilePanelOpen} inert={screen !== null}>
      <div className="lobby-loot-crates">{EFFECT_CONFIG.loot.items.filter(item => item.enabled && item.type === 'crate').map((item, index) => renderLootItem(item, index))}</div>
      <div className="lobby-loot-relics">{EFFECT_CONFIG.loot.items.filter(item => item.enabled && item.type === 'floating').map((item, index) => renderLootItem(item, index))}</div>
    </div>}    <Suspense fallback={null}><RiceCharacter shiftX={characterShift} pokeSignal={pokeSignal} glanceTarget={glanceTarget} section={screen} effectsEnabled={effects} magicEffectsEnabled={riceControls.magicEffects} gesturesEnabled={riceControls.gestures} idleSurprisesEnabled={riceControls.idleSurprises} active={lobbyActive} onReady={handleRiceReady} onBodyHover={hovered => setRiceHovered(hovered && screen === null)} onBodyActivate={() => { setRiceHovered(false); setChatOpenSignal(signal => signal + 1) }}/></Suspense>
    <AnimatePresence>{riceHovered && lobbyActive && screen === null && <motion.div className="rice-hover-prompt" role="status" initial={reducedMotion ? false : { opacity: 0, y: 8, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reducedMotion ? undefined : { opacity: 0, y: -4 }} transition={{ duration: reducedMotion ? 0 : .2 }}>Wanna know more !!</motion.div>}</AnimatePresence>
    <div className="cinematic-vignette" aria-hidden="true"/>
    <AnimatePresence>{greetingText && <motion.div className="rice-greeting" role="status" initial={reducedMotion ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, y: -4 }} transition={{ duration: reducedMotion ? 0 : .24 }}>{greetingText}</motion.div>}</AnimatePresence>
    <RiceChat hidden={!lobbyActive || screen !== null} openSignal={chatOpenSignal} onMood={mood => { if (mood === 'curious' || mood === 'cheerful') setPokeSignal(value => value + 1) }}/>
    {riceFailed && lobbyActive && <p className="rice-load-error" role="status">Character failed to load. Refresh to retry.</p>}
    <header className="lobby-topbar">
      <a className="wordmark baizhi-support-link" href="https://buymeacoffee.com/vineetaarjv" target="_blank" rel="noopener noreferrer" aria-label="Buy me a coffee (opens in a new tab)" title="Buy me a coffee" data-hint="Buy me a coffee">
        <img className="baizhi-avatar" src={baizhiAvatar} alt="" draggable={false}/>
      </a>
      <h1 className="lobby-top-title">My Gacha Portfolio</h1>
      <Dialog.Root>
        <Dialog.Trigger asChild><button className="settings-button" aria-label="Open settings"><Settings2 size={17}/><span>SETTINGS</span></button></Dialog.Trigger>
        <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="settings-dialog"><Dialog.Title>Archive settings</Dialog.Title><Dialog.Description>Adjust visual effects for this device.</Dialog.Description><label className="toggle-row"><span>Cosmic effects</span><input type="checkbox" checked={effects} onChange={e => setEffects(e.target.checked)}/></label><div className="rice-settings-group"><p className="settings-group-title">RICE / LOBBY REACTIONS</p><SettingsSwitch id="rice-magic" label="Magic effects" description="Flame, hand lights, magic, charge, and embers" checked={riceControls.magicEffects} disabled={riceControls.calmMode} onChange={checked => updateRiceControl('magicEffects', checked)}/><SettingsSwitch id="rice-gestures" label="Gestures" description="Book turns and section reactions" checked={riceControls.gestures} disabled={riceControls.calmMode} onChange={checked => updateRiceControl('gestures', checked)}/><SettingsSwitch id="rice-idle-surprises" label="Idle surprises" description="Occasional FlickLeft / FlickUp variations" checked={riceControls.idleSurprises} disabled={riceControls.calmMode} onChange={checked => updateRiceControl('idleSurprises', checked)}/><SettingsSwitch id="rice-calm-mode" label="Calm mode" description="Turn off the three reactions above" checked={riceControls.calmMode} onChange={checked => updateRiceControl('calmMode', checked)}/></div><p className="subtle">Motion also respects your system’s reduced-motion setting.</p><Dialog.Close asChild><CreditsEntry className="settings-credits-entry" onClick={() => setCreditsOpen(true)}/></Dialog.Close><Dialog.Close className="close-settings" aria-label="Close settings"><X size={18}/></Dialog.Close></Dialog.Content></Dialog.Portal>
      </Dialog.Root>
    </header>

    <main className="lobby-world">
      <section className="lobby-stage" aria-label="Cosmic portfolio lobby">
        <div className="lobby-character-meta"><div><h1>Arjun Verma</h1><span className="developer-line"><i aria-hidden="true"/>Developer</span></div></div>
      </section>
    </main>

    <nav className="game-nav" data-panel-open={screen !== null} data-nav-shape={EFFECT_CONFIG.ui.navShape} aria-label="Portfolio sections" onMouseLeave={() => setGlanceTarget(null)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setGlanceTarget(null) }}>
      {screens.map(({ id, label, icon: Icon }) => <button key={id} data-hint={EFFECT_CONFIG.ui.navHintNode === id} className={`game-nav-item item-${id} ${screen === id ? 'selected' : ''}`} onClick={() => { setScreen(id); setPokeSignal(value => value + 1) }} onMouseEnter={focusNav} onMouseMove={tiltNavGem} onMouseLeave={resetNavGemTilt} onFocus={focusNav} aria-current={screen === id ? 'page' : undefined} aria-label={`Open ${label}`} title={label}>
        <span className="nav-gem-wrap" style={{ '--gem-tint': EFFECT_CONFIG.ui.navGemTints[id] } as CSSProperties} aria-hidden="true">
          <span className="nav-seal">
            {EFFECT_CONFIG.ui.navShape === 'gem-image' ? <img className="nav-gem-art" src={publicAsset('assets/gems/astrite-256.webp')} alt="" draggable={false}/> : EFFECT_CONFIG.ui.navShape === 'crystal-svg' ? <svg className="nav-crystal-art" viewBox="0 0 64 64"><path d="M32 2 55 17 61 37 45 55 32 62 19 55 3 37 9 17Z"/><path d="m9 17 16 5 7-20m23 15-16 5-7-20m-7 5 7 18 7-18m-30 15 23 3 23-3M19 55l6-33 7 40 7-40 6 33M3 37l22-15 7 40 7-40 22 15"/></svg> : <span className="nav-circle-art"/>}
            <span className="nav-gem-sweep"/>
            {navSparkleStyles[id].map((sparkleStyle, sparkleIndex) => <span key={sparkleIndex} className="nav-gem-twinkle" style={sparkleStyle}/>) }
            {Array.from({ length: EFFECT_CONFIG.ui.navGemBurstCount }, (_, sparkIndex) => <span key={`burst-${sparkIndex}`} className={`nav-gem-burst burst-${sparkIndex + 1}`}/>) }
            <span className="nav-gem-orbit"><i/></span>
            <span className="nav-gem-flare"/>
            <Icon className="nav-center-icon" size={EFFECT_CONFIG.ui.navIconSize} strokeWidth={EFFECT_CONFIG.ui.navIconStrokeWidth}/>
          </span>
        </span>
        <span className="nav-copy"><span className="nav-label">{label}</span></span>
      </button>)}
    </nav>

    <Dialog.Root modal={false} open={screen !== null} onOpenChange={open => { if (!open) setScreen(null) }}>
      <AnimatePresence>
        {screen && <motion.div key="lobby-panel-layer" className="lobby-panel-layer" data-panel-side={panelSide} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reducedMotion ? 0 : .24 }}>
          <button type="button" aria-label="Close archive panel" onClick={() => setScreen(null)} className="lobby-panel-backdrop"/>
          <Dialog.Content forceMount asChild onInteractOutside={event => { if (event.target instanceof Element && event.target.closest('.game-nav, .lobby-topbar')) event.preventDefault() }}>
            <section className="lobby-panel-window" data-panel-side={panelSide}>
              <img className="section-resonator-art" src={sectionResonators[screen].src} alt="" aria-hidden="true" draggable={false} style={{ '--resonator-tone': sectionResonators[screen].tone } as CSSProperties}/>
              <Dialog.Title className="visually-hidden">{screens.find(item => item.id === screen)?.label} archive</Dialog.Title>
              <div className="panel-topline"><span>PERSONAL DATA ARCHIVE</span><span>05 DEC 2026 <i>✦</i></span></div>
              <Dialog.Close asChild><button className="panel-close"><X size={15}/><span>RETURN TO LOBBY</span><kbd>ESC</kbd></button></Dialog.Close>
              <div className="info-panel" aria-live="polite" aria-atomic="true"><AnimatePresence mode="wait" initial={false}><motion.div key={screen} className="panel-content" initial={reducedMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, y: -6 }} transition={{ duration: reducedMotion ? 0 : .18 }}><Panel screen={screen} setScreen={next => setScreen(next)}/></motion.div></AnimatePresence></div>
              <div className="panel-footer"><span><i/> PUBLIC ARCHIVE / NON-COMMERCIAL FAN UI</span><span>SELECT A RECORD <b>↗</b></span></div>
            </section>
          </Dialog.Content>
        </motion.div>}
      </AnimatePresence>
    </Dialog.Root>
    <footer className="lobby-legal"><div className="lobby-footer-actions"><CreditsEntry onClick={() => setCreditsOpen(true)}/><a href="https://github.com/Arjun2066" target="_blank" rel="noreferrer">GITHUB ↗</a></div></footer>
    <Dialog.Root modal={false} open={creditsOpen} onOpenChange={setCreditsOpen}>
      <Dialog.Portal><Dialog.Overlay className="credits-overlay"/><Dialog.Content className="credits-dialog">
        <Dialog.Title>Archive credits</Dialog.Title>
        <Dialog.Description>Artwork and sample-data acknowledgements.</Dialog.Description>
        <div className="credits-panel-entry"><img src={EFFECT_CONFIG.creditsIcon.source96} srcSet={`${EFFECT_CONFIG.creditsIcon.source96} 1x, ${EFFECT_CONFIG.creditsIcon.source192} 2x`} alt="Wuthering Waves notice artwork"/><p><strong>Notice icon artwork © Kuro Games. Fan-made, unofficial.</strong><span>Wuthering Waves is a trademark of Kuro Games. This personal portfolio is unofficial and not endorsed.</span></p></div>
        <p className="credits-kuro-secondary">Wuthering Waves artwork, including the Baizhi sticker avatar, resonator portraits, Astrite gem, supply cases, lantern and item icons, © Kuro Games. Fan-made, unofficial.</p>
        <p className="credits-live2d">This content uses sample data owned and copyrighted by Live2D Inc. The sample data are utilized in accordance with terms and conditions set by Live2D Inc. This content itself is created at the author's sole discretion.</p>
        <p className="credits-code">Website code © Arjun Verma. The original portfolio code is my own. Any repository license applies only to that code; it does not apply to the Live2D model, Live2D Cubism Core SDK, or third-party artwork.</p>
        <Dialog.Close className="credits-close">Close credits <X size={15}/></Dialog.Close>
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
    {RiceDebugPanel && <Suspense fallback={null}><RiceDebugPanel/></Suspense>}
  </div>{showWarp && <WarpReveal progress={Math.min(100, Math.round(staticProgress * .85 + (riceSettled ? 15 : 0)))} reducedMotion={Boolean(reducedMotion)} waitingOnSkip={waitingOnSkip} ready={warpReady} closing={warpClosing} onSkip={finishSkippedReveal}/>}</>
}
export default App
