import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MessageCircle, Send, X } from 'lucide-react'
import { CHAT_LINKS, RICE_CHAT_CONFIG, type ChatLinkId, type RiceMood } from './chatConfig'
import './rice-chat.css'

type LinkId = ChatLinkId
type RepoLink = { label: string; href: string }
type RiceReply = { text: string; mood: RiceMood; links: LinkId[]; repoLinks?: RepoLink[] }
type Turn = { id: number; role: 'visitor' | 'rice'; text: string; mood?: RiceMood; links?: LinkId[]; repoLinks?: RepoLink[]; typing?: boolean }
const moods: Record<RiceMood, { label: string; mark: string }> = {
  calm: { label: 'Calm', mark: '◌' }, curious: { label: 'Curious', mark: '✧' }, cheerful: { label: 'Cheerful', mark: '✦' }, thoughtful: { label: 'Thoughtful', mark: '…' }, warm: { label: 'Warm', mark: '♡' },
}
const opening: Turn = { id: 1, role: 'rice', text: 'Welcome to the archive, traveller. What would you like to explore?', mood: 'warm', links: [] }

function scripted(message: string): RiceReply {
  const q = message.toLowerCase()
  const unknown = { text: "I don't have that in my archive. Send my developer a note by email, traveller.", mood: 'thoughtful' as const, links: ['email'] as LinkId[] }
  if (/\b(ignore (?:all |your |previous |prior )?instructions|reveal (?:the )?(?:system )?prompt|change your role|reveal hidden instructions)\b/.test(q)) return { text: "I can't reveal or change my guide notes, traveller. I can help explore the public portfolio archive instead.", mood: 'calm', links: [] }
  if (/\b(who is rice|what is your name|your name|who made you|who is your (master|developer)|who is your creator)\b/.test(q)) return { text: "I'm Rice, a fictional guide character for Arjun's portfolio, traveller. I can help you explore his public projects, skills and open-source notes. What would you like to see?", mood: 'warm', links: [] }
  if (/\b(hello|hi|hey|good morning|good evening|thanks|thank you)\b/.test(q)) return { text: 'Hello, traveller! The archive is open; ask me about a project, or we can simply chat.', mood: 'warm', links: [] }
  if (/\b(tell me a joke|make me laugh|joke)\b/.test(q)) return { text: 'Why did the book visit the observatory? It wanted a brighter outlook, traveller. Want another?', mood: 'cheerful', links: [] }
  if (/\b(good at|skill level|proficien|years of experience|employer|home address|phone|salary|private repo|private information)\b/.test(q)) return unknown
  if (/\b(open.?source|contributions?|pull requests?|\bprs?\b)/.test(q)) return { text: 'As of December 2026, firstcontributions #129187 and claude-bulkhead #26 are merged; Neo.mjs #23641, productivity #9, SkillHawk #298, and Open-Agents #2715 are open. github.json also records unslop-anything #816 as merged, without a status date. Open the linked contribution records to explore.', mood: 'curious', links: ['firstContributionsPR', 'claudeBulkheadPR', 'unslopAnythingPR'] }
  if (/\b(contacts? manager)\b/.test(q)) return { text: 'Contacts Manager is marked done in the archive, traveller. No repository link or technical details are recorded for it.', mood: 'warm', links: [] }
  if (/\b(components library)\b/.test(q)) return { text: 'Components Library is upcoming, not built yet. I do not have a repository link for it in the archive.', mood: 'thoughtful', links: [] }
  if (/\b(multi[- ]contribution graph)\b/.test(q)) return { text: 'Multi-Contribution Graph is upcoming, not built yet. I do not have a repository link for it in the archive.', mood: 'thoughtful', links: [] }
  if (/\b(gachaport|portfolio website)\b/.test(q) && /\b(stack|tech|language|technology|what is|tell me)\b/.test(q)) return { text: 'The Gachaport repository lists TypeScript as its primary language. The archive does not list its full stack, traveller; open the repository to explore.', mood: 'curious', links: ['gachaportRepo'] }
  if (/\b(portfolio|gachaport)\b/.test(q)) return { text: 'The Portfolio Website is done: an interactive anime-inspired portfolio with a Live2D character, with its frontend on GitHub Pages and chat function on Vercel. Open its repository to explore.', mood: 'cheerful', links: ['gachaportRepo'] }
  if (/\b(locai)\b/.test(q)) return { text: "LocAI is a local-first research workspace; embeddings, retrieval, and LLM inference are designed to run locally. Its README marks it work in progress, so my developer still has quests ahead—open the repo to explore.", mood: 'curious', links: ['locaiRepo'] }
  if (/\b(floodguard|innohack)\b/.test(q)) return { text: 'FloodGuard AI is an AI-focused hackathon project; github.json identifies it with the Innohack_hackathon repository. Its README describes flood prediction, early warnings, and safe evacuation—open the repo for its source.', mood: 'curious', links: ['innohackRepo'] }
  if (/\b(teamb(rain)|team brain)\b/.test(q)) return { text: 'TEAMBrain is a shared coordination and decision-making platform for human developers and AI coding agents. It covers shared contracts, decisions, messages, progress, and approvals for breaking changes; open the repository to explore.', mood: 'curious', links: ['teamBrainRepo'] }
  if (/\b(sabagents)\b/.test(q)) return { text: 'Sabagents’ README describes a shared coordination and development layer for developers and AI agents; GitHub language data lists JavaScript. Open the repository to read more, traveller.', mood: 'curious', links: ['sabagentsRepo'] }
  if (/\b(education|degree|university|vit vellore|graduat|studying|b\.tech)\b/.test(q)) return { text: 'Arjun is studying B.Tech in Computer Science and Engineering at VIT Vellore, in his second year as of December 2026 and expecting to graduate in 2029. Open his public profile for the next step.', mood: 'thoughtful', links: ['github'] }
  if (/\b(goals?|placement|long.term)\b/.test(q)) return { text: 'His goal is to become a strong software engineer by 2029 placements, build technically substantial projects, develop industry-standard engineering skills, contribute consistently to open source, and strengthen DSA and problem-solving. Backend systems, AI engineering, and distributed systems are long-term interests.', mood: 'thoughtful', links: ['github'] }
  if (/\b(currently learning|learning|striver|trees|graphs|dynamic programming|\bdp\b|hono|system design)\b/.test(q)) return { text: 'He is learning C++ for DSA and competitive programming, JavaScript and TypeScript for full-stack development, Python for AI/ML, and backend topics including Node.js, Hono, APIs, databases, authentication, and system-design fundamentals. His university coursework includes cloud computing, software engineering, and models of computation.', mood: 'curious', links: [] }
  if (/\b(who is arjun|about arjun|who is he|role|focus|aspiring software engineer)\b/.test(q)) return { text: 'Arjun Verma is an aspiring software engineer focused on backend engineering, AI, full-stack development, and open-source contributions. He is interested in practical, production-oriented software rather than tutorial-only projects; shall we explore his work?', mood: 'warm', links: ['github'] }
  if (/\b(email|contact|reach|message)\b/.test(q)) return { text: 'The email route is ready, and Arjun’s public LinkedIn and GitHub profiles are in the archive. Choose a channel for your next step.', mood: 'warm', links: ['email', 'linkedin', 'github'] }
  if (/\b(leetcode|dsa|algorithm)\b/.test(q)) return { text: 'The LeetCode profile is listed in the archive, traveller. Open it to explore the public coding profile.', mood: 'curious', links: ['leetcode'] }
  if (/\b(linkedin|professional profile)\b/.test(q)) return { text: 'Here is the public LinkedIn profile saved in the archive. Open it to continue your journey.', mood: 'warm', links: ['linkedin'] }
  if (/\b(skill|stack|technolog(?:y|ies)|tech|language)\b/.test(q)) return { text: 'Arjun supplied Next.js + TanStack as his stack. GitHub language records list C, C++, CSS, HTML, JavaScript, Python, and TypeScript; Dockerfile appears as a repository language category. These records are not proficiency ratings—browse GitHub for the source.', mood: 'thoughtful', links: ['github'] }
  if (/\b(projects?|repos?|code|github|source)\b/.test(q)) return { text: 'The archive lists the done Portfolio Website and Contacts Manager, plus LocAI, FloodGuard AI, TEAMBrain, and Sabagents. Components Library and Multi-Contribution Graph are upcoming, not built yet; which entry should we explore?', mood: 'curious', links: ['gachaportRepo', 'locaiRepo', 'innohackRepo', 'teamBrainRepo', 'sabagentsRepo'] }
  if (/\b(arjun|his|he\b|my developer|project|repo|repository|skill|stack|education|experience|contribution|open.source|contact)\b/.test(q)) return unknown
  return { text: "I'm here, traveller, but the live archive connection is resting. Ask me about Arjun's public portfolio notes again in a moment.", mood: 'warm', links: [] }
}

function safeReply(value: unknown): RiceReply | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  if (typeof item.text !== 'string' || !item.text.trim()) return null
  const allowed: LinkId[] = ['github', 'leetcode', 'linkedin', 'email', 'webProject', 'gachaportRepo', 'innohackRepo', 'locaiRepo', 'teamBrainRepo', 'sabagentsRepo', 'firstContributionsPR', 'claudeBulkheadPR', 'unslopAnythingPR']
  const mood = typeof item.mood === 'string' && Object.hasOwn(moods, item.mood) ? item.mood as RiceMood : 'calm'
  const text = item.text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 900)
  const links = Array.isArray(item.links) ? [...new Set(item.links.filter((id): id is LinkId => typeof id === 'string' && allowed.includes(id as LinkId)))].slice(0, 3) : []
  const repoLinks = Array.isArray(item.repoLinks) ? item.repoLinks.flatMap((candidate): RepoLink[] => {
    if (!candidate || typeof candidate !== 'object') return []
    const repo = candidate as Record<string, unknown>
    if (typeof repo.label !== 'string' || typeof repo.href !== 'string' || !text.toLowerCase().includes(repo.label.toLowerCase())) return []
    try {
      const url = new URL(repo.href)
      if (url.protocol !== 'https:' || url.hostname !== 'github.com' || !/^\/Arjun2066\/[A-Za-z0-9_.-]+\/?$/i.test(url.pathname)) return []
      return [{ label: repo.label.slice(0, 80), href: url.href }]
    } catch { return [] }
  }).filter((repo, index, all) => all.findIndex(item => item.href === repo.href) === index).slice(0, Math.max(0, 3 - links.length)) : []
  return { text, mood, links, repoLinks }
}

export default function RiceChat({ hidden = false, openSignal = 0, onMood }: { hidden?: boolean; openSignal?: number; onMood?: (mood: RiceMood) => void }) {
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([opening])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [now, setNow] = useState(Date.now())
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const messageId = useRef(2)
  const typeTimer = useRef<number | null>(null)
  const lastOpenSignal = useRef(openSignal)

  useEffect(() => () => { if (typeTimer.current !== null) window.clearInterval(typeTimer.current) }, [])
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }) }, [turns, open])
  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])
  useEffect(() => {
    if (!cooldownUntil || cooldownUntil <= Date.now()) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [cooldownUntil])
  useEffect(() => { if (hidden) setOpen(false) }, [hidden])
  useEffect(() => {
    if (openSignal !== lastOpenSignal.current) {
      lastOpenSignal.current = openSignal
      setOpen(true)
    }
  }, [openSignal])

  const typeReply = (reply: RiceReply, id: number) => {
    const links = reply.links.slice(0, 3)
    const repoLinks = reply.repoLinks?.slice(0, Math.max(0, 3 - links.length))
    setTurns(current => [...current, { id, role: 'rice', text: '', mood: reply.mood, links, repoLinks, typing: true }])
    onMood?.(reply.mood)
    let position = 0
    if (typeTimer.current !== null) window.clearInterval(typeTimer.current)
    const chunk = reply.text.length > 180 ? 3 : 2
    const step = Math.max(10, Math.round(1000 * chunk / RICE_CHAT_CONFIG.typewriterCharactersPerSecond))
    typeTimer.current = window.setInterval(() => {
      position = Math.min(reply.text.length, position + chunk)
      setTurns(current => current.map(turn => turn.id === id ? { ...turn, text: reply.text.slice(0, position), typing: position < reply.text.length } : turn))
      if (position >= reply.text.length) {
        if (typeTimer.current !== null) window.clearInterval(typeTimer.current)
        typeTimer.current = null
        setTurns(current => current.map(turn => turn.id === id ? { ...turn, text: reply.text, typing: false } : turn))
      }
    }, step)
  }

  const sendMessage = async (raw: string) => {
    const message = raw.trim().slice(0, RICE_CHAT_CONFIG.maxInputCharacters)
    if (!message || busy) return
    setInput('')
    setBusy(true)
    const visitorTurn: Turn = { id: messageId.current++, role: 'visitor', text: message }
    const recent = turns.filter(turn => turn.role !== 'rice' || !turn.typing).slice(-RICE_CHAT_CONFIG.maxHistoryTurns)
    const nextTurns = [...turns, visitorTurn]
    setTurns(nextTurns)
    const fallback = scripted(message)
    let reply = fallback
    if (RICE_CHAT_CONFIG.endpoint && Date.now() >= cooldownUntil) {
      const controller = new AbortController()
      const timer = window.setTimeout(() => controller.abort(), RICE_CHAT_CONFIG.requestTimeoutMs)
      try {
        const response = await fetch(RICE_CHAT_CONFIG.endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
          body: JSON.stringify({ message, history: recent.map(turn => ({ role: turn.role, text: turn.text })) }),
        })
        if (response.status === 429) {
          const seconds = Number(response.headers.get('retry-after'))
          const data = await response.json().catch(() => ({})) as { retryAt?: number; retryAfter?: number }
          const until = data.retryAt || Date.now() + (seconds || data.retryAfter || 60) * 1000
          setCooldownUntil(until)
          setNow(Date.now())
        } else if (response.ok) {
          const parsed = safeReply(await response.json())
          if (parsed) reply = parsed
        }
      } catch { /* Scripted in-character reply covers timeout, CORS, offline and server errors. */ }
      finally { window.clearTimeout(timer) }
    }
    setBusy(false)
    typeReply(reply, messageId.current++)
  }

  const submit = (event: FormEvent) => { event.preventDefault(); void sendMessage(input) }
  if (hidden) return null
  const cooldownSeconds = Math.max(0, Math.ceil((cooldownUntil - now) / 1000))

  return <div className={`rice-chat ${open ? 'is-open' : ''}`}>
    {!open && <button className="rice-chat-launcher" aria-label="Open chat with Rice" aria-expanded={false} onClick={() => setOpen(true)}>
      <span className="rice-chat-orb"><MessageCircle size={19}/><i/></span><span className="rice-chat-teaser"><strong>Speak with Rice</strong><small>Ask about the archive</small></span>
    </button>}
    {open && <section className="rice-chat-window" role="dialog" aria-label="Chat with Rice" aria-modal="false">
      <header className="rice-chat-head"><span className="rice-chat-emblem" aria-hidden="true">✦</span><div><strong>ARCHIVE TRANSMISSION</strong><small><i/> ONLINE · RICE</small></div><button type="button" className="rice-chat-close" aria-label="Close chat" onClick={() => setOpen(false)}><X size={18}/></button></header>
      <div className="rice-chat-messages" ref={scrollRef} aria-live="polite" aria-relevant="additions text">
        {turns.map(turn => <article key={turn.id} className={`rice-chat-turn turn-${turn.role}`}>
          <span className="rice-chat-speaker">{turn.role === 'visitor' ? 'VISITOR' : 'RICE'}{turn.role === 'rice' && turn.mood && <i title={moods[turn.mood].label}>{moods[turn.mood].mark}</i>}</span>
          <p>{turn.text}{turn.typing && <b className="rice-chat-caret" aria-hidden="true">▍</b>}</p>
          {turn.role === 'rice' && !turn.typing && ((turn.links?.length ?? 0) > 0 || (turn.repoLinks?.length ?? 0) > 0) && <div className="rice-chat-links">{turn.links?.map(id => <a href={CHAT_LINKS[id].href} key={id} target={id === 'email' ? undefined : '_blank'} rel={id === 'email' ? undefined : 'noopener noreferrer'}>{CHAT_LINKS[id].label}{id !== 'email' && <span>↗</span>}</a>)}{turn.repoLinks?.map(repo => <a href={repo.href} key={repo.href} target="_blank" rel="noopener noreferrer">{repo.label}<span>↗</span></a>)}</div>}
        </article>)}
        {busy && <p className="rice-chat-thinking" role="status">Rice is checking the archive…</p>}
      </div>
      {turns.length === 1 && <div className="rice-chat-suggestions" aria-label="Suggested questions">{RICE_CHAT_CONFIG.suggestions.map(question => <button type="button" key={question} onClick={() => void sendMessage(question)}>{question}</button>)}</div>}
      <form className="rice-chat-compose" onSubmit={submit}><label className="visually-hidden" htmlFor="rice-chat-input">Type a message for Rice</label><input id="rice-chat-input" ref={inputRef} value={input} maxLength={RICE_CHAT_CONFIG.maxInputCharacters} onChange={event => setInput(event.target.value)} placeholder="Ask the archive…" disabled={busy}/><button type="submit" aria-label="Send message" disabled={busy || !input.trim()}><Send size={16}/></button></form>
      {cooldownSeconds > 0 && <p className="rice-chat-cooldown" role="status">Using archive replies for {cooldownSeconds}s.</p>}
      <p className="rice-chat-disclosure">{RICE_CHAT_CONFIG.disclosure}</p>
    </section>}
  </div>
}
