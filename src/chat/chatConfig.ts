/** Public client configuration. The API key belongs only in Vercel's server environment. */
export const RICE_CHAT_CONFIG = {
  endpoint: import.meta.env.VITE_RICE_CHAT_API_URL ?? '',
  maxInputCharacters: 500,
  maxHistoryTurns: 6,
  requestTimeoutMs: 9_000,
  typewriterCharactersPerSecond: 44,
  disclosure: 'Questions and recent chat context are sent to Groq, a third-party AI provider, to generate Rice’s replies. This site does not store chat messages. Vercel may retain function request metadata in platform logs under its plan; this function does not log message text.',
  suggestions: ['Tell me a joke about Arjun', 'Explain recursion simply', 'What is TEAMBrain?', 'Recommend a project for local AI'],
} as const

export const CHAT_LINKS = {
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
  neoMjsPR: { label: 'Neo.mjs PR #23641', href: 'https://github.com/neomjs/neo/pull/23641' },
} as const

export type ChatLinkId = keyof typeof CHAT_LINKS
export type RiceMood = 'calm' | 'curious' | 'cheerful' | 'thoughtful' | 'warm'
