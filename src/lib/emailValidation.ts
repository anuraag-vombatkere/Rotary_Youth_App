// School-issued email addresses are not allowed at sign-up — personal email only.
// Matches any domain ending in .edu, or .edu.<country-code> (e.g. school.edu,
// students.edu.sg, moe.edu.sg, school.edu.au, school.edu.my), not just Singapore's .edu.sg.
const SCHOOL_EMAIL_PATTERN = /\.edu(\.[a-z]{2,})?$/i

export function isSchoolEmail(email: string): boolean {
  return SCHOOL_EMAIL_PATTERN.test(email.trim())
}
