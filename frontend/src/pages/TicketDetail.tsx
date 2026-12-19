import { useState, useEffect, useRef } from "react"
import { useParams, Link, useNavigate } from "react-router-dom"
import {
  Paperclip,
  Send,
  X,
  FileText,
  Trash2,
  Edit,
  ArrowLeft,
  ArrowRight,
  Clock,
  User,
  Tag,
  LayoutDashboard,
  AlertCircle,
  MessageSquare,
  Mail,
  Lock,
  History,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

export default function TicketDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [ticket, setTicket] = useState<any>(null)
  const [newMessage, setNewMessage] = useState("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isInternalNote, setIsInternalNote] = useState(false)
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isPosting, setIsPosting] = useState(false)

  // --- Status Change Confirmation State ---
  const [pendingStatus, setPendingStatus] = useState<string | null>(null)
  const [statusNote, setStatusNote] = useState("")
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const commentsEndRef = useRef<HTMLDivElement>(null)
  const prevLastCommentId = useRef<number | string | null>(null)

  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"

  // --- Edit Ticket State ---
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editTitle, setEditTitle] = useState("")
  const [editDescription, setEditDescription] = useState("")
  const [editCategory, setEditCategory] = useState("")
  const [editPriority, setEditPriority] = useState("")
  const [editTaggedUserIds, setEditTaggedUserIds] = useState<string[]>([])

  const handleLogout = () => {
    localStorage.clear()
    window.location.href = "/login"
  }

  useEffect(() => {
    const token = localStorage.getItem("token")
    if (!token || token === "undefined") {
      navigate("/login")
      return
    }

    let isMounted = true
    let isFetchingTicket = false
    prevLastCommentId.current = null

    const headers = { Authorization: `Bearer ${token}` }
    const noCacheHeaders = {
      Authorization: `Bearer ${token}`,
      "Cache-Control": "no-cache",
    }

    fetch("/api/users", { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (isMounted) setUsers(Array.isArray(data) ? data : [])
      })
      .catch((err) => console.error(err))

    const fetchTicketData = async (isBackground = false) => {
      if (isBackground && (document.hidden || isFetchingTicket)) return
      isFetchingTicket = true

      try {
        const response = await fetch(`/api/requests/${id}`, {
          headers: noCacheHeaders,
          cache: "no-store",
        })
        if (response.status === 401 || response.status === 403) return handleLogout()
        if (response.ok) {
          const data = await response.json()
          if (isMounted) setTicket(data)
        }
      } catch (error) {
        if (!isBackground) console.error("Failed to fetch ticket details:", error)
      } finally {
        isFetchingTicket = false
        if (isMounted && !isBackground) setLoading(false)
      }
    }

    // Initial load
    fetchTicketData(false)

    // Real-time background polling every 3s
    const ticketIntervalId = setInterval(() => fetchTicketData(true), 3000)

    // Immediately sync when returning to the tab
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchTicketData(true)
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange)

    return () => {
      isMounted = false
      clearInterval(ticketIntervalId)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [id, navigate])

  // Auto-scroll only when a new comment arrives (prevents scroll jump on 3s polls)
  const lastCommentId = ticket?.comments?.length
    ? ticket.comments[ticket.comments.length - 1]?.id
    : null

  useEffect(() => {
    if (lastCommentId !== null && lastCommentId !== prevLastCommentId.current) {
      commentsEndRef.current?.scrollIntoView({
        behavior: prevLastCommentId.current === null ? "auto" : "smooth",
      })
      prevLastCommentId.current = lastCommentId
    }
  }, [lastCommentId])

  // --- Ticket Actions ---
  const handlePostComment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if ((!newMessage.trim() && !selectedFile) || isPosting) return

    const formData = new FormData()
    formData.append("message", newMessage)
    if (isAdmin && isInternalNote) {
      formData.append("isInternalNote", "true")
    }
    if (selectedFile) formData.append("document", selectedFile)

    setIsPosting(true)
    try {
      const response = await fetch(`/api/requests/${id}/comments`, {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData,
      })

      if (response.ok) {
        const comment = await response.json()
        setTicket((prev: any) => {
          if (!prev) return prev
          const existingComments = prev.comments || []
          if (existingComments.some((c: any) => c.id === comment.id)) return prev
          return { ...prev, comments: [...existingComments, comment] }
        })
        setNewMessage("")
        setSelectedFile(null)
        setIsInternalNote(false)
        if (fileInputRef.current) fileInputRef.current.value = ""
        if (textareaRef.current) textareaRef.current.style.height = "auto"
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`Failed to send reply: ${err.message || err.error || response.statusText}`)
      }
    } catch (error) {
      console.error("Failed to post comment:", error)
      alert("Network Error: Could not send message.")
    } finally {
      setIsPosting(false)
    }
  }

  const requestStatusChange = (nextStatus: string) => {
    if (!ticket || nextStatus === (ticket.status || "Open")) return
    setStatusNote("")
    setTimeout(() => {
      setPendingStatus(nextStatus)
    }, 0)
  }

  const confirmStatusChange = async () => {
    if (!pendingStatus || !ticket || isUpdatingStatus) return

    setIsUpdatingStatus(true)
    try {
      const response = await fetch(`/api/requests/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          status: pendingStatus,
          resolutionNote: statusNote.trim(),
          notifyRequester: true,
        }),
      })
      if (response.ok) {
        const updated = await response.json()
        setTicket((prev: any) => {
          if (!prev) return prev
          const existingComments = prev.comments || []
          const nextComments =
            updated.statusComment &&
            !existingComments.some((c: any) => c.id === updated.statusComment.id)
              ? [...existingComments, updated.statusComment]
              : existingComments
          return {
            ...prev,
            status: updated.status || pendingStatus,
            comments: nextComments,
          }
        })
        setPendingStatus(null)
        setStatusNote("")
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`Failed to update status: ${err.message || err.error || response.statusText}`)
      }
    } catch (error) {
      console.error("Failed to update status:", error)
      alert("Network Error: Could not update ticket status.")
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const handleDelete = async () => {
    try {
      const response = await fetch(`/api/requests/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (response.ok) {
        navigate("/tickets")
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`Failed to delete ticket: ${err.message || err.error || response.statusText}`)
      }
    } catch (error) {
      alert("Network Error while deleting.")
    }
  }

  const openEditModal = () => {
    setEditTitle(ticket.title || "")
    setEditDescription(ticket.description || "")
    setEditCategory(ticket.category || "")
    setEditPriority(ticket.priority || "")
    if (ticket.taggedUsers) {
      setEditTaggedUserIds(ticket.taggedUsers.map((tu: any) => tu.id.toString()))
    } else {
      setEditTaggedUserIds([])
    }
    setIsEditOpen(true)
  }

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editCategory || !editPriority) {
      return alert("Please select a category and priority.")
    }

    try {
      const response = await fetch(`/api/requests/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          title: editTitle,
          description: editDescription,
          category: editCategory,
          priority: editPriority,
          taggedUserIds: editTaggedUserIds,
        }),
      })

      if (response.ok) {
        const updatedTicket = await response.json()
        setTicket((prev: any) => ({
          ...prev,
          ...updatedTicket,
          comments: prev?.comments || [],
        }))
        setIsEditOpen(false)
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`Failed to update ticket: ${err.message || err.error || response.statusText}`)
      }
    } catch (error) {
      alert("Network Error: Could not connect to the server.")
    }
  }

  // --- User Name & Resigned / Removed Status Helpers ---
  const getDisplayName = (u: any) => {
    if (!u) return "Unknown User"
    if (u.firstName || u.lastName) return `${u.firstName || ""} ${u.lastName || ""}`.trim()
    const rawUsername = u.username ? u.username.split("__removed_")[0] : ""
    if (rawUsername) return rawUsername
    const cleanEmail = (u.email || "").split("__removed_")[0]
    return cleanEmail.split("@")[0] || "Unknown User"
  }

  const getTagHandle = (u: any) => {
    if (!u) return "unknown"
    if (u.username) return u.username.split("__removed_")[0]
    if (u.firstName) return u.firstName
    return (u.email || "").split("__removed_")[0].split("@")[0] || "unknown"
  }

  const renderUserStatusBadge = (u: any, darkSurface = false) => {
    if (!u || u.status === "Removed") {
      return (
        <span
          className={`px-1.5 py-0.5 text-[9px] md:text-[10px] font-bold rounded border whitespace-nowrap ${
            darkSurface
              ? "bg-red-500/20 text-red-200 border-red-400/30"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          User Removed
        </span>
      )
    }
    if (u.status === "Inactive") {
      return (
        <span
          className={`px-1.5 py-0.5 text-[9px] md:text-[10px] font-bold rounded border whitespace-nowrap ${
            darkSurface
              ? "bg-amber-500/20 text-amber-200 border-amber-400/30"
              : "bg-amber-50 text-amber-700 border-amber-200"
          }`}
        >
          Resigned
        </span>
      )
    }
    return null
  }

  const getStatusPillClass = (statusValue: string) => {
    if (statusValue === "Resolved") return "bg-emerald-50 text-emerald-700 border-emerald-200"
    if (statusValue === "In Progress") return "bg-indigo-50 text-indigo-700 border-indigo-200"
    if (statusValue === "Closed") return "bg-slate-100 text-slate-700 border-slate-300"
    return "bg-amber-50 text-amber-700 border-amber-200"
  }

  if (loading) {
    return (
      <AppLayout>
        <div className="max-w-7xl mx-auto py-16 text-center text-sm text-slate-400">
          Loading ticket details...
        </div>
      </AppLayout>
    )
  }

  if (!ticket) {
    return (
      <AppLayout>
        <div className="max-w-7xl mx-auto py-16 text-center text-sm text-slate-500">
          Ticket not found or access denied.
        </div>
      </AppLayout>
    )
  }

  const currentStatus = ticket.status || "Open"
  const requesterEmail = ticket.externalSenderEmail || ticket.user?.email || "the requester"

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto space-y-6 pb-8">
        {/* TOP NAVIGATION & ACTIONS ROW */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Link
            to="/tickets"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Support Tickets
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin ? (
              <>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider hidden sm:inline">
                  Status:
                </span>
                <Select value={currentStatus} onValueChange={requestStatusChange}>
                  <SelectTrigger className="w-[145px] bg-white h-9 rounded-xl text-xs font-semibold border-slate-200 focus:ring-indigo-500 shadow-xs">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="Open">Open</SelectItem>
                    <SelectItem value="In Progress">In Progress</SelectItem>
                    <SelectItem value="Resolved">Resolved</SelectItem>
                    <SelectItem value="Closed">Closed</SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  variant="outline"
                  size="icon"
                  onClick={openEditModal}
                  className="h-9 w-9 bg-white text-slate-600 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50/60 border-slate-200 rounded-xl"
                  title="Edit ticket"
                >
                  <Edit className="w-4 h-4" />
                </Button>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 bg-white text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 rounded-xl"
                      title="Delete ticket"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="w-[90vw] max-w-[400px] bg-white rounded-2xl border-none shadow-2xl p-6">
                    <AlertDialogHeader>
                      <AlertDialogTitle className="text-lg font-bold text-slate-900">
                        Delete Ticket?
                      </AlertDialogTitle>
                      <AlertDialogDescription className="text-sm text-slate-500">
                        This action cannot be undone and will permanently erase{" "}
                        <span className="font-semibold text-slate-700">#{ticket.ticketNum}</span>{" "}
                        and all of its comments.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-4 gap-2">
                      <AlertDialogCancel className="rounded-xl border-slate-200">
                        Cancel
                      </AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-red-600 hover:bg-red-700 text-white rounded-xl"
                        onClick={handleDelete}
                      >
                        Delete Ticket
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            ) : (
              <div className="bg-white border border-slate-200/80 px-3.5 py-1.5 rounded-xl shadow-xs inline-flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Status:
                </span>
                <span className="text-xs font-bold text-slate-800">{currentStatus}</span>
              </div>
            )}
          </div>
        </div>

        {/* HERO TICKET BANNER */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-5 md:p-6 text-white shadow-lg shadow-slate-900/10 border border-slate-800 relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-indigo-500/10 blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold uppercase tracking-wider bg-white/10 text-indigo-200 border border-white/10">
                  #{ticket.ticketNum}
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-white/5 text-slate-200 border border-white/10">
                  {ticket.category}
                </span>
                {ticket.sourceChannel === "EMAIL" && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-sky-500/20 text-sky-200 border border-sky-400/30">
                    <Mail className="w-3 h-3" /> via Email
                  </span>
                )}
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    ticket.priority === "High"
                      ? "bg-red-500/20 text-red-200 border-red-400/30"
                      : ticket.priority === "Medium"
                      ? "bg-amber-500/20 text-amber-200 border-amber-400/30"
                      : "bg-emerald-500/20 text-emerald-200 border-emerald-400/30"
                  }`}
                >
                  {ticket.priority} Priority
                </span>
              </div>

              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white leading-snug">
                {ticket.title}
              </h1>

              <div className="text-xs text-slate-300 flex items-center gap-1.5 flex-wrap">
                <span>Requested by {getDisplayName(ticket.user)}</span>
                {renderUserStatusBadge(ticket.user, true)}
                <span className="text-slate-500">•</span>
                <span>
                  {new Date(ticket.createdAt).toLocaleString([], {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            </div>

            <div className="shrink-0">
              <span
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide border ${
                  currentStatus === "Resolved"
                    ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/30"
                    : currentStatus === "In Progress"
                    ? "bg-indigo-500/20 text-indigo-200 border-indigo-400/30"
                    : currentStatus === "Closed"
                    ? "bg-slate-500/20 text-slate-200 border-slate-400/30"
                    : "bg-amber-500/20 text-amber-200 border-amber-400/30"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    currentStatus === "Resolved"
                      ? "bg-emerald-400"
                      : currentStatus === "In Progress"
                      ? "bg-indigo-400 animate-pulse"
                      : currentStatus === "Closed"
                      ? "bg-slate-400"
                      : "bg-amber-400 animate-pulse"
                  }`}
                />
                {currentStatus}
              </span>
            </div>
          </div>
        </div>

        {/* MAIN SPLIT BENTO WORKSPACE */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT 7 COLS: METADATA + DESCRIPTION + TAGS */}
          <div className="xl:col-span-7 space-y-6">
            {/* 4-COLUMN METADATA CARDS */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
              <Card className="border border-slate-200/70 shadow-xs rounded-2xl bg-white">
                <CardContent className="p-4">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1 mb-1.5">
                    <AlertCircle className="w-3 h-3 text-slate-400" /> Priority
                  </div>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      ticket.priority === "High"
                        ? "bg-red-50 text-red-700 border-red-100"
                        : ticket.priority === "Medium"
                        ? "bg-amber-50 text-amber-700 border-amber-100"
                        : "bg-emerald-50 text-emerald-700 border-emerald-100"
                    }`}
                  >
                    {ticket.priority}
                  </span>
                </CardContent>
              </Card>

              <Card className="border border-slate-200/70 shadow-xs rounded-2xl bg-white">
                <CardContent className="p-4">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1 mb-1.5">
                    <LayoutDashboard className="w-3 h-3 text-slate-400" /> Category
                  </div>
                  <div className="text-sm font-bold text-slate-800 truncate">{ticket.category}</div>
                </CardContent>
              </Card>

              <Card className="border border-slate-200/70 shadow-xs rounded-2xl bg-white">
                <CardContent className="p-4">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1 mb-1.5">
                    <User className="w-3 h-3 text-slate-400" /> Requester
                  </div>
                  <div className="text-xs md:text-sm font-bold text-slate-800 flex items-center gap-1.5 flex-wrap">
                    <span className="truncate">{getDisplayName(ticket.user)}</span>
                    {renderUserStatusBadge(ticket.user)}
                  </div>
                </CardContent>
              </Card>

              <Card className="border border-slate-200/70 shadow-xs rounded-2xl bg-white">
                <CardContent className="p-4">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1 mb-1.5">
                    <Clock className="w-3 h-3 text-slate-400" /> Created
                  </div>
                  <div className="text-sm font-bold text-slate-800">
                    {new Date(ticket.createdAt).toLocaleDateString()}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* DESCRIPTION & TAGGED PERSONNEL CARD */}
            <Card className="bg-white border border-slate-200/70 shadow-sm rounded-2xl overflow-hidden">
              <CardContent className="p-5 md:p-6 space-y-6">
                <div>
                  <h3 className="text-[11px] font-bold text-slate-400 mb-2.5 uppercase tracking-wider">
                    Issue Description
                  </h3>
                  <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50/80 p-4 md:p-5 rounded-xl border border-slate-100">
                    {ticket.description || "No description provided."}
                  </div>
                </div>

                {ticket.taggedUsers && ticket.taggedUsers.length > 0 && (
                  <div className="pt-5 border-t border-slate-100">
                    <h3 className="text-[11px] font-bold text-slate-400 mb-3 uppercase tracking-wider flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-indigo-500" /> Tagged Personnel
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {ticket.taggedUsers.map((tu: any) => (
                        <span
                          key={tu.id}
                          className="bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1.5"
                        >
                          <User className="w-3 h-3" /> @{getTagHandle(tu)}
                          {renderUserStatusBadge(tu)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* RIGHT 5 COLS: LIVE TICKET DISCUSSION */}
          <div className="xl:col-span-5 flex flex-col h-[520px] xl:h-[calc(100vh-18rem)] min-h-[460px] max-h-[760px]">
            <div className="flex flex-col h-full bg-white border border-slate-200/70 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/80 shrink-0 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold flex items-center gap-2 text-slate-900">
                  <MessageSquare className="w-4 h-4 text-indigo-600" />
                  Ticket Discussion
                </h2>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {ticket.comments?.length || 0}
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/40">
                {!ticket.comments || ticket.comments.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-2">
                    <MessageSquare className="w-8 h-8 opacity-20" />
                    <p className="text-xs">No comments yet. Start the conversation below.</p>
                  </div>
                ) : (
                  ticket.comments.map((comment: any) => {
                    if (comment.sourceChannel === "STATUS_CHANGE") {
                      const [headerLine = "", ...noteLines] = (comment.message || "").split("\n")
                      const noteText = noteLines.join("\n").trim()
                      const transitionMatch = headerLine.match(/^Status changed from (.+) to (.+)$/i)
                      const fromStatus = transitionMatch?.[1]
                      const toStatus = transitionMatch?.[2]

                      return (
                        <div key={comment.id} className="my-1">
                          <div className="rounded-xl bg-slate-100/90 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-600 space-y-2">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5 font-semibold text-slate-800 flex-wrap">
                                <History className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                <span>{getDisplayName(comment.user)}</span>
                                {renderUserStatusBadge(comment.user)}
                                <span className="font-normal text-slate-500">changed status</span>
                              </div>
                              <span className="text-[10px] font-medium text-slate-400">
                                {new Date(comment.createdAt).toLocaleString([], {
                                  dateStyle: "short",
                                  timeStyle: "short",
                                })}
                              </span>
                            </div>

                            {fromStatus && toStatus ? (
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusPillClass(
                                    fromStatus
                                  )}`}
                                >
                                  {fromStatus}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusPillClass(
                                    toStatus
                                  )}`}
                                >
                                  {toStatus}
                                </span>
                              </div>
                            ) : (
                              <div className="text-slate-700 font-medium">{headerLine}</div>
                            )}

                            {noteText && (
                              <div className="bg-white border border-slate-200/80 rounded-lg px-3 py-2 text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                                {noteText}
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    }

                    const isMe =
                      comment.user?.email === localStorage.getItem("email") ||
                      comment.user?.id?.toString() === localStorage.getItem("userId")
                    const isNote = Boolean(comment.isInternalNote)
                    const isViaEmail = comment.sourceChannel === "EMAIL"

                    return (
                      <div
                        key={comment.id}
                        className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                      >
                        <div className="text-[10px] font-semibold text-slate-400 mb-1 px-1 flex items-center gap-1.5 flex-wrap">
                          <span>{getDisplayName(comment.user)}</span>
                          {renderUserStatusBadge(comment.user)}
                          {isViaEmail && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[9px] font-bold">
                              <Mail className="w-2.5 h-2.5" /> via Email
                            </span>
                          )}
                          {isNote && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-bold">
                              <Lock className="w-2.5 h-2.5" /> Internal Note
                            </span>
                          )}
                          <span>
                            •{" "}
                            {new Date(comment.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>

                        <div
                          className={`px-3.5 py-2.5 rounded-2xl max-w-[85%] text-xs md:text-sm shadow-xs flex flex-col gap-2 ${
                            isNote
                              ? "bg-amber-50 border border-amber-200/90 text-amber-950 rounded-tr-none"
                              : isMe
                              ? "bg-indigo-600 text-white rounded-tr-none"
                              : "bg-white border border-slate-200/80 text-slate-700 rounded-tl-none"
                          }`}
                        >
                          {comment.message && (
                            <span className="whitespace-pre-wrap leading-relaxed">
                              {comment.message}
                            </span>
                          )}

                          {comment.fileUrl && (
                            <a
                              href={`${comment.fileUrl}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                                isNote
                                  ? "bg-amber-100 hover:bg-amber-200/80 text-amber-900"
                                  : isMe
                                  ? "bg-indigo-700 hover:bg-indigo-800 text-white"
                                  : "bg-slate-100 hover:bg-slate-200 text-indigo-700"
                              }`}
                            >
                              <FileText className="w-4 h-4 shrink-0" />
                              <span className="truncate max-w-[170px]">{comment.fileName}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={commentsEndRef} />
              </div>

              {/* POST COMMENT BOX */}
              <div className="p-3 bg-white border-t border-slate-100 shrink-0 space-y-2.5">
                {isAdmin && (
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isInternalNote}
                        onChange={(e) => setIsInternalNote(e.target.checked)}
                        className="w-3.5 h-3.5 text-amber-600 border-slate-300 rounded focus:ring-amber-500"
                      />
                      <span className={isInternalNote ? "text-amber-700 font-semibold" : ""}>
                        Internal Note (Not emailed to requester)
                      </span>
                    </label>
                    {!isInternalNote && (
                      <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                        <Mail className="w-3 h-3" /> Emails requester
                      </span>
                    )}
                  </div>
                )}

                {selectedFile && (
                  <div className="flex items-center gap-2 p-2 bg-indigo-50 border border-indigo-100 rounded-xl text-xs font-semibold text-indigo-700 w-full">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span className="truncate flex-1">{selectedFile.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null)
                        if (fileInputRef.current) fileInputRef.current.value = ""
                      }}
                      className="hover:bg-indigo-100 p-1 rounded-lg transition-colors shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <form onSubmit={handlePostComment} className="flex items-end gap-2">
                  <input
                    type="file"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
                  />

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-10 w-10 shrink-0 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 border-slate-200 p-0 rounded-xl"
                    title="Attach file"
                  >
                    <Paperclip className="w-4 h-4" />
                  </Button>

                  <div
                    className={`flex-1 flex items-end gap-1.5 rounded-xl border pl-3 pr-1.5 py-1 transition-all ${
                      isInternalNote
                        ? "bg-amber-50/70 border-amber-300 focus-within:bg-amber-50 focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-400/20"
                        : "bg-slate-50 border-slate-200 focus-within:bg-white focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/20"
                    }`}
                  >
                    <textarea
                      ref={textareaRef}
                      rows={1}
                      value={newMessage}
                      onChange={(e) => {
                        setNewMessage(e.target.value)
                        e.target.style.height = "auto"
                        e.target.style.height = `${Math.min(e.target.scrollHeight, 112)}px`
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault()
                          handlePostComment()
                        }
                      }}
                      placeholder={
                        isInternalNote ? "Write an internal IT note..." : "Type a reply..."
                      }
                      className="flex-1 min-h-[30px] max-h-28 bg-transparent border-0 outline-none resize-none overflow-y-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] text-sm text-slate-800 placeholder:text-slate-400 py-1.5 leading-5"
                    />

                    <Button
                      type="submit"
                      size="icon"
                      disabled={isPosting || (!newMessage.trim() && !selectedFile)}
                      className={`h-8 w-8 shrink-0 rounded-lg text-white transition-all disabled:opacity-50 disabled:bg-slate-200 disabled:text-slate-400 ${
                        isInternalNote
                          ? "bg-amber-600 hover:bg-amber-700"
                          : "bg-indigo-600 hover:bg-indigo-700"
                      }`}
                      title={isInternalNote ? "Save internal note" : "Send reply"}
                    >
                      {isInternalNote ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* STATUS CHANGE CONFIRMATION DIALOG */}
      <AlertDialog
        open={!!pendingStatus}
        onOpenChange={(open) => {
          if (!open && !isUpdatingStatus) {
            setPendingStatus(null)
            setStatusNote("")
          }
        }}
      >
        <AlertDialogContent className="w-[92vw] max-w-[440px] bg-white rounded-2xl border-none shadow-2xl p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">
              Confirm Status Change
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-600 space-y-2">
              <span className="block">
                Change ticket <strong className="text-slate-900">#{ticket.ticketNum}</strong> from{" "}
                <strong>{currentStatus}</strong> to{" "}
                <strong className="text-indigo-700">{pendingStatus}</strong>?
              </span>
              <span className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 mt-2">
                <Mail className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  An automated status update email will be sent to{" "}
                  <strong className="break-all">{requesterEmail}</strong>.
                </span>
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="mt-3 space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">
              Update / Resolution Note (Optional — included in email)
            </Label>
            <Textarea
              rows={3}
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Briefly describe the update or resolution..."
              className="rounded-xl bg-slate-50 border-slate-200 text-sm resize-none focus-visible:ring-indigo-500"
            />
          </div>

          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel
              disabled={isUpdatingStatus}
              className="rounded-xl border-slate-200"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isUpdatingStatus}
              onClick={(e) => {
                e.preventDefault()
                confirmStatusChange()
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
            >
              {isUpdatingStatus ? "Updating..." : "Confirm & Send Email"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* EDIT TICKET MODAL */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="w-[90vw] max-w-[460px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-1">
            <DialogTitle className="text-xl font-bold text-slate-900">Edit Ticket</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Update metadata, priority, category, or tagged staff for this request.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleEditSubmit}
            className="space-y-4 mt-2 max-h-[72vh] overflow-y-auto pr-1"
          >
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Title *
              </Label>
              <Input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Description *
              </Label>
              <Textarea
                required
                className="min-h-[100px] rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Category *
                </Label>
                <Select value={editCategory} onValueChange={setEditCategory}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="Hardware">Hardware</SelectItem>
                    <SelectItem value="Software">Software</SelectItem>
                    <SelectItem value="Network">Network</SelectItem>
                    <SelectItem value="Access">Access</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Priority *
                </Label>
                <Select value={editPriority} onValueChange={setEditPriority}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="Low">Low</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Modify Tags
              </Label>
              <Select
                onValueChange={(val) => {
                  if (!editTaggedUserIds.includes(val)) {
                    setEditTaggedUserIds([...editTaggedUserIds, val])
                  }
                }}
              >
                <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                  <SelectValue placeholder="Add another user..." />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id.toString()}>
                      {getDisplayName(u)} {u.username ? `(@${u.username})` : ""}{" "}
                      {u.property ? `(${u.property.code})` : "(Global)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {editTaggedUserIds.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {editTaggedUserIds.map((tagId) => {
                    const u =
                      users.find((x) => x.id.toString() === tagId) ||
                      ticket.taggedUsers?.find((x: any) => x.id.toString() === tagId)
                    return (
                      <span
                        key={tagId}
                        className="bg-indigo-50 text-indigo-700 text-xs px-2.5 py-1 rounded-lg flex items-center gap-1 border border-indigo-100 font-semibold"
                      >
                        @{getTagHandle(u)}
                        {u && renderUserStatusBadge(u)}
                        <X
                          className="w-3 h-3 ml-1 cursor-pointer hover:text-red-500"
                          onClick={() =>
                            setEditTaggedUserIds(editTaggedUserIds.filter((x) => x !== tagId))
                          }
                        />
                      </span>
                    )
                  })}
                </div>
              )}
            </div>

            <Button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white mt-2 h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              Save Changes
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}