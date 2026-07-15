import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Some users type a pronoun tag into their full name at sign-up, e.g.
// "Alex Tan (they/them)". Strip a trailing "(...)" chunk for display.
export function stripPronounTag(fullName: string): string {
  return fullName.replace(/\s*\([^)]*\)\s*$/, "").trim()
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
