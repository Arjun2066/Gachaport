export const MOODS = new Set(['calm', 'curious', 'cheerful', 'thoughtful', 'warm'])
export const ALLOWED_ORIGINS = new Set(['https://arjun2066.github.io', 'http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'])
export const LINK_WHITELIST = Object.freeze({
  github: { label: 'GitHub', href: 'https://github.com/Arjun2066' },
  leetcode: { label: 'LeetCode', href: 'https://leetcode.com/u/Arjunverma07/' },
  linkedin: { label: 'LinkedIn', href: 'https://www.linkedin.com/in/arjun-verma-100a26393/' },
  email: { label: 'Email Arjun', href: 'mailto:vineetaarjun123@gmail.com' },
  webProject: { label: 'Web Project', href: 'https://arjun2066.github.io/WEB_PROJECT/' },
  gachaportRepo: { label: 'Gachaport repository', href: 'https://github.com/Arjun2066/Gachaport' },
  innohackRepo: { label: 'Innohack_hackathon repository', href: 'https://github.com/Arjun2066/Innohack_hackathon' },
  locaiRepo: { label: 'LocAI repository', href: 'https://github.com/Arjun2066/LocAI' },
  teamBrainRepo: { label: 'TEAMBrain repository', href: 'https://github.com/Arjun2066/TEAMBrain' },
  sabagentsRepo: { label: 'Sabagents repository', href: 'https://github.com/Arjun2066/Sabagents' },
  firstContributionsPR: { label: 'firstcontributions PR #129187', href: 'https://github.com/firstcontributions/first-contributions/pull/129187' },
  claudeBulkheadPR: { label: 'claude-bulkhead PR #26', href: 'https://github.com/dooly6276/claude-bulkhead/pull/26' },
  unslopAnythingPR: { label: 'unslop-anything PR #816', href: 'https://github.com/erkamyaman/unslop-anything/pull/816' },
})

/** Return compact public repo metadata not already covered by the curated archive. */
export function compactGithubRepos(githubData, curatedKnowledge = '') {
  const curatedNames = new Set([...String(curatedKnowledge).matchAll(/^\s*-\s*\*\*GitHub repo:\*\*\s*`([^`]+)`/gim)].map(match => match[1].trim().toLowerCase()))
  const repositories = Array.isArray(githubData?.repositories) ? githubData.repositories : []
  return repositories
    .filter(repo => typeof repo?.name === 'string' && repo.name.trim() && !curatedNames.has(repo.name.trim().toLowerCase()))
    .sort((a, b) => String(b.lastPushedAt || '').localeCompare(String(a.lastPushedAt || '')))
    .slice(0, 100)
    .map(repo => ({
      name: repo.name.trim(),
      description: typeof repo.description === 'string' ? repo.description.slice(0, 500) : '',
      primaryLanguage: typeof repo.primaryLanguage === 'string' ? repo.primaryLanguage : null,
      lastUpdated: typeof repo.lastPushedAt === 'string' ? repo.lastPushedAt : null,
    }))
}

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
  if (/\b(good at|skill level|proficien|years of experience|employer|home address|phone|salary|private repo|private information)\b/.test(q)) return unknown
  if (/\b(open.?source|contributions?|pull requests?|\bprs?\b)/.test(q)) return { text: 'As of December 2026, firstcontributions #129187 and claude-bulkhead #26 are merged; Neo.mjs #23641, productivity #9, SkillHawk #298, and Open-Agents #2715 are open. github.json also records unslop-anything #816 as merged, without a status date. Open the linked contribution records to explore.', mood: 'curious', links: ['firstContributionsPR', 'claudeBulkheadPR', 'unslopAnythingPR'] }
  if (/\b(contacts? manager)\b/.test(q)) return { text: 'Contacts Manager is marked done in the archive, traveller. No repository link or technical details are recorded for it.', mood: 'warm', links: [] }
  if (/\b(components library)\b/.test(q)) return { text: 'Components Library is upcoming, not built yet. I do not have a repository link for it in the archive.', mood: 'thoughtful', links: [] }
  if (/\b(multi[- ]contribution graph)\b/.test(q)) return { text: 'Multi-Contribution Graph is upcoming, not built yet. I do not have a repository link for it in the archive.', mood: 'thoughtful', links: [] }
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
