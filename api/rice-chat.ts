import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { ALLOWED_ORIGINS, buildRiceSystemPrompt, getClientIp, linkIdsMentionedInReply, parseRetryAfter, parseRiceReply, repositoryLinksForReply, validateMessage } from './rice-chat-core.mjs'

const INPUT_LIMIT = 500
const OUTPUT_LIMIT = 900
const MAX_TOKENS = 350
const MEMORY_WINDOW_MS = 60_000
const MEMORY_LIMIT = 12
const memoryBuckets = new Map<string, { count: number; expiresAt: number }>()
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
  const now = Date.now()
  for (const [key, value] of memoryBuckets) if (value.expiresAt <= now) memoryBuckets.delete(key)
  const current = memoryBuckets.get(ip)
  if (!current || current.expiresAt <= now) {
    memoryBuckets.set(ip, { count: 1, expiresAt: now + MEMORY_WINDOW_MS })
    return { allowed: true, remaining: MEMORY_LIMIT - 1, shared: false }
  }
  current.count += 1
  return { allowed: current.count <= MEMORY_LIMIT, remaining: Math.max(0, MEMORY_LIMIT - current.count), shared: false }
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
  const history = Array.isArray(body?.history) ? body.history.slice(-6).flatMap((entry: any) => {
    if (!entry || !['visitor', 'rice'].includes(entry.role) || typeof entry.text !== 'string') return []
    return [{ role: entry.role === 'visitor' ? 'user' : 'assistant', content: entry.text.slice(0, INPUT_LIMIT) }]
  }) : []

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
    const system = buildRiceSystemPrompt({ persona: persona.persona, riceAbout: riceAbout.slice(0, 3000), knowledge: knowledge.slice(0, 14_000), githubData })
    const fewShot = Array.isArray(persona.fewShot) ? persona.fewShot.flatMap((example: any) => typeof example?.visitor === 'string' && typeof example?.rice === 'string' ? [
      { role: 'user', content: example.visitor },
      { role: 'assistant', content: JSON.stringify({ text: example.rice, mood: example.mood || 'calm', links: Array.isArray(example.links) ? example.links : [] }) },
    ] : []) : []
    const result = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: system }, ...fewShot, ...history, { role: 'user', content: message }],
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
    if (remaining === 0) {
      const resetAt = parseRetryAfter(result.headers.get('x-ratelimit-reset-requests'))
      const retryAt = resetAt || parseRetryAfter(result.headers.get('retry-after'))
      if (retryAt) response.setHeader('Retry-After', String(Math.max(1, Math.ceil((retryAt - Date.now()) / 1000))))
      return json(response, 429, { fallback: true, retryAt: retryAt || undefined })
    }
    if (!result.ok) {
      const retryAt = parseRetryAfter(result.headers.get('retry-after'))
      if (result.status === 429 && retryAt) response.setHeader('Retry-After', String(Math.max(1, Math.ceil((retryAt - Date.now()) / 1000))))
      return json(response, result.status === 429 ? 429 : 502, { fallback: true, retryAt: retryAt || undefined })
    }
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
