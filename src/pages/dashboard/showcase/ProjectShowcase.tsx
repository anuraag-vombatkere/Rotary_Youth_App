import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Plus, Search, Users, Clock, Heart, Play, Sparkles, Trash2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Input } from "@/components/ui/input"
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

type FilterTab = "all" | "ongoing" | "completed"

function getPublicUrl(storagePath: string): string {
  const { data } = supabase.storage.from("project-media").getPublicUrl(storagePath)
  return data.publicUrl
}

function CardSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden animate-pulse">
      <div className="aspect-[4/3] bg-[#d6d1ca]" />
      <div className="p-4 space-y-2">
        <div className="flex gap-2">
          <div className="h-5 bg-[#d6d1ca] rounded-full w-28" />
          <div className="h-5 bg-[#d6d1ca] rounded-full w-16" />
        </div>
        <div className="h-5 bg-[#d6d1ca] rounded w-4/5" />
        <div className="h-4 bg-[#d6d1ca] rounded w-2/3" />
        <div className="flex gap-3 pt-1">
          <div className="h-4 bg-[#d6d1ca] rounded w-16" />
          <div className="h-4 bg-[#d6d1ca] rounded w-16" />
          <div className="h-4 bg-[#d6d1ca] rounded w-16" />
        </div>
      </div>
    </div>
  )
}

function ProjectCard({
  project,
  onDelete,
}: {
  project: ProjectRow
  onDelete: (id: string) => void
}) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const role = profile?.role
  const canEdit = role === "bod" && profile?.club_id === project.club_id
  const canModerate = role === "advisor" || role === "rotarian"

  const firstMedia = [...project.project_media].sort((a, b) => a.display_order - b.display_order)[0]
  const hasImage = firstMedia?.media_type === "image"
  const hasVideo = firstMedia?.media_type === "video"
  const thumbnailUrl = firstMedia ? getPublicUrl(firstMedia.storage_path) : null

  const isInteract = project.clubs?.club_type === "Interact"
  const isRotaract = project.clubs?.club_type === "Rotaract"

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation()
    setIsDeleting(true)
    const { error } = await supabase.from("projects").delete().eq("id", project.id)
    setIsDeleting(false)
    if (!error) onDelete(project.id)
  }

  return (
    <div
      className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden hover:shadow-md transition-shadow cursor-pointer group"
      onClick={() => navigate(`/dashboard/showcase/${project.id}`)}
    >
      {/* Thumbnail */}
      <div className="relative aspect-[4/3] bg-gradient-to-br from-[#17458f]/10 to-[#f7a81b]/10 overflow-hidden">
        {hasImage && thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={project.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : hasVideo && thumbnailUrl ? (
          <div className="w-full h-full flex items-center justify-center bg-[#17458f]/5">
            <div className="w-14 h-14 rounded-full bg-[#17458f]/80 flex items-center justify-center">
              <Play size={24} className="text-white ml-1" fill="white" />
            </div>
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#17458f]/30">
            <Sparkles size={32} />
            <span className="text-xs font-medium">No media yet</span>
          </div>
        )}

        {/* Status badge overlay */}
        <div className="absolute top-2.5 right-2.5">
          <span
            className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wide shadow-sm ${
              project.status === "ongoing"
                ? "bg-[#f7a81b] text-[#17458f]"
                : "bg-[#009739] text-white"
            }`}
          >
            {project.status}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-2.5">
        {/* Club badge */}
        <span
          className={`inline-block text-xs font-medium px-2.5 py-0.5 rounded-full ${
            isRotaract
              ? "bg-[#901f93]/15 text-[#901f93]"
              : isInteract
              ? "bg-[#0067c8]/10 text-[#17458f]"
              : "bg-[#17458f]/10 text-[#17458f]"
          }`}
        >
          {project.clubs?.club_name ?? "Unknown Club"}
        </span>

        {/* Title */}
        <h3 className="text-[#17458f] font-semibold text-sm leading-snug line-clamp-2">
          {project.title}
        </h3>

        {/* Description */}
        {project.description && (
          <p className="text-xs text-[#898a8d] line-clamp-2 leading-relaxed">
            {project.description}
          </p>
        )}

        {/* Impact stats */}
        <div className="flex items-center gap-3 pt-0.5 border-t border-[#d6d1ca]/50">
          {project.volunteers_count > 0 && (
            <div className="flex items-center gap-1 text-xs text-[#54565a]">
              <Users size={11} className="text-[#17458f]" />
              <span>{project.volunteers_count.toLocaleString()}</span>
            </div>
          )}
          {project.hours_contributed > 0 && (
            <div className="flex items-center gap-1 text-xs text-[#54565a]">
              <Clock size={11} className="text-[#f7a81b]" />
              <span>{Number(project.hours_contributed).toLocaleString()} hrs</span>
            </div>
          )}
          {project.beneficiaries_count > 0 && (
            <div className="flex items-center gap-1 text-xs text-[#54565a]">
              <Heart size={11} className="text-[#e02927]" />
              <span>{project.beneficiaries_count.toLocaleString()}</span>
            </div>
          )}
          {project.volunteers_count === 0 && project.hours_contributed === 0 && project.beneficiaries_count === 0 && (
            <span className="text-xs text-[#b1b1b1] italic">No impact stats yet</span>
          )}
        </div>

        {/* Actions (BOD + moderators only) */}
        {(canEdit || canModerate) && (
          <div
            className="pt-1 border-t border-[#d6d1ca]/50"
            onClick={(e) => e.stopPropagation()}
          >
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#898a8d] flex-1">
                  {canModerate && !canEdit ? "Remove this project?" : "Delete this project?"}
                </span>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#e02927] text-white disabled:opacity-50"
                >
                  {isDeleting ? "Deleting…" : "Yes, delete"}
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-[#898a8d] hover:text-[#54565a] px-2"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                {canEdit && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      navigate(`/dashboard/bod/showcase/${project.id}/edit`)
                    }}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#17458f] text-[#17458f] hover:bg-[#17458f] hover:text-white transition-colors"
                  >
                    Edit
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setConfirmDelete(true)
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white transition-colors"
                >
                  <Trash2 size={11} />
                  {canModerate && !canEdit ? "Remove" : "Delete"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function ProjectShowcase() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [projects, setProjects] = useState<ProjectRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterTab>("all")
  const [search, setSearch] = useState("")

  const isBod = profile?.role === "bod"

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("projects")
        .select(`
          *,
          clubs(club_name, club_type),
          project_media(id, storage_path, media_type, display_order)
        `)
        .order("created_at", { ascending: false })

      if (error) {
        setError(error.message)
      } else {
        setProjects((data ?? []) as ProjectRow[])
      }
      setLoading(false)
    }
    load()
  }, [])

  function handleDelete(id: string) {
    setProjects((prev) => prev.filter((p) => p.id !== id))
  }

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "all", label: "All" },
    { key: "ongoing", label: "Ongoing" },
    { key: "completed", label: "Completed" },
  ]

  const filtered = projects.filter((p) => {
    const matchesFilter = filter === "all" || p.status === filter
    const term = search.toLowerCase()
    const matchesSearch =
      !search ||
      p.title.toLowerCase().includes(term) ||
      (p.clubs?.club_name ?? "").toLowerCase().includes(term) ||
      p.description.toLowerCase().includes(term)
    return matchesFilter && matchesSearch
  })

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#17458f]">Project Showcase</h1>
            <p className="text-sm text-[#898a8d] mt-0.5">
              Community initiatives from clubs across ICC Singapore
            </p>
          </div>
          {isBod && (
            <Button
              onClick={() => navigate("/dashboard/bod/showcase/create")}
              className="flex-shrink-0 h-9 gap-1.5"
            >
              <Plus size={15} />
              New Project
            </Button>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex bg-[#17458f]/10 rounded-lg p-1 gap-1 flex-shrink-0">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  filter === tab.key
                    ? "bg-white text-[#17458f] shadow-sm"
                    : "text-[#898a8d] hover:text-[#54565a]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d] pointer-events-none"
            />
            <Input
              placeholder="Search by title or club…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => <CardSkeleton key={i} />)}
          </div>
        ) : error ? (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-xl p-5">
            <p className="text-sm font-semibold text-[#e02927]">Failed to load projects</p>
            <p className="text-sm text-[#e02927] mt-0.5">{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-[#17458f]/5 rounded-full flex items-center justify-center mx-auto mb-4">
              <Sparkles size={28} className="text-[#17458f]/40" />
            </div>
            <p className="font-semibold text-[#54565a]">No projects found</p>
            <p className="text-sm text-[#898a8d] mt-1">
              {search
                ? "Try a different search term."
                : filter !== "all"
                ? `No ${filter} projects yet.`
                : isBod
                ? "Be the first to share your club's work!"
                : "No projects have been shared yet — check back soon."}
            </p>
            {isBod && !search && (
              <button
                onClick={() => navigate("/dashboard/bod/showcase/create")}
                className="mt-4 text-sm font-semibold text-[#17458f] hover:text-[#0067c8] underline underline-offset-2 transition-colors"
              >
                Create your first project →
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="text-xs text-[#898a8d] font-medium">
              {filtered.length} project{filtered.length !== 1 ? "s" : ""}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
