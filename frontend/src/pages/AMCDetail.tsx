import { useState, useRef, useEffect } from "react"
import { useParams, Link, useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  FileText,
  Trash2,
  Edit,
  Upload,
  Calendar,
  Clock,
  Wallet,
  AlertTriangle,
  ExternalLink,
  StickyNote,
  Building2,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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

const STANDARD_CONTRACT_TYPES = [
  { value: "Software_License", label: "Software License" },
  { value: "Hardware_Warranty", label: "Hardware Warranty" },
  { value: "Service_Contract", label: "Service Contract" },
  { value: "Domain_Hosting", label: "Domain / Hosting" },
]

export default function AMCDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [amc, setAmc] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"
  const [myPermissions, setMyPermissions] = useState<Record<string, any>>({})

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)

  // --- Edit Modal State ---
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editType, setEditType] = useState("Software_License")
  const [editVendor, setEditVendor] = useState("")
  const [editCost, setEditCost] = useState("")
  const [editStart, setEditStart] = useState("")
  const [editEnd, setEditEnd] = useState("")
  const [editNotes, setEditNotes] = useState("")

  useEffect(() => {
    const token = localStorage.getItem("token")
    if (!token || token === "undefined") {
      navigate("/login")
      return
    }

    const headers = { Authorization: `Bearer ${token}` }

    const loadDetails = async () => {
      try {
        const permRes = await fetch("/api/users/me/permissions", { headers })
        const permData = permRes.ok ? await permRes.json() : { permissions: {} }
        const perms = permData.permissions || {}
        setMyPermissions(perms)

        if (!isAdmin && !perms.view_amc) {
          navigate("/dashboard")
          return
        }

        const response = await fetch(`/api/amcs/${id}`, { headers })
        if (response.status === 401) {
          localStorage.clear()
          window.location.href = "/login"
          return
        }

        if (response.ok) {
          setAmc(await response.json())
        } else {
          navigate("/amc")
        }
      } catch (error) {
        console.error("Failed to fetch AMC details:", error)
      } finally {
        setLoading(false)
      }
    }

    loadDetails()
  }, [id, navigate, isAdmin])

  const openEditModal = () => {
    if (!amc) return
    setEditType(amc.type || "Software_License")
    setEditVendor(amc.vendorProduct || "")
    setEditCost(amc.cost != null ? amc.cost.toString() : "0")
    setEditStart(amc.startDate ? new Date(amc.startDate).toISOString().split("T")[0] : "")
    setEditEnd(amc.expiryDate ? new Date(amc.expiryDate).toISOString().split("T")[0] : "")
    setEditNotes(amc.notes || "")
    setIsEditOpen(true)
  }

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editVendor || !editType || !editStart || !editEnd) {
      return alert("Please fill out all required fields.")
    }

    try {
      const response = await fetch(`/api/amcs/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          type: editType,
          vendorProduct: editVendor,
          cost: editCost ? parseFloat(editCost) : 0,
          startDate: editStart,
          expiryDate: editEnd,
          notes: editNotes,
          propertyId: amc?.propertyId ?? null,
        }),
      })

      if (response.ok) {
        const updated = await response.json()
        setAmc((prev: any) => ({
          ...prev,
          ...updated,
          attachments: updated.attachments ?? prev?.attachments ?? [],
        }))
        setIsEditOpen(false)
      } else {
        const errorData = await response.json().catch(() => ({}))
        alert(`Failed to update contract: ${errorData.message || errorData.error || response.statusText}`)
      }
    } catch (error) {
      alert("Network Error: Could not connect to the server.")
    }
  }

  const handleDelete = async () => {
    try {
      const response = await fetch(`/api/amcs/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (response.ok) {
        navigate("/amc")
      } else {
        const errorData = await response.json().catch(() => ({}))
        alert(`Failed to delete contract: ${errorData.message || errorData.error || response.statusText}`)
      }
    } catch (error) {
      alert("Network Error while deleting.")
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return
    setIsUploading(true)

    const formData = new FormData()
    formData.append("document", e.target.files[0])

    try {
      const response = await fetch(`/api/amcs/${id}/attachments`, {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData,
      })

      if (response.ok) {
        const newDoc = await response.json()
        setAmc((prev: any) => ({
          ...prev,
          attachments: [newDoc, ...(prev?.attachments || [])],
        }))
      } else {
        const errorData = await response.json().catch(() => ({}))
        alert(`Upload failed: ${errorData.message || errorData.error || response.statusText}`)
      }
    } catch (error) {
      alert("Failed to upload file.")
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleDeleteAttachment = async (attachmentId: number) => {
    try {
      const response = await fetch(`/api/amcs/attachments/${attachmentId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (response.ok) {
        setAmc((prev: any) => ({
          ...prev,
          attachments: (prev?.attachments || []).filter((a: any) => a.id !== attachmentId),
        }))
      } else {
        alert("Failed to delete attachment.")
      }
    } catch (error) {
      alert("Network Error while deleting attachment.")
    }
  }

  const getDaysUntilExpiry = (dateStr?: string) => {
    if (!dateStr) return ""
    const diff = Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    if (diff < 0) return `${Math.abs(diff)}d overdue`
    if (diff === 0) return "Expires today"
    return `${diff}d remaining`
  }

  const formatINR = (amount: number) =>
    amount.toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    })

  const canManageAmc = isAdmin || !!myPermissions.manage_amc
  const isLegacyType =
    editType && !STANDARD_CONTRACT_TYPES.some((item) => item.value === editType)

  if (loading) {
    return (
      <AppLayout>
        <div className="max-w-5xl mx-auto py-16 text-center text-slate-400 text-sm">
          Loading AMC & license details...
        </div>
      </AppLayout>
    )
  }

  if (!amc) return null

  const isCritical = amc.status === "Expired" || amc.status === "Expiring_Soon"

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* TOP NAVIGATION ROW */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Link
            to="/amc"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to AMC & Licenses
          </Link>

          {canManageAmc && (
            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                onClick={openEditModal}
                className="bg-white border-slate-200 text-slate-700 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50/50 rounded-xl h-9 px-3.5 text-xs font-semibold"
              >
                <Edit className="w-3.5 h-3.5 mr-1.5" />
                Edit Contract
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    className="bg-white border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 rounded-xl h-9 px-3.5 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                    Delete
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="w-[90vw] max-w-[400px] bg-white rounded-2xl border-none shadow-2xl p-6">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-lg font-bold text-slate-900">
                      Delete AMC Contract?
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-sm text-slate-500">
                      This will permanently remove{" "}
                      <span className="font-semibold text-slate-700">{amc.vendorProduct}</span> and
                      all attached documents. This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="mt-4 gap-2">
                    <AlertDialogCancel className="rounded-xl border-slate-200">Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-red-600 hover:bg-red-700 text-white rounded-xl"
                      onClick={handleDelete}
                    >
                      Delete Contract
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
        </div>

        {/* HERO CONTRACT SUMMARY BANNER */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 text-white shadow-lg shadow-slate-900/10 border border-slate-800 relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-indigo-500/10 blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-white/10 text-indigo-200 border border-white/10">
                  {(amc.type || "Contract").replace(/_/g, " ")}
                </span>
                {amc.property?.name && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-white/5 text-slate-300 border border-white/10">
                    <Building2 className="w-3 h-3" />
                    {amc.property.name}
                  </span>
                )}
              </div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                {amc.vendorProduct}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide inline-flex items-center gap-1.5 border ${
                  amc.status === "Expired"
                    ? "bg-red-500/20 text-red-200 border-red-400/30"
                    : amc.status === "Expiring_Soon"
                    ? "bg-amber-500/20 text-amber-200 border-amber-400/30"
                    : "bg-emerald-500/20 text-emerald-200 border-emerald-400/30"
                }`}
              >
                {isCritical && <AlertTriangle className="w-3.5 h-3.5" />}
                {(amc.status || "Active").replace(/_/g, " ")}
              </span>
            </div>
          </div>
        </div>

        {/* 3-COLUMN KEY CONTRACT METRICS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          <Card className="border border-slate-200/70 shadow-sm rounded-2xl bg-white">
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Start Date
                </p>
                <p className="text-xl font-bold text-slate-900">
                  {amc.startDate ? new Date(amc.startDate).toLocaleDateString() : "—"}
                </p>
                <p className="text-xs text-slate-500 mt-1">Contract inception</p>
              </div>
              <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
                <Calendar className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card
            className={`border shadow-sm rounded-2xl bg-white ${
              amc.status === "Expired"
                ? "border-red-200 bg-red-50/20"
                : amc.status === "Expiring_Soon"
                ? "border-amber-200 bg-amber-50/20"
                : "border-slate-200/70"
            }`}
          >
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Expiry Date
                </p>
                <p
                  className={`text-xl font-bold ${
                    amc.status === "Expired"
                      ? "text-red-600"
                      : amc.status === "Expiring_Soon"
                      ? "text-amber-700"
                      : "text-slate-900"
                  }`}
                >
                  {amc.expiryDate ? new Date(amc.expiryDate).toLocaleDateString() : "—"}
                </p>
                {amc.expiryDate && (
                  <span
                    className={`inline-block mt-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                      amc.status === "Expired"
                        ? "bg-red-100 text-red-700"
                        : amc.status === "Expiring_Soon"
                        ? "bg-amber-100 text-amber-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {getDaysUntilExpiry(amc.expiryDate)}
                  </span>
                )}
              </div>
              <div
                className={`p-2.5 rounded-xl ${
                  amc.status === "Expired"
                    ? "bg-red-100 text-red-600"
                    : amc.status === "Expiring_Soon"
                    ? "bg-amber-100 text-amber-600"
                    : "bg-indigo-50 text-indigo-600"
                }`}
              >
                <Clock className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-slate-200/70 shadow-sm rounded-2xl bg-white">
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Annual Cost
                </p>
                <p className="text-xl font-bold text-slate-900">
                  {amc.cost ? formatINR(Number(amc.cost)) : "—"}
                </p>
                <p className="text-xs text-slate-500 mt-1">Forecasted renewal spend</p>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                <Wallet className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* INTERNAL NOTES CARD (Shown when notes exist) */}
        {amc.notes && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 p-5 md:p-6">
            <div className="flex items-center gap-2 mb-2">
              <StickyNote className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Internal Notes & Support Contacts
              </h3>
            </div>
            <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">{amc.notes}</p>
          </div>
        )}

        {/* ATTACHMENTS MANAGER */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Contract Documents & Licenses
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Signed SLAs, invoices, purchase orders, and license keys.
              </p>
            </div>

            {canManageAmc && (
              <div>
                <input
                  type="file"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                />
                <Button
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-9 px-4 text-xs font-semibold shadow-sm shadow-indigo-600/20 w-full sm:w-auto"
                >
                  <Upload className="w-3.5 h-3.5 mr-2" />
                  {isUploading ? "Uploading..." : "Upload File"}
                </Button>
              </div>
            )}
          </div>

          <div className="p-3 md:p-4">
            {!amc.attachments || amc.attachments.length === 0 ? (
              <div className="py-10 text-center bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-500">
                  No documents uploaded for this contract yet.
                </p>
                {canManageAmc && (
                  <p className="text-xs text-slate-400 mt-1">
                    Click &ldquo;Upload File&rdquo; above to attach PDFs, invoices, or license certificates.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {amc.attachments.map((doc: any) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50/60 hover:bg-slate-100/70 border border-slate-100 transition-colors group"
                  >
                    <a
                      href={`${doc.fileUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 min-w-0 flex-1"
                    >
                      <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-800 group-hover:text-indigo-600 transition-colors truncate flex items-center gap-1.5">
                          <span className="truncate">{doc.fileName}</span>
                          <ExternalLink className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          Uploaded{" "}
                          {doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : "recently"}
                        </div>
                      </div>
                    </a>

                    {canManageAmc && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteAttachment(doc.id)}
                        className="h-8 w-8 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg shrink-0"
                        title="Delete attachment"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* EDIT CONTRACT MODAL */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="w-[90vw] max-w-[460px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-1">
            <DialogTitle className="text-xl font-bold text-slate-900">Edit Contract</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Update contract dates, renewal cost, or vendor contact notes.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-4 mt-2 max-h-[75vh] overflow-y-auto pr-1">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Contract Type *
              </Label>
              <Select value={editType} onValueChange={setEditType}>
                <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                  <SelectValue placeholder="Select type..." />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                  {STANDARD_CONTRACT_TYPES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                  {isLegacyType && (
                    <SelectItem value={editType}>{editType.replace(/_/g, " ")}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Vendor / Product Name *
              </Label>
              <Input
                required
                value={editVendor}
                onChange={(e) => setEditVendor(e.target.value)}
                className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Annual Cost (₹)
              </Label>
              <Input
                type="number"
                value={editCost}
                onChange={(e) => setEditCost(e.target.value)}
                className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Start Date *
                </Label>
                <Input
                  type="date"
                  required
                  value={editStart}
                  onChange={(e) => setEditStart(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Expiry Date *
                </Label>
                <Input
                  type="date"
                  required
                  value={editEnd}
                  onChange={(e) => setEditEnd(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Internal Notes / Support Contact
              </Label>
              <Textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Phone numbers, portals, account IDs..."
                className="text-sm h-20 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
              />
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