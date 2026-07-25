import { useState } from "react"
import type { ReactNode } from "react"

/**
 * Set these once the Privacy Policy / Terms of Use documents are hosted.
 * While empty, the references render as plain emphasised text instead of links.
 */
export const PRIVACY_POLICY_URL = ""
export const TERMS_OF_USE_URL = ""

function DocRef({ href, children }: { href: string; children: ReactNode }) {
  if (!href) return <span className="font-semibold text-[#54565a]">{children}</span>
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#0067c8] hover:underline font-semibold"
    >
      {children}
    </a>
  )
}

/**
 * Identifies the revision of the consent + declaration text below. Stored on
 * the profile at sign-up (`profiles.consent_version`, migration 000056).
 * Bump this whenever any wording in this file changes.
 */
export const CONSENT_VERSION = "2026-07-31"

export type ConsentItem = { id: string; label: ReactNode }

export const REGISTRATION_CONSENT_ITEMS: ConsentItem[] = [
  {
    id: "data_consent",
    label:
      "I consent to the collection, use, storage, and disclosure of my personal data for the purposes of creating and managing my account, administering volunteer and leadership programmes, coordinating events and activities, recording participation and volunteer service hours, issuing certificates where applicable, communicating programme information, and supporting the safe and effective operation of Rotary youth programmes.",
  },
  {
    id: "email_ownership",
    label:
      "I confirm that the email address provided belongs to me or that I am authorised to use it for this registration.",
  },
  {
    id: "pdpa",
    label: (
      <>
        I understand that my personal data will be handled in accordance with the Singapore Personal
        Data Protection Act (PDPA) and the platform's{" "}
        <DocRef href={PRIVACY_POLICY_URL}>Privacy Policy</DocRef>.
      </>
    ),
  },
  {
    id: "guardian_ack",
    label:
      "If I am an Interact member, I confirm that any parental or guardian acknowledgement required by my school, sponsoring Rotary Club, or programme organiser has been obtained before completing this registration.",
  },
  {
    id: "policies",
    label: (
      <>
        I have read and agree to the <DocRef href={PRIVACY_POLICY_URL}>Privacy Policy</DocRef> and{" "}
        <DocRef href={TERMS_OF_USE_URL}>Terms of Use</DocRef>.
      </>
    ),
  },
]

export const DECLARATION_ITEMS: ConsentItem[] = [
  {
    id: "accurate_info",
    label: "I confirm that the information I provide is accurate and complete.",
  },
  {
    id: "youth_protection",
    label:
      "I agree to comply with Rotary International's Youth Protection policies, the policies of my Rotary, Rotaract, or Interact Club, my school's rules (where applicable), and the Volunteer Code of Conduct while participating in activities organised through this platform.",
  },
  {
    id: "authorised_use",
    label:
      "I understand that access to this platform is intended only for authorised participants, including Interactors, Rotaractors, Rotarians, Teacher Advisers, Faculty Advisers, Rotary Advisers, volunteers, and authorised programme administrators involved in Rotary-sponsored programmes in Singapore.",
  },
  {
    id: "data_rights",
    label:
      "I understand that I may request access to or correction of my personal data, or withdraw my consent, by contacting the platform administrator or Data Protection Officer, subject to applicable legal and operational requirements.",
  },
]

export const PLATFORM_SCOPE_BLURB =
  "This platform is provided to support volunteer management, leadership development, service activities, and programme administration for Rotary Clubs in Singapore, Rotaract Clubs, Rotary-sponsored Interact Clubs (including school-based and community-based clubs), participating schools, and authorised programme administrators."

/** Tracks tick state for one checklist. `allChecked` gates the step's submit button. */
export function useConsentChecklist(items: ConsentItem[]) {
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [showError, setShowError] = useState(false)

  const allChecked = items.every((i) => checked[i.id] === true)

  function toggle(id: string, value: boolean) {
    setChecked((prev) => ({ ...prev, [id]: value }))
    if (value) setShowError(false)
  }

  return { checked, toggle, allChecked, showError, setShowError }
}

type ConsentChecklistProps = {
  items: ConsentItem[]
  checked: Record<string, boolean>
  onToggle: (id: string, value: boolean) => void
  idPrefix: string
  title: string
  intro?: ReactNode
  showError?: boolean
}

export function ConsentChecklist({
  items,
  checked,
  onToggle,
  idPrefix,
  title,
  intro,
  showError,
}: ConsentChecklistProps) {
  return (
    <div className="rounded-xl border border-[#d6d1ca] bg-[#f7a81b]/[0.04] p-4 space-y-3">
      <h3 className="text-sm font-bold text-[#17458f]">{title}</h3>
      {intro && <div className="text-xs leading-relaxed text-[#898a8d] space-y-2">{intro}</div>}

      <ul className="space-y-2.5">
        {items.map((item) => {
          const inputId = `${idPrefix}-${item.id}`
          return (
            <li key={item.id}>
              <label htmlFor={inputId} className="flex items-start gap-2.5 cursor-pointer">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checked[item.id] === true}
                  onChange={(e) => onToggle(item.id, e.target.checked)}
                  className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-[#d0cfcd] accent-[#17458f] focus:outline-none focus:ring-2 focus:ring-[#17458f]/30"
                />
                <span className="text-xs leading-relaxed text-[#54565a]">{item.label}</span>
              </label>
            </li>
          )
        })}
      </ul>

      {showError && (
        <p className="text-xs font-medium text-[#e02927] bg-[#e02927]/10 border border-[#e02927]/20 rounded-lg px-3 py-2">
          Please tick every box above to continue.
        </p>
      )}
    </div>
  )
}
