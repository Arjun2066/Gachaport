import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { ALLOWED_ORIGINS, buildRiceSystemPrompt, classifyConversationMode, createMemoryRateLimiter, getClientIp, groqErrorDiagnostics, groqFailureResult, groqRateLimitRetryAt, historyForConversationMode, linkIdsMentionedInReply, parseRiceReply, repositoryLinksForReply, sanitizeConversationHistory, selectRelevantFewShotExamples, validateMessage } from './rice-chat-core.mjs'

const INPUT_LIMIT = 500
const OUTPUT_LIMIT = 900
const MAX_TOKENS = 500
const MEMORY_WINDOW_MS = 60_000
const MEMORY_LIMIT = 12
const checkMemoryRateLimit = createMemoryRateLimiter(MEMORY_LIMIT, MEMORY_WINDOW_MS)
const personaPromise = readFile(resolve(process.cwd(), 'src/chat/rice-persona.json'), 'utf8').then(JSON.parse).catch(() => ({ persona: 'You are Rice, a kind archive guide. Do not invent facts. Say when the archive does not know.' }))
const knowledgePromise = readFile(resolve(process.cwd(), 'knowledge/about.md'), 'utf8').catch(() => 'The curated portfolio archive is unavailable. Do not invent personal or project facts; use the unknown-fact reply and approved email link.')
const riceAboutPromise = readFile(resolve(process.cwd(), 'knowledge/rice-about.md'), 'utf8').catch(() => 'Rice is the fictional guide character for Arjun Verma’s portfolio.')

function json(response: { status: (n: number) => unknown; setHeader: (name: string, value: string) => unknown; end: (value: string) => unknown }, status: number, body: unknown) {
  response.status(status)
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  response.end(JSON.stringify(body))
}

async function checkRateLimit(ip: string) {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN
  if (redisUrl && redisToken) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip))
    const keyHash = [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('').slice(0, 24)
    const key = `rice-chat:rate:${keyHash}:${Math.floor(Date.now() / MEMORY_WINDOW_MS)}`
    const result = await fetch(`${redisUrl.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${redisToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([['INCR', key], ['EXPIRE', key, 90]]),
      signal: AbortSignal.timeout(1200),
    })
    if (!result.ok) throw new Error('Rate-limit store unavailable')
    const values = await result.json() as Array<{ result?: number }>
    return { allowed: Number(values?.[0]?.result ?? 1) <= MEMORY_LIMIT, remaining: Math.max(0, MEMORY_LIMIT - Number(values?.[0]?.result ?? 1)), shared: true }
  }
  return checkMemoryRateLimit(ip)
}

export default async function handler(request: any, response: any) {
  const header = (name: string) => typeof request.headers?.get === 'function' ? request.headers.get(name) : request.headers?.[name] || request.headers?.[name.toLowerCase()] || ''
  const origin = header('origin') || ''
  if (ALLOWED_ORIGINS.has(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin)
    response.setHeader('Vary', 'Origin')
    response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    response.setHeader('Access-Control-Expose-Headers', 'Retry-After, X-RateLimit-Remaining, X-Groq-Requests-Remaining')
    response.setHeader('Access-Control-Max-Age', '86400')
  }
  if (request.method === 'OPTIONS') return response.status(204).end()
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json(response, 403, { error: 'origin_not_allowed' })
  if (request.method !== 'POST') return json(response, 405, { error: 'method_not_allowed' })
  if (!process.env.GROQ_API_KEY) return json(response, 503, { fallback: true })
  const contentLength = Number(header('content-length'))
  if (contentLength > 12_000) return json(response, 413, { error: 'request_too_large' })

  let body: any
  try {
    if (typeof request.json === 'function') body = await request.json()
    else if (request.body && typeof request.body === 'object') body = request.body
    else if (typeof request.body === 'string') body = JSON.parse(request.body)
    else body = {}
  } catch { return json(response, 400, { error: 'invalid_request' }) }
  const validatedMessage = validateMessage(body?.message, INPUT_LIMIT)
  if (!validatedMessage.ok) return json(response, validatedMessage.error === 'message_too_long' ? 413 : 400, { error: validatedMessage.error })
  const message = validatedMessage.message
  const history = sanitizeConversationHistory(body?.history, 6, INPUT_LIMIT)
  const recentContext = history.map((turn: { role: string; content: string }) => ({ role: turn.role === 'user' ? 'visitor' : 'rice', text: turn.content }))

  try {
    const rate = await checkRateLimit(getClientIp(request.headers))
    response.setHeader('X-RateLimit-Remaining', String(rate.remaining))
    if (!rate.allowed) return json(response, 429, { fallback: true, retryAfter: 60 })
  } catch {
    // If shared Redis is configured but unavailable, fail closed and let the client use scripts.
    if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) return json(response, 503, { fallback: true })
  }

  const baseUrl = (process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '')
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-20b'
  const configuredTokens = Number(process.env.GROQ_MAX_TOKENS)
  const configuredTemperature = Number(process.env.GROQ_TEMPERATURE)
  const maxTokens = Math.min(900, Math.max(256, Number.isFinite(configuredTokens) && configuredTokens > 0 ? configuredTokens : MAX_TOKENS))
  const temperature = Math.min(2, Math.max(0, Number.isFinite(configuredTemperature) ? configuredTemperature : 0.2))
  try {
    const [persona, knowledge, riceAbout, githubData] = await Promise.all([
      personaPromise,
      knowledgePromise,
      riceAboutPromise,
      readFile(resolve(process.cwd(), 'github.json'), 'utf8').then(JSON.parse).catch(() => ({})),
    ])
    const mode = classifyConversationMode(message, recentContext, githubData)
    const contextHistory = historyForConversationMode(mode, message, recentContext)
    const modelHistory = contextHistory.map((turn: { role: string; text: string }) => ({ role: turn.role === 'visitor' ? 'user' : 'assistant', content: turn.text }))
    const system = buildRiceSystemPrompt({ persona: persona.persona, riceAbout, knowledge, githubData, message, history: contextHistory, mode })
    const fewShot = mode === 'GENERAL' ? [] : selectRelevantFewShotExamples(persona.fewShot, message, contextHistory).flatMap((example: any) => typeof example?.visitor === 'string' && typeof example?.rice === 'string' ? [
      { role: 'user', content: example.visitor },
      { role: 'assistant', content: JSON.stringify({ text: example.rice, mood: example.mood || 'calm', links: Array.isArray(example.links) ? example.links : [], repositories: Array.isArray(example.repositories) ? example.repositories : [] }) },
    ] : []) : []
    const result = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: system }, ...fewShot, ...modelHistory, { role: 'user', content: message }],
        max_completion_tokens: maxTokens,
        temperature,
        reasoning_effort: process.env.GROQ_REASONING_EFFORT || 'low',
        reasoning_format: 'hidden',
        response_format: { type: 'json_object' },
      }),
      signal: AbortSignal.timeout(8000),
    })
    const remaining = Number(result.headers.get('x-ratelimit-remaining-requests'))
    if (Number.isFinite(remaining)) response.setHeader('X-Groq-Requests-Remaining', String(Math.max(0, remaining)))
    if (!result.ok) {
      const errorPayload = await result.json().catch(() => null)
      const diagnostics = groqErrorDiagnostics(result.status, result.headers, errorPayload)
      console.warn('[rice-chat] Groq API returned an error', { stage: 'groq_response', model, ...diagnostics })
      const failure = groqFailureResult(result.status, result.headers.get('retry-after'))
      const retryAt = result.status === 429 ? groqRateLimitRetryAt(result.headers, errorPayload) : failure.retryAt
      if (result.status === 429 && retryAt) response.setHeader('Retry-After', String(Math.max(1, Math.ceil((retryAt - Date.now()) / 1000))))
      return json(response, failure.status, { fallback: true, retryAt })
    }
    // Zero remaining means the successful response used the last request in the provider's window;
    // it is not itself an error. Only a non-2xx provider status should trigger the fallback.
    const payload = await result.json() as any
    // Groq hidden reasoning mode keeps chain-of-thought out of content. Read only final message.content.
    const finalContent = payload?.choices?.[0]?.message?.content
    const parsed = parseRiceReply(finalContent, OUTPUT_LIMIT)
    if (!parsed.text) return json(response, 502, { fallback: true })
    const repoLinks = repositoryLinksForReply(finalContent, githubData, parsed.text, 3)
    const links = linkIdsMentionedInReply(parsed.links, parsed.text, Math.max(0, 3 - repoLinks.length))
    return json(response, 200, { text: parsed.text, mood: parsed.mood, links, repoLinks })
  } catch {
    return json(response, 502, { fallback: true })
  }
}
