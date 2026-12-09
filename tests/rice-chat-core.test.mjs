import test from 'node:test'
import assert from 'node:assert/strict'
import { ALLOWED_ORIGINS, LINK_WHITELIST, compactGithubRepos, parseRetryAfter, parseRiceReply, scriptedReply } from '../api/rice-chat-core.mjs'

test('parses a valid mood and final JSON reply', () => {
  assert.deepEqual(parseRiceReply('{"text":"Welcome.","mood":"warm","links":["github"]}'), { text: 'Welcome.', mood: 'warm', links: ['github'] })
})

test('defaults a missing or malformed mood to calm and preserves the answer', () => {
  assert.deepEqual(parseRiceReply('{"text":"Still here.","mood":"very happy"}'), { text: 'Still here.', mood: 'calm', links: [] })
  assert.deepEqual(parseRiceReply('{"text":"Still here."}'), { text: 'Still here.', mood: 'calm', links: [] })
})

test('does not surface a reasoning block embedded in final content', () => {
  assert.equal(parseRiceReply('<think>private analysis</think>{"text":"Final answer","mood":"calm"}').text, 'Final answer')
})

test('drops unknown and malformed link IDs, preserving unique approved IDs', () => {
  assert.deepEqual(parseRiceReply({ text: 'Links', links: ['github', 'evil', 'email', 'github', 3] }).links, ['github', 'email'])
  assert.deepEqual(Object.keys(LINK_WHITELIST).sort(), ['email', 'github', 'leetcode', 'linkedin', 'webProject', 'gachaportRepo', 'innohackRepo', 'locaiRepo', 'teamBrainRepo', 'sabagentsRepo', 'firstContributionsPR', 'claudeBulkheadPR', 'unslopAnythingPR'].sort())
})

test('caps generated output length', () => {
  assert.equal(parseRiceReply({ text: 'x'.repeat(40) }, 12).text.length, 12)
})

test('matches contact questions to the email and approved profiles', () => {
  assert.deepEqual(scriptedReply('How do I contact Arjun?').links, ['email', 'linkedin', 'github'])
})

test('answers featured-project questions with only whitelisted profile links', () => {
  assert.match(scriptedReply('Tell me about LocAI').text, /work in progress/i)
  assert.deepEqual(scriptedReply('Tell me about LocAI').links, ['locaiRepo'])
  const projects = scriptedReply('What projects are in the archive?')
  assert.match(projects.text, /upcoming, not built yet/i)
  assert.ok(projects.links.includes('teamBrainRepo'))
})

test('answers the supplied stack modestly and does not claim proficiency', () => {
  const reply = scriptedReply('What technologies are in the archive?')
  assert.match(reply.text, /Next.js \+ TanStack/)
  assert.match(reply.text, /not proficiency ratings/i)
})

test('matches code and project questions to archive links', () => {
  assert.ok(scriptedReply('Where is the GitHub code?').links.includes('gachaportRepo'))
})

test('matches LeetCode questions to its approved link', () => {
  assert.deepEqual(scriptedReply('Can I see LeetCode?').links, ['leetcode'])
})

test('answers confirmed education, goals, learning and contribution facts', () => {
  assert.match(scriptedReply('What is his education?').text, /VIT Vellore/)
  assert.match(scriptedReply('What are his goals?').text, /2029 placements/)
  assert.match(scriptedReply('What is he currently learning?').text, /Striver|C\+\+/i)
  const contributions = scriptedReply('What open-source contributions has he made?')
  assert.match(contributions.text, /as of December 2026/i)
  assert.deepEqual(contributions.links, ['firstContributionsPR', 'claudeBulkheadPR', 'unslopAnythingPR'])
})

test('includes only compact, uncurated public repo fields so curated notes take priority', () => {
  const data = { repositories: [
    { name: 'LocAI', description: 'old metadata', primaryLanguage: 'TypeScript', lastPushedAt: '2026-12-04T00:00:00Z', readme: 'must not be copied' },
    { name: 'NewThing', description: 'A new public repo', primaryLanguage: 'JavaScript', lastPushedAt: '2026-12-09T00:00:00Z', url: 'not included' },
  ] }
  assert.deepEqual(compactGithubRepos(data, '- **GitHub repo:** `LocAI`'), [
    { name: 'NewThing', description: 'A new public repo', primaryLanguage: 'JavaScript', lastUpdated: '2026-12-09T00:00:00Z' },
  ])
})

test('unknown facts get the exact archive fallback', () => {
  assert.match(scriptedReply('What is Arjun’s home address?').text, /^I don't have that in my archive\./)
  assert.deepEqual(scriptedReply('What is Arjun’s home address?').links, ['email'])
})

test('scripted replies never introduce non-whitelisted links', () => {
  for (const phrase of ['email', 'projects', 'skills', 'LinkedIn', 'unknown']) {
    for (const id of scriptedReply(phrase).links) assert.ok(Object.hasOwn(LINK_WHITELIST, id))
  }
})

test('parses Retry-After as seconds or an HTTP date', () => {
  const base = Date.UTC(2026, 0, 1)
  assert.equal(parseRetryAfter('12', base), base + 12_000)
  assert.equal(parseRetryAfter('1m 2s', base), base + 62_000)
  assert.equal(parseRetryAfter(new Date(base + 5000).toUTCString(), base), base + 5000)
})

test('CORS permits the Pages origin and all configured Vite fallback ports', () => {
  assert.deepEqual([...ALLOWED_ORIGINS].sort(), [
    'https://arjun2066.github.io',
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
  ].sort())
})
