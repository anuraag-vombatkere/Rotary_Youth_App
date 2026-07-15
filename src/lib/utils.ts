import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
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
