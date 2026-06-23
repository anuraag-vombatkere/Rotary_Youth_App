export type Role = "member" | "bod" | "coordinator" | "advisor" | "rotarian"
export type ClubType = "Interact" | "Rotaract" | "Rotary"
export type RegistrationStatus = "pending" | "approved" | "denied" | "attended" | "absent" | "cancellation_requested"

export interface Club {
  id: string
  club_name: string
  club_type: ClubType
}

export interface Profile {
  id: string
  full_name: string
  email: string
  club_id: string
  role: Role
  approved: boolean
  club_type?: ClubType | null
}

export interface Event {
  id: string
  title: string
  description: string
  event_date: string
  host_club_id: string
  coordinator_id: string
  is_public: boolean
  hours_allocated: number
  registration_open: boolean
  registration_deadline: string | null
}

export interface Registration {
  id: string
  event_id: string
  volunteer_id: string
  status: RegistrationStatus
  hours_clocked: number | null
  checkin_time: string | null
  checkout_time: string | null
}
