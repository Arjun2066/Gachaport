export type RiceScriptedReply = { text: string; mood: 'calm' | 'curious' | 'cheerful' | 'thoughtful' | 'warm'; links: string[] }
export const ALLOWED_ORIGINS: Set<string>
export const LINK_WHITELIST: Readonly<Record<string, { label: string; href: string }>>
export function buildRiceSystemPrompt(input: { persona: string; riceAbout: string; knowledge: string; githubData: any; message?: string; history?: any[] }): string
export function compactGithubRepos(githubData: any): any[]
export function createMemoryRateLimiter(limit?: number, windowMs?: number, clock?: () => number): (ip: string) => { allowed: boolean; remaining: number; shared: boolean }
export function groqErrorDiagnostics(status: number, headers: any, payload: unknown, now?: number): Record<string, string | number | undefined>
export function getClientIp(headers: any): string
export function groqFailureResult(status: number, retryAfter?: string | null, now?: number): { status: number; fallback: true; retryAt?: number }
export function linkIdsMentionedInReply(ids: unknown, answer: string, maxLinks?: number): string[]
export function parseRetryAfter(value?: string | null, now?: number): number
export function parseRiceReply(value: unknown, maxCharacters?: number): { text: string; mood: RiceScriptedReply['mood']; links: string[] }
export function repositoryLinksForReply(value: unknown, githubData: any, answer: string, maxLinks?: number): { label: string; href: string }[]
export function sanitizeConversationHistory(history: any[], maxTurns?: number, maxCharacters?: number): { role: 'user' | 'assistant'; content: string }[]
export function scriptedReply(message: string, history?: { role?: string; text?: string }[]): RiceScriptedReply
export function selectRelevantReadmes(githubData: any, message?: string, history?: any[], maxRepositories?: number, maxCharacters?: number): { name: string; text: string }[]
export function validateMessage(value: unknown, maxCharacters?: number): { ok: true; message: string } | { ok: false; error: string }
