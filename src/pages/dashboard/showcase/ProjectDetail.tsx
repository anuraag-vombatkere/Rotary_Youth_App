import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import {
  ArrowLeft, ChevronLeft, ChevronRight, Users, Clock, Heart,
  Building2, Pencil, Trash2, Play, Sparkles,
} from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/AuthContext"
import type { ProjectStatus } from "@/types"

type MediaRow = {
  id: string
  storage_path: string
  media_type: string
  display_order: number
}

type ProjectRow = {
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
  clubs: { club_name: string; club_type: string } | null
  project_media: MediaRow[]
}

function getPublicUrl(storagePath: string): string {
  const { data } = supabase.storage.from("project-media").getPublicUrl(storagePath)
  return data.publicUrl
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-SG", {
    day: "numeric", month: "long", year: "numeric",
  })
}

function MediaCarousel({ media }: { media: MediaRow[] }) {
  const sorted = [...media].sort((a, b) => a.display_order - b.display_order)
  const [current, setCurrent] = useState(0)

  if (sorted.length === 0) {
    return (
      <div className="aspect-video bg-[#17458f]/5 rounded-xl flex items-center justify-center">
        <div className="text-center text-[#17458f]/30 space-y-2">
          <Sparkles size={36} />
          <p className="text-sm font-medium">No media uploaded</p>
        </div>
      </div>
    )
  }

  const item = sorted[current]
  const url = getPublicUrl(item.storage_path)

  function prev(e: React.MouseEvent) {
    e.stopPropagation()
    setCurrent((c) => (c - 1 + sorted.length) % sorted.length)
  }

  function next(e: React.MouseEvent) {
    e.stopPropagation()
    setCurrent((c) => (c + 1) % sorted.length)
  }

  return (
    <div className="space-y-3">
      {/* Main viewer */}
      <div className="relative bg-black rounded-xl overflow-hidden aspect-video flex items-center justify-center">
        {item.media_type === "image" ? (
          <img
            src={url}
            alt={`Media ${current + 1}`}
            className="w-full h-full object-contain"
          />
        ) : (
          <video
            key={url}
            src={url}
            controls
            className="w-full h-full object-contain"
            preload="metadata"
          />
        )}

        {sorted.length > 1 && (
          <>
            <button
              onClick={prev}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={next}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors"
            >
              <ChevronRight size={20} />
            </button>
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/50 text-white text-xs px-2.5 py-1 rounded-full">
              {current + 1} / {sorted.length}
            </div>
          </>
        )}
      </div>

      {/* Thumbnail strip */}
      {sorted.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {sorted.map((m, i) => {
            const thumbUrl = getPublicUrl(m.storage_path)
            return (
              <button
                key={m.id}
                onClick={() => setCurrent(i)}
                className={`flex-shrink-0 w-16 h-12 rounded-lg overflow-hidden border-2 transition-colors ${
                  i === current ? "border-[#17458f]" : "border-transparent hover:border-[#17458f]/40"
                }`}
              >
                {m.media_type === "image" ? (
                  <img src={thumbUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-[#17458f]/10 flex items-center justify-center">
                    <Play size={14} className="text-[#17458f]" fill="currentColor" />
                  </div>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ImpactStat({
  icon: Icon,
  value,
  label,
  color,
}: {
  icon: React.ElementType
  value: number | string
  label: string
  color: string
}) {
  return (
    <div className="bg-white rounded-xl border border-[#d6d1ca] p-4 flex items-start gap-3">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon size={18} className="text-white" />
      </div>
      <div>
        <p className="text-xl font-bold text-[#17458f]">{typeof value === "number" ? value.toLocaleString() : value}</p>
        <p className="text-xs text-[#898a8d] font-medium">{label}</p>
      </div>
    </div>
  )
}

export function ProjectDetail() {
  const { projectId } = useParams<{ projectId: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [project, setProject] = useState<ProjectRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const role = profile?.role
  const canEdit = role === "bod" && project && profile?.club_id === project.club_id
  const canModerate = role === "advisor" || role === "rotarian"
  const backUrl = profile ? `/dashboard/${profile.role}/showcase` : "/dashboard"

  useEffect(() => {
    if (!projectId) return
    async function load() {
      const { data, error } = await supabase
        .from("projects")
        .select(`
          *,
          clubs(club_name, club_type),
          project_media(id, storage_path, media_type, display_order)
        `)
        .eq("id", projectId)
        .single()

      if (error) setError(error.message)
      else setProject(data as ProjectRow)
      setLoading(false)
    }
    load()
  }, [projectId])

  async function handleDelete() {
    if (!project) return
    setIsDeleting(true)
    const { error } = await supabase.from("projects").delete().eq("id", project.id)
    setIsDeleting(false)
    if (!error) navigate(backUrl)
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-5">
          <div className="h-6 bg-[#d6d1ca] rounded w-24 animate-pulse" />
          <div className="aspect-video bg-[#d6d1ca] rounded-xl animate-pulse" />
          <div className="space-y-3">
            <div className="h-8 bg-[#d6d1ca] rounded w-2/3 animate-pulse" />
            <div className="h-4 bg-[#d6d1ca] rounded w-full animate-pulse" />
            <div className="h-4 bg-[#d6d1ca] rounded w-4/5 animate-pulse" />
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error || !project) {
    return (
      <DashboardLayout>
        <div className="p-4 sm:p-6 max-w-3xl mx-auto">
          <button
            onClick={() => navigate(backUrl)}
            className="inline-flex items-center gap-1.5 text-sm text-[#898a8d] hover:text-[#17458f] mb-6 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to showcase
          </button>
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-xl p-5">
            <p className="text-sm font-semibold text-[#e02927]">
              {error ?? "Project not found"}
            </p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const isInteract = project.clubs?.club_type === "Interact"
  const isRotaract = project.clubs?.club_type === "Rotaract"
  const hasImpact =
    project.volunteers_count > 0 ||
    project.hours_contributed > 0 ||
    project.beneficiaries_count > 0

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
        {/* Back + actions bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => navigate(backUrl)}
            className="inline-flex items-center gap-1.5 text-sm text-[#898a8d] hover:text-[#17458f] transition-colors"
          >
            <ArrowLeft size={14} />
            Back to showcase
          </button>

          <div className="flex items-center gap-2">
            {canEdit && (
              <button
                onClick={() => navigate(`/dashboard/bod/showcase/${project.id}/edit`)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#17458f] text-[#17458f] hover:bg-[#17458f] hover:text-white transition-colors"
              >
                <Pencil size={12} />
                Edit
              </button>
            )}
            {(canEdit || canModerate) && (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#898a8d]">Are you sure?</span>
                  <button
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#e02927] text-white disabled:opacity-50"
                  >
                    {isDeleting ? "Deleting…" : "Yes, delete"}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-[#898a8d] hover:text-[#54565a]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white transition-colors"
                >
                  <Trash2 size={12} />
                  {canModerate && !canEdit ? "Remove" : "Delete"}
                </button>
              )
            )}
          </div>
        </div>

        {/* Media carousel */}
        <MediaCarousel media={project.project_media} />

        {/* Header info */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                isRotaract
                  ? "bg-[#901f93]/15 text-[#901f93]"
                  : isInteract
                  ? "bg-[#0067c8]/10 text-[#17458f]"
                  : "bg-[#17458f]/10 text-[#17458f]"
              }`}
            >
              <span className="inline-flex items-center gap-1">
                <Building2 size={10} />
                {project.clubs?.club_name ?? "Unknown Club"}
              </span>
            </span>
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                project.status === "ongoing"
                  ? "bg-[#f7a81b]/15 text-[#f7a81b]"
                  : "bg-[#009739]/15 text-[#009739]"
              }`}
            >
              {project.status === "ongoing" ? "Ongoing" : "Completed"}
            </span>
            <span className="text-xs text-[#b1b1b1]">
              {formatDate(project.created_at)}
            </span>
          </div>

          <h1 className="text-2xl font-bold text-[#17458f] leading-tight">{project.title}</h1>

          {project.description && (
            <p className="text-[#54565a] text-sm leading-relaxed whitespace-pre-wrap">
              {project.description}
            </p>
          )}
        </div>

        {/* Impact stats */}
        {hasImpact && (
          <div>
            <h2 className="text-sm font-bold text-[#17458f] uppercase tracking-wide mb-3">
              Impact
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {project.volunteers_count > 0 && (
                <ImpactStat
                  icon={Users}
                  value={project.volunteers_count}
                  label="Volunteers"
                  color="bg-[#17458f]"
                />
              )}
              {project.hours_contributed > 0 && (
                <ImpactStat
                  icon={Clock}
                  value={`${Number(project.hours_contributed).toLocaleString()} hrs`}
                  label="Hours Contributed"
                  color="bg-[#f7a81b]"
                />
              )}
              {project.beneficiaries_count > 0 && (
                <ImpactStat
                  icon={Heart}
                  value={project.beneficiaries_count}
                  label="Beneficiaries"
                  color="bg-[#e02927]"
                />
              )}
            </div>
          </div>
        )}

        {/* Beneficiary details */}
        {project.beneficiary_details && (
          <div className="bg-white rounded-xl border border-[#d6d1ca] p-5 space-y-2">
            <h2 className="text-sm font-bold text-[#17458f] uppercase tracking-wide">
              Beneficiary Details
            </h2>
            <p className="text-[#54565a] text-sm leading-relaxed whitespace-pre-wrap">
              {project.beneficiary_details}
            </p>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
