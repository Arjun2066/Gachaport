import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MessageCircle, Send, X } from 'lucide-react'
import { CHAT_LINKS, RICE_CHAT_CONFIG, type ChatLinkId, type RiceMood } from './chatConfig'
import './rice-chat.css'

type LinkId = ChatLinkId
type RiceReply = { text: string; mood: RiceMood; links: LinkId[] }
type Turn = { id: number; role: 'visitor' | 'rice'; text: string; mood?: RiceMood; links?: LinkId[]; typing?: boolean }
const moods: Record<RiceMood, { label: string; mark: string }> = {
  calm: { label: 'Calm', mark: '◌' }, curious: { label: 'Curious', mark: '✧' }, cheerful: { label: 'Cheerful', mark: '✦' }, thoughtful: { label: 'Thoughtful', mark: '…' }, warm: { label: 'Warm', mark: '♡' },
}
const opening: Turn = { id: 1, role: 'rice', text: 'Welcome to the archive, traveller. What would you like to explore?', mood: 'warm', links: [] }

function scripted(message: string): RiceReply {
  const q = message.toLowerCase()
  if (/email|contact|reach|message/.test(q)) return { text: 'The transmission channel is ready. You can write to Arjun or explore the public profiles below.', mood: 'warm', links: ['email', 'linkedin', 'github'] }
  if (/leetcode|dsa|algorithm/.test(q)) return { text: 'The public coding profile is listed in the archive. I can guide you there.', mood: 'curious', links: ['leetcode'] }
  if (/linkedin|professional profile/.test(q)) return { text: 'Here is the public professional profile saved in this archive.', mood: 'warm', links: ['linkedin'] }
  if (/project|repo|code|github|source/.test(q)) return { text: 'The project archive is the best place to browse verified work. The public code profile is here too.', mood: 'curious', links: ['github', 'webProject'] }
  if (/skill|stack|technology|tech/.test(q)) return { text: 'The Skills archive lists the technologies recorded for this portfolio. I will not guess at anything beyond those entries.', mood: 'thoughtful', links: ['github'] }
  return { text: 'I do not have a verified archive entry for that yet. You can browse Arjun’s public profile or send a note by email.', mood: 'thoughtful', links: ['github', 'email'] }
}

function safeReply(value: unknown): { text: string; mood: RiceMood; links: LinkId[] } | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  if (typeof item.text !== 'string' || !item.text.trim()) return null
  const allowed: LinkId[] = ['github', 'leetcode', 'linkedin', 'email', 'webProject']
  const mood = typeof item.mood === 'string' && Object.hasOwn(moods, item.mood) ? item.mood as RiceMood : 'calm'
  const links = Array.isArray(item.links) ? [...new Set(item.links.filter((id): id is LinkId => typeof id === 'string' && allowed.includes(id as LinkId)))] : []
  return { text: item.text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 900), mood, links }
}

export default function RiceChat({ hidden = false, onMood }: { hidden?: boolean; onMood?: (mood: RiceMood) => void }) {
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

  const typeReply = (reply: RiceReply, id: number) => {
    setTurns(current => [...current, { id, role: 'rice', text: '', mood: reply.mood, links: reply.links, typing: true }])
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
          {turn.role === 'rice' && turn.links && turn.links.length > 0 && !turn.typing && <div className="rice-chat-links">{turn.links.map(id => <a href={CHAT_LINKS[id].href} key={id} target={id === 'email' ? undefined : '_blank'} rel={id === 'email' ? undefined : 'noopener noreferrer'}>{CHAT_LINKS[id].label}{id !== 'email' && <span>↗</span>}</a>)}</div>}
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
