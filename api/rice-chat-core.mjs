export const MOODS = new Set(['calm', 'curious', 'cheerful', 'thoughtful', 'warm'])
export const ALLOWED_ORIGINS = new Set(['https://arjun2066.github.io', 'http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'])
export const LINK_WHITELIST = Object.freeze({
  github: { label: 'GitHub', href: 'https://github.com/Arjun2066' },
  leetcode: { label: 'LeetCode', href: 'https://leetcode.com/u/Arjunverma07/' },
  linkedin: { label: 'LinkedIn', href: 'https://www.linkedin.com/in/arjun-verma-100a26393/' },
  email: { label: 'Email Arjun', href: 'mailto:vineetaarjun123@gmail.com' },
  webProject: { label: 'Web Project', href: 'https://arjun2066.github.io/WEB_PROJECT/' },
})

export function parseRiceReply(value, maxCharacters = 900) {
  let parsed = null
  if (typeof value === 'string') {
    const clean = value.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
    try { parsed = JSON.parse(clean) } catch { parsed = { text: clean } }
  } else if (value && typeof value === 'object') parsed = value
  const text = typeof parsed?.text === 'string'
    ? parsed.text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, maxCharacters)
    : ''
  const mood = MOODS.has(parsed?.mood) ? parsed.mood : 'calm'
  const links = Array.isArray(parsed?.links)
    ? [...new Set(parsed.links.filter(id => typeof id === 'string' && Object.hasOwn(LINK_WHITELIST, id)))]
    : []
  return { text, mood, links }
}

export function scriptedReply(message) {
  const q = String(message || '').toLowerCase()
  const unknown = { text: "I don't have that in my archive. Send my developer a note by email, traveller.", mood: 'thoughtful', links: ['email'] }
  if (/\b(good at|skill level|proficien|experience|years of|education|degree|employer|job|role|focus|goal|currently learning|open.?source|home address|phone|salary|private repo)\b/.test(q)) return unknown
  if (/\b(email|contact|reach|message)\b/.test(q)) return { text: 'The email route is ready, and Arjun’s public LinkedIn and GitHub profiles are in the archive. Choose a channel for your next step.', mood: 'warm', links: ['email', 'linkedin', 'github'] }
  if (/\b(leetcode|dsa|algorithm)\b/.test(q)) return { text: 'The LeetCode profile is listed in the archive, traveller. Open it to explore the public coding profile.', mood: 'curious', links: ['leetcode'] }
  if (/\b(linkedin|professional profile)\b/.test(q)) return { text: 'Here is the public LinkedIn profile saved in the archive. Open it to continue your journey.', mood: 'warm', links: ['linkedin'] }
  if (/\b(locai)\b/.test(q)) return { text: "LocAI's README describes a browser-based AI research workspace for documents, semantic search, and locally running models; it marks the project work in progress. Open the GitHub profile to inspect the draft.", mood: 'curious', links: ['github'] }
  if (/\b(floodguard|innohack)\b/.test(q)) return { text: "The Innohack_hackathon README introduces FloodGuard AI as an AI-powered flood-prediction, early-warning, and safe-evacuation system. This summary is marked DRAFT - verify; open GitHub to inspect the source.", mood: 'curious', links: ['github'] }
  if (/\b(sabagents)\b/.test(q)) return { text: 'Sabagents’ README describes a shared coordination and development layer for developers and AI agents. Its summary is DRAFT - verify; open GitHub to explore the source.', mood: 'curious', links: ['github'] }
  if (/\b(skill|stack|technolog(?:y|ies)|tech|language)\b/.test(q)) return { text: 'Arjun supplied Next.js + TanStack as his stack. GitHub language records list C, C++, CSS, HTML, JavaScript, Python, and TypeScript; Dockerfile appears as a repository language category. These records are not proficiency ratings—browse GitHub for the source.', mood: 'thoughtful', links: ['github'] }
  if (/\b(projects?|repos?|code|github|source)\b/.test(q)) return { text: 'The archive has draft notes for Innohack_hackathon, LocAI, and Sabagents, each marked DRAFT - verify. Open the GitHub profile to inspect their source.', mood: 'curious', links: ['github'] }
  if (/\b(who is arjun|about arjun|who is he)\b/.test(q)) return { text: 'Arjun Verma is the name recorded in this archive, traveller. His supplied stack is Next.js + TanStack. Shall we open his GitHub profile?', mood: 'warm', links: ['github'] }
  return unknown
}

export function parseRetryAfter(value, now = Date.now()) {
  if (!value) return 0
  const seconds = Number(value)
  if (Number.isFinite(seconds) && seconds >= 0) return now + seconds * 1000
  const duration = String(value).match(/^(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+(?:\.\d+)?)s)?$/i)
  if (duration && duration.slice(1).some(Boolean)) return now + ((Number(duration[1]) || 0) * 3600 + (Number(duration[2]) || 0) * 60 + (Number(duration[3]) || 0)) * 1000
  const date = Date.parse(value)
  return Number.isFinite(date) ? Math.max(now, date) : 0
}

export function getClientIp(headers) {
  const get = name => typeof headers?.get === 'function' ? headers.get(name) : headers?.[name] || headers?.[name.toLowerCase()]
  const forwarded = get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || get('x-real-ip') || 'unknown'
}
