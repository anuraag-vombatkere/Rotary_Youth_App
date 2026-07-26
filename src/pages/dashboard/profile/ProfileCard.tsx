import { useState, useEffect } from "react"
import { Eye, EyeOff, Save, Key, User, Mail, Shield, Building2, Trash2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/context/AuthContext"
import { getMemberLabel } from "@/layouts/DashboardLayout"

export function ProfileCard() {
  const { profile, refreshProfile, signOut } = useAuth()
  const [clubName, setClubName] = useState<string | null>(null)

  const [fullName, setFullName] = useState(profile?.full_name ?? "")
  const [prefix, setPrefix] = useState(profile?.prefix ?? "")
  const [nameSaving, setNameSaving] = useState(false)
  const [nameMsg, setNameMsg] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [currentPw, setCurrentPw] = useState("")
  const [newPw, setNewPw] = useState("")
  const [confirmPw, setConfirmPw] = useState("")
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [pwSaving, setPwSaving] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [deletePassword, setDeletePassword] = useState("")
  const [showDeletePw, setShowDeletePw] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    if (!profile?.club_id) return
    supabase.from("clubs").select("club_name").eq("id", profile.club_id).single()
      .then(({ data }) => setClubName(data?.club_name ?? null))
  }, [profile?.club_id])

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault()
    if (!fullName.trim()) return
    setNameSaving(true)
    setNameMsg(null)
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim(), prefix: prefix || null })
      .eq("id", profile!.id)
    setNameSaving(false)
    if (error) {
      setNameMsg({ type: "error", text: error.message })
    } else {
      setNameMsg({ type: "success", text: "Name updated successfully" })
      await refreshProfile()
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault()
    if (newPw !== confirmPw) {
      setPwMsg({ type: "error", text: "New passwords do not match" })
      return
    }
    if (newPw.length < 6) {
      setPwMsg({ type: "error", text: "Password must be at least 6 characters" })
      return
    }
    setPwSaving(true)
    setPwMsg(null)

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: profile!.email,
      password: currentPw,
    })
    if (authError) {
      setPwMsg({ type: "error", text: "Current password is incorrect" })
      setPwSaving(false)
      return
    }

    const { error } = await supabase.auth.updateUser({ password: newPw })
    setPwSaving(false)
    if (error) {
      setPwMsg({ type: "error", text: error.message })
    } else {
      setPwMsg({ type: "success", text: "Password changed successfully" })
      setCurrentPw("")
      setNewPw("")
      setConfirmPw("")
    }
  }

  async function handleDeleteAccount() {
    if (!profile) return
    setDeleting(true)
    setDeleteError(null)

    const { error } = await supabase.functions.invoke("delete-account", {
      body: { password: deletePassword },
    })
    if (error) {
      // Extract actual message from Edge Function response body if available
      let msg = error.message
      try {
        // FunctionsHttpError has a context property (the Response object)
        const ctx = (error as unknown as { context?: Response }).context
        if (ctx) {
          const body = await ctx.json()
          if (body?.error) msg = body.error
        }
      } catch { /* ignore parse errors */ }
      setDeleteError(msg)
      setDeleting(false)
      return
    }
    await signOut()
  }

  return (
    <div className="space-y-5">
      {/* Account Info */}
      <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5">
        <h2 className="text-xs font-semibold text-[#898a8d] uppercase tracking-wide mb-4">Account Info</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-start gap-2.5">
            <Mail size={14} className="text-[#898a8d] mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[10px] text-[#898a8d] uppercase tracking-wide font-medium mb-0.5">Email</p>
              <p className="text-sm text-[#54565a]">{profile?.email ?? "—"}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Shield size={14} className="text-[#898a8d] mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[10px] text-[#898a8d] uppercase tracking-wide font-medium mb-0.5">Role</p>
              <p className="text-sm text-[#54565a]">{getMemberLabel(profile?.role ?? "member", profile?.club_type)}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Building2 size={14} className="text-[#898a8d] mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[10px] text-[#898a8d] uppercase tracking-wide font-medium mb-0.5">Club</p>
              <p className="text-sm text-[#54565a]">{clubName ?? "—"}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Name */}
      <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5">
        <h2 className="text-xs font-semibold text-[#898a8d] uppercase tracking-wide mb-4">Display Name</h2>
        <form onSubmit={handleSaveName} className="space-y-3">
          <div>
            <label className="text-xs text-[#898a8d] font-medium">Title</label>
            <select
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/30 focus:border-[#17458f] bg-white"
            >
              <option value="">No title</option>
              <option value="Professor">Professor</option>
              <option value="Doctor">Doctor</option>
              <option value="Mr">Mr</option>
              <option value="Ms">Ms</option>
              <option value="Mrs">Mrs</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-[#898a8d] font-medium">Full Name</label>
            <div className="relative mt-1">
              <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d]" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full pl-9 pr-4 py-2.5 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/30 focus:border-[#17458f]"
                placeholder="Your full name"
              />
            </div>
          </div>
          {nameMsg && (
            <p className={`text-xs font-medium ${nameMsg.type === "success" ? "text-[#009739]" : "text-[#e02927]"}`}>
              {nameMsg.text}
            </p>
          )}
          <button
            type="submit"
            disabled={nameSaving}
            className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg bg-[#17458f] text-white hover:bg-[#0067c8] disabled:opacity-50 transition-colors"
          >
            <Save size={14} />
            {nameSaving ? "Saving…" : "Save Name"}
          </button>
        </form>
      </div>

      {/* Change Password */}
      <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5">
        <h2 className="text-xs font-semibold text-[#898a8d] uppercase tracking-wide mb-4">Change Password</h2>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <div>
            <label className="text-xs text-[#898a8d] font-medium">Current Password</label>
            <div className="relative mt-1">
              <Key size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d]" />
              <input
                type={showCurrentPw ? "text" : "password"}
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                required
                className="w-full pl-9 pr-10 py-2.5 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/30 focus:border-[#17458f]"
                placeholder="Current password"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#898a8d] hover:text-[#898a8d]"
              >
                {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs text-[#898a8d] font-medium">New Password</label>
            <div className="relative mt-1">
              <Key size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d]" />
              <input
                type={showNewPw ? "text" : "password"}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                required
                className="w-full pl-9 pr-10 py-2.5 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/30 focus:border-[#17458f]"
                placeholder="New password (min 6 chars)"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#898a8d] hover:text-[#898a8d]"
              >
                {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs text-[#898a8d] font-medium">Confirm New Password</label>
            <div className="relative mt-1">
              <Key size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d]" />
              <input
                type="password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                required
                className="w-full pl-9 pr-4 py-2.5 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/30 focus:border-[#17458f]"
                placeholder="Confirm new password"
              />
            </div>
          </div>
          {pwMsg && (
            <p className={`text-xs font-medium ${pwMsg.type === "success" ? "text-[#009739]" : "text-[#e02927]"}`}>
              {pwMsg.text}
            </p>
          )}
          <button
            type="submit"
            disabled={pwSaving}
            className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg bg-[#17458f] text-white hover:bg-[#0067c8] disabled:opacity-50 transition-colors"
          >
            <Key size={14} />
            {pwSaving ? "Updating…" : "Update Password"}
          </button>
        </form>
      </div>

      {/* Danger Zone */}
      <div className="bg-white rounded-xl border border-[#e02927]/20 shadow-sm p-5">
        <h2 className="text-xs font-semibold text-[#e02927] uppercase tracking-wide mb-1">Danger Zone</h2>
        <p className="text-xs text-[#898a8d] mb-4">
          Permanently deletes your account, profile, and all your registrations. This cannot be undone.
        </p>

        {!deleteConfirm ? (
          <button
            onClick={() => setDeleteConfirm(true)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927]/10 transition-colors"
          >
            <Trash2 size={14} />
            Delete account
          </button>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[#898a8d]">Enter your password to confirm account deletion.</p>
            <div className="relative">
              <Key size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d]" />
              <input
                type={showDeletePw ? "text" : "password"}
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Your password"
                className="w-full pl-9 pr-10 py-2.5 text-sm border border-[#e02927]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e02927]/40 focus:border-[#e02927]/60"
              />
              <button
                type="button"
                onClick={() => setShowDeletePw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#898a8d] hover:text-[#898a8d]"
              >
                {showDeletePw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {deleteError && (
              <p className="text-xs font-medium text-[#e02927]">{deleteError}</p>
            )}
            <div className="flex gap-2">
              <button
                onClick={handleDeleteAccount}
                disabled={!deletePassword || deleting}
                className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg bg-[#e02927] text-white hover:bg-[#e02927] disabled:opacity-40 transition-colors"
              >
                <Trash2 size={14} />
                {deleting ? "Deleting…" : "Confirm delete"}
              </button>
              <button
                onClick={() => { setDeleteConfirm(false); setDeletePassword(""); setDeleteError(null) }}
                disabled={deleting}
                className="text-sm px-4 py-2 rounded-lg border border-[#d0cfcd] text-[#898a8d] hover:bg-[#17458f]/5 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
