// MOE / school-issued email addresses are not allowed at sign-up — personal email only.
// Matches any subdomain ending in .edu.sg (e.g. students.edu.sg, moe.edu.sg, xyz.edu.sg).
const SCHOOL_EMAIL_PATTERN = /\.edu\.sg$/i

export function isSchoolEmail(email: string): boolean {
  return SCHOOL_EMAIL_PATTERN.test(email.trim())
}
