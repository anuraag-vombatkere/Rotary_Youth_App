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
  is_youth_services_director?: boolean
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

export type ProjectStatus = "ongoing" | "completed"
export type ProjectMediaType = "image" | "video"

export interface Project {
  id: string
  title: string
  description: string
  beneficiary_details: string
  status: ProjectStatus
  volunteers_count: number
  hours_contributed: number
  beneficiaries_count: number
  club_id: string
  created_by: string
  created_at: string
  updated_at: string
}

export interface ProjectMedia {
  id: string
  project_id: string
  storage_path: string
  media_type: ProjectMediaType
  display_order: number
  created_at: string
}
