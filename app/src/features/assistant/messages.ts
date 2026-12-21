// Pure helpers on stored chat messages (from Rust, api/conversations.ts).
import type { ChatMessage, DraftCard } from '@/api/conversations'
import type { Messages } from '@/i18n'
import { codeRanges } from '@/lib/math'

/** The latest card the user can still refine: not saved, discarded or replaced (same rule as Rust's `active_card`). */
export function activeDraftMessage(messages: ChatMessage[]): ChatMessage | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    const d = messages[i].draft
    if (d && d.state !== 'saved' && !d.discarded && !d.superseded) return messages[i]
  }
  return undefined
}

/** The card can still be changed or sent to review. */
export const isActiveCard = (d: DraftCard) => d.state !== 'saved' && !d.discarded && !d.superseded

/**
 * An assistant message whose job is still working: a step is running, or the job has just started
 * (no steps yet, nothing to show). A job that failed or was stopped has an error; one that
 * finished has a card, an answer, a find list, a proposal or text. Jobs from before a restart are
 * settled by Rust at startup.
 */
export function isRunning(m: ChatMessage): boolean {
  if (m.role !== 'assistant' || m.error || m.draft || m.answer || m.find || m.proposal) return false
  if (m.steps.some((s) => s.state === 'active')) return true
  return m.steps.length === 0 && !m.text && !m.extra
}

/** D-109: tokens the provider reported; `cached` is the part of `input` it read from its cache. */
export interface TokenCount {
  input: number
  output: number
  cached: number
}

/**
 * What the given replies used together (one reply, or a conversation's): `null` when none of them has
 * a count (no model call, a provider that reports no usage, a stopped reply, or one from before 1.2.6).
 */
export function tokensOf(messages: ChatMessage[]): TokenCount | null {
  const counted = messages.filter((m) => m.inputTokens != null || m.outputTokens != null)
  if (counted.length === 0) return null
  const sum = (pick: (m: ChatMessage) => number | null) => counted.reduce((n, m) => n + (pick(m) ?? 0), 0)
  return { input: sum((m) => m.inputTokens), output: sum((m) => m.outputTokens), cached: sum((m) => m.cachedTokens) }
}

/** "12,340 tokens in (~80% cached), 856 out": the cached part is a rough share, left out below 1%. */
export function tokenNote(count: TokenCount, t: Messages): string {
  const cached = count.input > 0 ? Math.min(100, Math.round((count.cached / count.input) * 100)) : 0
  return t.assistant.message.tokens(count.input.toLocaleString(), count.output.toLocaleString(), cached || null)
}

/**
 * Whether the question was sent with 🌐: the reply after it came from, or tried, a web search (FR-LLM-AS-12).
 * While it runs, its first step says so (Rust `ask_job`: "Searching the web with …"); other step labels can
 * hold a model's name, which may contain "web".
 */
export function askedWeb(reply: ChatMessage | undefined): boolean {
  if (!reply) return false
  return reply.answer?.basis === 'web' || reply.answer?.basis === 'no_web_search' || !!reply.steps[0]?.label.startsWith('Searching the web')
}

/**
 * Turns `[n]` into a link `cite:n` for numbers that name a source; `[n](…)` is a real link and stays,
 * and code (fenced blocks, inline spans) is left as it is: `items[1]` there is no citation (Rust's
 * `markers::read`).
 */
export function markersToLinks(text: string, count: number): string {
  const link = (prose: string) =>
    prose.replace(/\[(\d{1,3})\](?!\()/g, (m, n: string) => (Number(n) >= 1 && Number(n) <= count ? `[${n}](cite:${n})` : m))
  let out = ''
  let at = 0
  for (const [from, to] of codeRanges(text)) {
    if (from < at) continue
    out += link(text.slice(at, from)) + text.slice(from, to)
    at = to
  }
  return out + link(text.slice(at))
}
