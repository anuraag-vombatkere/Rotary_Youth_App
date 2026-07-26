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
  prefix?: string | null
  email: string
  club_id: string
  role: Role
  approved: boolean
  club_type?: ClubType | null
  is_youth_services_director?: boolean
  is_ilts_organiser?: boolean
  is_super_admin?: boolean
  registration_consent_at?: string | null
  declaration_accepted_at?: string | null
  consent_version?: string | null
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

export type IltsRegistrationStatus = "registered" | "present" | "absent"

export interface IltsEvent {
  id: string
  title: string
  description: string
  event_date: string
  registration_open: boolean
  registration_deadline: string | null
  created_by: string | null
  created_at: string
  num_days: number
  election_day_number: number | null
  election_enabled: boolean
}

export interface IltsRegistration {
  id: string
  ilts_event_id: string
  volunteer_id: string
  status: IltsRegistrationStatus
  approved: boolean
  created_at: string
}

export type IltsAttendanceStatus = "present" | "absent"

export interface IltsAttendanceRecord {
  id: string
  ilts_event_id: string
  volunteer_id: string
  day_number: number
  status: IltsAttendanceStatus
  created_at: string
}

export interface IltsElectionRole {
  id: string
  ilts_event_id: string
  title: string
  description: string
  created_by: string | null
  created_at: string
}

export type IltsCandidateStatus = "pending" | "approved" | "denied"

export interface IltsCandidate {
  id: string
  role_id: string
  candidate_id: string
  status: IltsCandidateStatus
  created_at: string
}

export interface IltsVoteCount {
  candidate_id: string
  votes: number
}

export interface IltsVoter {
  id: string
  ilts_event_id: string
  club_id: string
  volunteer_id: string
  created_at: string
}

export interface IltsVoterStatusRow {
  club_id: string
  volunteer_id: string
  role_id: string
  has_voted: boolean
}
