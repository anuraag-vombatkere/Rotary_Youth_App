import { useState, useRef } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowLeft, Upload, X, Play, Users, Clock, Heart, ImageIcon } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/context/AuthContext"

const IMAGE_MAX_BYTES = 10 * 1024 * 1024  // 10 MB
const VIDEO_MAX_BYTES = 50 * 1024 * 1024 // 50 MB
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/jpg", "video/mp4"]

const schema = z.object({
  title: z.string().min(2, "Title must be at least 2 characters").max(200, "Title too long"),
  description: z.string().min(1, "Description is required").max(5000, "Description too long"),
  status: z.enum(["ongoing", "completed"]),
  beneficiary_details: z.string().max(2000, "Too long").optional(),
  volunteers_count: z.coerce.number().min(0).max(1_000_000),
  hours_contributed: z.coerce.number().min(0).max(10_000_000),
  beneficiaries_count: z.coerce.number().min(0).max(100_000_000),
})

type FormValues = z.infer<typeof schema>

type PendingFile = {
  file: File
  previewUrl: string | null
  mediaType: "image" | "video"
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function CreateShowcaseProject() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([])
  const [fileError, setFileError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      status: "ongoing",
      volunteers_count: 0,
      hours_contributed: 0,
      beneficiaries_count: 0,
      description: "",
      beneficiary_details: "",
    },
  })

  const status = watch("status")

  function addFiles(files: FileList | null) {
    if (!files) return
    setFileError(null)

    const newPending: PendingFile[] = []
    for (const file of Array.from(files)) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        setFileError(`"${file.name}" is not supported. Use JPG, PNG, or MP4.`)
        continue
      }
      const isVideo = file.type === "video/mp4"
      if (isVideo && file.size > VIDEO_MAX_BYTES) {
        setFileError(`"${file.name}" exceeds the 50 MB video limit (${formatBytes(file.size)}).`)
        continue
      }
      if (!isVideo && file.size > IMAGE_MAX_BYTES) {
        setFileError(`"${file.name}" exceeds the 10 MB image limit (${formatBytes(file.size)}).`)
        continue
      }
      newPending.push({
        file,
        previewUrl: isVideo ? null : URL.createObjectURL(file),
        mediaType: isVideo ? "video" : "image",
      })
    }

    setPendingFiles((prev) => [...prev, ...newPending])
  }

  function removeFile(index: number) {
    setPendingFiles((prev) => {
      const next = [...prev]
      const removed = next.splice(index, 1)[0]
      if (removed.previewUrl) URL.revokeObjectURL(removed.previewUrl)
      return next
    })
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    addFiles(e.dataTransfer.files)
  }

  async function onSubmit(values: FormValues) {
    if (!profile) return
    setIsSubmitting(true)
    setSubmitError(null)

    // 1. Insert project row
    const { data: projectData, error: projectError } = await supabase
      .from("projects")
      .insert({
        title: values.title,
        description: values.description,
        beneficiary_details: values.beneficiary_details ?? "",
        status: values.status,
        volunteers_count: values.volunteers_count,
        hours_contributed: values.hours_contributed,
        beneficiaries_count: values.beneficiaries_count,
        club_id: profile.club_id,
        created_by: profile.id,
      })
      .select("id")
      .single()

    if (projectError || !projectData) {
      setSubmitError(projectError?.message ?? "Failed to create project.")
      setIsSubmitting(false)
      return
    }

    const projectId = projectData.id

    // 2. Upload media files
    if (pendingFiles.length > 0) {
      const uploadErrors: string[] = []

      for (let i = 0; i < pendingFiles.length; i++) {
        const { file, mediaType } = pendingFiles[i]
        setUploadProgress(`Uploading file ${i + 1} of ${pendingFiles.length}…`)

        const ext = file.name.split(".").pop() ?? (mediaType === "video" ? "mp4" : "jpg")
        const storagePath = `${profile.club_id}/${projectId}/${Date.now()}-${i}.${ext}`

        const { error: uploadError } = await supabase.storage
          .from("project-media")
          .upload(storagePath, file, { upsert: false })

        if (uploadError) {
          uploadErrors.push(`"${file.name}": ${uploadError.message}`)
          continue
        }

        // 3. Insert project_media record
        await supabase.from("project_media").insert({
          project_id: projectId,
          storage_path: storagePath,
          media_type: mediaType,
          display_order: i,
        })
      }

      setUploadProgress(null)

      if (uploadErrors.length > 0) {
        setSubmitError(
          `Project created, but some files failed to upload:\n${uploadErrors.join("\n")}`
        )
        setIsSubmitting(false)
        navigate(`/dashboard/bod/showcase/${projectId}/edit`)
        return
      }
    }

    setIsSubmitting(false)
    navigate(`/dashboard/showcase/${projectId}`)
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <Link
            to="/dashboard/bod/showcase"
            className="inline-flex items-center gap-1.5 text-sm text-[#898a8d] hover:text-[#17458f] mb-4 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to showcase
          </Link>
          <h1 className="text-2xl font-bold text-[#17458f]">New Showcase Project</h1>
          <p className="text-sm text-[#898a8d] mt-0.5">
            Share your club's community service work with the ICC Singapore community
          </p>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-5"
        >
          {/* Basic info card */}
          <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-6 space-y-5">
            <h2 className="text-sm font-bold text-[#17458f] uppercase tracking-wide">
              Project Details
            </h2>

            {/* Title */}
            <div className="space-y-1.5">
              <Label htmlFor="title" className="text-[#54565a]">
                Project title <span className="text-[#e02927]">*</span>
              </Label>
              <Input
                id="title"
                placeholder="e.g. Beach Clean-Up Drive 2026"
                {...register("title")}
              />
              {errors.title && (
                <p className="text-xs text-[#e02927]">{errors.title.message}</p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-[#54565a]">
                Description <span className="text-[#e02927]">*</span>
              </Label>
              <textarea
                id="description"
                rows={4}
                placeholder="What is this project about? What problem does it address?"
                className="w-full px-3 py-2 text-sm border border-[#d0cfcd] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] placeholder:text-[#898a8d] transition-colors"
                {...register("description")}
              />
              {errors.description && (
                <p className="text-xs text-[#e02927]">{errors.description.message}</p>
              )}
            </div>

            {/* Status */}
            <div className="space-y-2">
              <Label className="text-[#54565a]">Project status</Label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setValue("status", "ongoing")}
                  className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors ${
                    status === "ongoing"
                      ? "border-[#f7a81b] bg-[#f7a81b]/10 text-[#17458f]"
                      : "border-[#d0cfcd] text-[#898a8d] hover:border-[#bfb7b0]"
                  }`}
                >
                  Ongoing
                </button>
                <button
                  type="button"
                  onClick={() => setValue("status", "completed")}
                  className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors ${
                    status === "completed"
                      ? "border-[#009739] bg-[#009739]/10 text-[#009739]"
                      : "border-[#d0cfcd] text-[#898a8d] hover:border-[#bfb7b0]"
                  }`}
                >
                  Completed
                </button>
              </div>
            </div>

            {/* Beneficiary details */}
            <div className="space-y-1.5">
              <Label htmlFor="beneficiary_details" className="text-[#54565a]">
                Beneficiary details{" "}
                <span className="text-[#898a8d] font-normal">(optional)</span>
              </Label>
              <textarea
                id="beneficiary_details"
                rows={3}
                placeholder="Who does this project help? e.g. 150 elderly residents at Sunshine Home"
                className="w-full px-3 py-2 text-sm border border-[#d0cfcd] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] placeholder:text-[#898a8d] transition-colors"
                {...register("beneficiary_details")}
              />
              {errors.beneficiary_details && (
                <p className="text-xs text-[#e02927]">{errors.beneficiary_details.message}</p>
              )}
            </div>
          </div>

          {/* Impact stats card */}
          <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-6 space-y-5">
            <div>
              <h2 className="text-sm font-bold text-[#17458f] uppercase tracking-wide">
                Impact Stats
              </h2>
              <p className="text-xs text-[#898a8d] mt-0.5">Leave at 0 if not yet known</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="volunteers_count" className="text-[#54565a] flex items-center gap-1.5">
                  <Users size={12} className="text-[#17458f]" />
                  Volunteers
                </Label>
                <Input
                  id="volunteers_count"
                  type="number"
                  min="0"
                  placeholder="0"
                  className="text-sm"
                  {...register("volunteers_count")}
                />
                {errors.volunteers_count && (
                  <p className="text-xs text-[#e02927]">{errors.volunteers_count.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hours_contributed" className="text-[#54565a] flex items-center gap-1.5">
                  <Clock size={12} className="text-[#f7a81b]" />
                  Hours contributed
                </Label>
                <Input
                  id="hours_contributed"
                  type="number"
                  min="0"
                  step="0.5"
                  placeholder="0"
                  className="text-sm"
                  {...register("hours_contributed")}
                />
                {errors.hours_contributed && (
                  <p className="text-xs text-[#e02927]">{errors.hours_contributed.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="beneficiaries_count" className="text-[#54565a] flex items-center gap-1.5">
                  <Heart size={12} className="text-[#e02927]" />
                  Beneficiaries
                </Label>
                <Input
                  id="beneficiaries_count"
                  type="number"
                  min="0"
                  placeholder="0"
                  className="text-sm"
                  {...register("beneficiaries_count")}
                />
                {errors.beneficiaries_count && (
                  <p className="text-xs text-[#e02927]">{errors.beneficiaries_count.message}</p>
                )}
              </div>
            </div>
          </div>

          {/* Media upload card */}
          <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-6 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-[#17458f] uppercase tracking-wide">
                Media
              </h2>
              <p className="text-xs text-[#898a8d] mt-0.5">
                JPG / PNG (max 10 MB each) · MP4 (max 50 MB each)
              </p>
            </div>

            {/* Drop zone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              className="border-2 border-dashed border-[#d0cfcd] rounded-xl p-8 text-center cursor-pointer hover:border-[#17458f]/40 hover:bg-[#17458f]/2 transition-colors"
            >
              <Upload size={24} className="mx-auto text-[#898a8d] mb-2" />
              <p className="text-sm font-medium text-[#54565a]">
                Click or drag & drop to upload
              </p>
              <p className="text-xs text-[#898a8d] mt-1">
                Photos and videos of your project
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.mp4"
                multiple
                className="hidden"
                onChange={(e) => addFiles(e.target.files)}
              />
            </div>

            {/* File error */}
            {fileError && (
              <p className="text-xs text-[#e02927] bg-[#e02927]/5 border border-[#e02927]/20 rounded-lg px-3 py-2">
                {fileError}
              </p>
            )}

            {/* Pending file previews */}
            {pendingFiles.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {pendingFiles.map((pf, i) => (
                  <div
                    key={i}
                    className="relative group rounded-lg overflow-hidden border border-[#d6d1ca] bg-[#f8f7f5]"
                  >
                    <div className="aspect-square">
                      {pf.mediaType === "image" && pf.previewUrl ? (
                        <img
                          src={pf.previewUrl}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : pf.mediaType === "video" ? (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#17458f]/60">
                          <Play size={24} className="text-[#17458f]" />
                          <span className="text-[10px] font-medium text-center px-2 line-clamp-2">
                            {pf.file.name}
                          </span>
                          <span className="text-[10px] text-[#898a8d]">
                            {formatBytes(pf.file.size)}
                          </span>
                        </div>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageIcon size={24} className="text-[#898a8d]" />
                        </div>
                      )}
                    </div>

                    {/* Remove button */}
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X size={12} />
                    </button>

                    {pf.mediaType === "image" && (
                      <div className="absolute bottom-0 left-0 right-0 px-2 py-1 bg-black/40 text-[10px] text-white/80 truncate">
                        {formatBytes(pf.file.size)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Errors */}
          {submitError && (
            <Alert variant="destructive">
              <AlertDescription className="whitespace-pre-wrap">{submitError}</AlertDescription>
            </Alert>
          )}

          {/* Submit */}
          <div className="flex gap-3">
            <Button
              type="submit"
              className="flex-1 h-10"
              disabled={isSubmitting}
            >
              {uploadProgress ?? (isSubmitting ? "Creating project…" : "Publish project")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 px-6"
              onClick={() => navigate("/dashboard/bod/showcase")}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  )
}
