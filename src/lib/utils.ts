import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Supabase Edge Function invocations surface HTTP errors as a generic
// FunctionsHttpError with the real message buried in `error.context` (the
// raw Response) rather than `error.message`. Unwrap it so callers can show
// the actual reason (e.g. "Not authorized to deny this account").
export async function extractFunctionErrorMessage(error: { message: string }): Promise<string> {
  let msg = error.message
  try {
    const ctx = (error as unknown as { context?: Response }).context
    if (ctx) {
      const body = await ctx.json()
      if (body?.error) msg = body.error
    }
  } catch {
    // ignore parse errors, fall back to error.message
  }
  return msg
}

// Prepends profiles.prefix (Mr/Mrs/Ms/Doctor/Professor) to full_name for
// display. Rows created before the prefix column existed may already have
// their title baked into full_name itself (see migration 000063) — those
// have no separate prefix value, so this just renders full_name unchanged.
export function formatDisplayName(person: { full_name: string; prefix?: string | null }): string {
  return person.prefix ? `${person.prefix} ${person.full_name}` : person.full_name
}

const HONORIFIC_PREFIX = /^(mr|mrs|ms|miss|mx|dr|prof|sir|madam)\.?\s+/i

// Some users type a pronoun/honorific into their full name at sign-up, either
// as a leading title ("Mr John Tan") or a trailing tag ("Alex Tan (they/them)").
// Strip both for display.
export function stripPronounTag(fullName: string): string {
  return fullName
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(HONORIFIC_PREFIX, "")
    .trim()
}

// First + last name initials only — ignores middle names and any trailing
// pronoun tag, so "Mary Jane Smith" and "Alex Tan (they/them)" both produce
// the initials of the first and last name, not a middle word or a pronoun.
export function getInitials(fullName: string): string {
  const words = stripPronounTag(fullName).split(" ").filter(Boolean)
  if (words.length === 0) return "?"
  const first = words[0][0]
  const last = words[words.length - 1][0]
  return (words.length > 1 ? first + last : first).toUpperCase()
}
