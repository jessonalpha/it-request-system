import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import {
  Plus,
  Trash2,
  Edit,
  Building2,
  Shield,
  FileText,
  Download,
  LayoutDashboard,
  Mail,
  Search,
  Upload,
  CheckCircle2,
  Globe,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import EmailSettingsPanel from "@/components/EmailSettingsPanel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import * as XLSX from "xlsx"

interface PropertyFormState {
  id: number | null
  name: string
  code: string
  address: string
  landphone: string
  location: string
  facebook: string
  instagram: string
  youtube: string
  linkedin: string
  threads: string
  website: string
}

const EMPTY_PROPERTY: PropertyFormState = {
  id: null,
  name: "",
  code: "",
  address: "",
  landphone: "",
  location: "",
  facebook: "",
  instagram: "",
  youtube: "",
  linkedin: "",
  threads: "",
  website: "",
}

const DEFAULT_PERMISSIONS: Record<string, any> = {
  view_all_tickets: false,
  create_tickets: true,
  edit_tickets: false,
  delete_tickets: false,
  view_all_projects: false,
  create_projects: false,
  edit_projects: false,
  delete_projects: false,
  add_quotes: false,
  edit_quotes: false,
  delete_quotes: false,
  view_amc: false,
  manage_amc: false,
  execute_checklists: true,
  manage_templates: false,
  view_resources: true,
  upload_resources: false,
  delete_resources: false,
  multi_property: [],
}

function normalizeProperty(p?: any): PropertyFormState {
  if (!p) return { ...EMPTY_PROPERTY }
  return {
    id: p.id ?? null,
    name: p.name || "",
    code: p.code || "",
    address: p.address || "",
    landphone: p.landphone || "",
    location: p.location || "",
    facebook: p.facebook || "",
    instagram: p.instagram || "",
    youtube: p.youtube || "",
    linkedin: p.linkedin || "",
    threads: p.threads || "",
    website: p.website || "",
  }
}

function parseUserPermissions(raw: any): Record<string, any> {
  if (!raw || raw === "{}") return { ...DEFAULT_PERMISSIONS }
  if (typeof raw === "object") return { ...DEFAULT_PERMISSIONS, ...raw }
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object"
      ? { ...DEFAULT_PERMISSIONS, ...parsed }
      : { ...DEFAULT_PERMISSIONS }
  } catch {
    return { ...DEFAULT_PERMISSIONS }
  }
}

export default function Settings() {
  const navigate = useNavigate()
  const userRole = localStorage.getItem("role") || "User"
  const isSuperAdmin = userRole === "Super_Admin"

  // --- Core State ---
  const [activeTab, setActiveTab] = useState<
    "branding" | "properties" | "permissions" | "audit" | "email"
  >(isSuperAdmin ? "branding" : "email")
  const [appSettings, setAppSettings] = useState({ companyName: "IT NextGen", logoUrl: "" })
  const [logoFailed, setLogoFailed] = useState(false)
  const [properties, setProperties] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [userPropertyId, setUserPropertyId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  // --- Search States ---
  const [propertySearch, setPropertySearch] = useState("")
  const [permissionSearch, setPermissionSearch] = useState("")

  // --- Property Context Switcher State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(
    localStorage.getItem("activeProperty") || "All"
  )

  // --- Branding State ---
  const [companyName, setCompanyName] = useState("")
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [savingBranding, setSavingBranding] = useState(false)
  const [brandingSaved, setBrandingSaved] = useState(false)

  // --- Property Modal & Delete State ---
  const [isPropOpen, setIsPropOpen] = useState(false)
  const [propData, setPropData] = useState<PropertyFormState>({ ...EMPTY_PROPERTY })
  const [deletePropTarget, setDeletePropTarget] = useState<any | null>(null)

  // --- Permissions Modal State ---
  const [isPermOpen, setIsPermOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<any>(null)
  const [userPermissions, setUserPermissions] = useState<Record<string, any>>({
    ...DEFAULT_PERMISSIONS,
  })
  const [savingPerms, setSavingPerms] = useState(false)

  // --- Audit State ---
  const [isDownloading, setIsDownloading] = useState(false)

  const handleLogout = () => {
    localStorage.clear()
    window.location.href = "/login"
  }

  useEffect(() => {
    if (userRole !== "Super_Admin" && userRole !== "Admin") {
      navigate("/dashboard")
      return
    }

    const token = localStorage.getItem("token")
    if (!token || token === "undefined") {
      navigate("/login")
      return
    }

    const headers = { Authorization: `Bearer ${token}` }

    const fetchAll = async () => {
      try {
        const [profileRes, myPropRes, settingsRes, propsRes, usersRes] = await Promise.all([
          fetch("/api/profile", { headers }),
          fetch("/api/my-properties", { headers }),
          fetch("/api/settings", { headers }),
          fetch("/api/properties", { headers }),
          userRole === "Super_Admin" ? fetch("/api/users", { headers }) : Promise.resolve(null),
        ])

        if (
          profileRes.status === 401 ||
          settingsRes.status === 401 ||
          propsRes.status === 401 ||
          (usersRes && usersRes.status === 401)
        ) {
          return handleLogout()
        }

        if (profileRes.ok) {
          const profile = await profileRes.json()
          setUserPropertyId(profile.propertyId ?? null)
        }

        if (myPropRes.ok) {
          const propAccess = await myPropRes.json()
          setAllowedProperties(Array.isArray(propAccess.properties) ? propAccess.properties : [])
        }

        if (settingsRes.ok) {
          const data = await settingsRes.json()
          setAppSettings({
            companyName: data.companyName || "IT NextGen",
            logoUrl: data.logoUrl || "",
          })
          setCompanyName(data.companyName || "")
          setLogoFailed(false)
        }

        if (propsRes.ok) {
          const data = await propsRes.json()
          setProperties(Array.isArray(data) ? data : [])
        }

        if (usersRes && usersRes.ok) {
          const data = await usersRes.json()
          setUsers(Array.isArray(data) ? data : [])
        }
      } catch (error) {
        console.error("Failed to load settings console data:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchAll()
  }, [navigate, userRole])

  const handleContextSwitch = (val: string) => {
    setActiveProperty(val)
    localStorage.setItem("activeProperty", val)
    window.location.reload()
  }

  // --- Branding Actions ---
  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData()
    formData.append("companyName", companyName)
    if (logoFile) formData.append("logo", logoFile)

    setSavingBranding(true)
    setBrandingSaved(false)
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData,
      })
      if (response.ok) {
        const updated = await response.json()
        setAppSettings({
          companyName: updated.companyName || companyName,
          logoUrl: updated.logoUrl || "",
        })
        setLogoFile(null)
        setLogoFailed(false)
        setBrandingSaved(true)
        setTimeout(() => setBrandingSaved(false), 4000)
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`Failed to save settings: ${err.message || err.error || response.statusText}`)
      }
    } catch (error) {
      console.error(error)
      alert("Failed to save settings.")
    } finally {
      setSavingBranding(false)
    }
  }

  // --- Property Actions ---
  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const method = propData.id ? "PUT" : "POST"
      const url = propData.id ? `/api/properties/${propData.id}` : "/api/properties"

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify(propData),
      })

      if (response.ok) {
        const savedProp = await response.json()
        if (propData.id) {
          setProperties(properties.map((p) => (p.id === propData.id ? savedProp : p)))
        } else {
          setProperties([...properties, savedProp])
        }
        setIsPropOpen(false)
        setPropData({ ...EMPTY_PROPERTY })
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`Failed to save property: ${err.message || err.error || response.statusText}`)
      }
    } catch (error) {
      console.error(error)
      alert("Network error while saving property.")
    }
  }

  const confirmDeleteProperty = async () => {
    if (!deletePropTarget) return
    const targetId = deletePropTarget.id

    try {
      const response = await fetch(`/api/properties/${targetId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (response.ok) {
        setProperties(properties.filter((p) => p.id !== targetId))
      } else {
        alert("Cannot delete property. It is currently linked to existing users or assets.")
      }
    } catch (error) {
      console.error(error)
      alert("Error deleting property.")
    } finally {
      setDeletePropTarget(null)
    }
  }

  // --- Permissions Actions ---
  const openPermissionsModal = (user: any) => {
    setSelectedUser(user)
    setUserPermissions(parseUserPermissions(user.permissions))
    setIsPermOpen(true)
  }

  const handlePropertyToggle = (propId: number) => {
    const current = Array.isArray(userPermissions.multi_property)
      ? userPermissions.multi_property
      : []
    if (current.includes(propId)) {
      setUserPermissions({
        ...userPermissions,
        multi_property: current.filter((id: number) => id !== propId),
      })
    } else {
      setUserPermissions({
        ...userPermissions,
        multi_property: [...current, propId],
      })
    }
  }

  const handleSavePermissions = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUser) return

    setSavingPerms(true)
    try {
      const response = await fetch(`/api/users/${selectedUser.id}/permissions`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ permissions: userPermissions }),
      })
      if (response.ok) {
        const updatedUser = await response.json()
        setUsers(users.map((u) => (u.id === updatedUser.id ? updatedUser : u)))
        setIsPermOpen(false)
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`Failed to save permissions: ${err.message || err.error || response.statusText}`)
      }
    } catch (error) {
      console.error(error)
      alert("Failed to save permissions.")
    } finally {
      setSavingPerms(false)
    }
  }

  // --- Audit Logs Actions ---
  const downloadAuditLog = async () => {
    setIsDownloading(true)
    try {
      const response = await fetch("/api/audit", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (!response.ok) throw new Error("Failed to fetch audit logs")
      const data = await response.json()

      const exportData = (Array.isArray(data) ? data : []).map((log: any) => ({
        "Date & Time": new Date(log.date).toLocaleString(),
        "User Email": log.user,
        Module: log.module,
        "Action Performed": log.action,
        Details: log.details,
      }))

      if (exportData.length === 0) {
        alert("No audit log entries found.")
        return
      }

      const worksheet = XLSX.utils.json_to_sheet(exportData)
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, "System Audit Trail")
      XLSX.writeFile(workbook, `Audit_Log_${Date.now()}.xlsx`)
    } catch (error) {
      console.error(error)
      alert("Failed to download audit log.")
    } finally {
      setIsDownloading(false)
    }
  }

  // --- Helpers & Filtered Lists ---
  const getDisplayName = (u: any) => {
    if (!u) return "—"
    if (u.firstName || u.lastName) return `${u.firstName || ""} ${u.lastName || ""}`.trim()
    return u.email?.split("@")[0] || "—"
  }

  const getInitials = (u: any) => {
    const name = getDisplayName(u)
    const parts = name.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    return name.slice(0, 2).toUpperCase()
  }

  const nonSuperAdminUsers = useMemo(
    () => users.filter((u) => u.role !== "Super_Admin"),
    [users]
  )

  const filteredProperties = useMemo(() => {
    const q = propertySearch.trim().toLowerCase()
    return properties.filter((p) => {
      const str = `${p.name || ""} ${p.code || ""} ${p.address || ""} ${p.location || ""}`.toLowerCase()
      return str.includes(q)
    })
  }, [properties, propertySearch])

  const filteredPermissionUsers = useMemo(() => {
    const q = permissionSearch.trim().toLowerCase()
    return nonSuperAdminUsers.filter((u) => {
      const str = `${u.firstName || ""} ${u.lastName || ""} ${u.email || ""} ${u.role || ""}`.toLowerCase()
      return str.includes(q)
    })
  }, [nonSuperAdminUsers, permissionSearch])

  const formatPermissionLabel = (perm: string) =>
    perm
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ")

  return (
    <AppLayout
      activeProperty={activeProperty}
      allowedProperties={allowedProperties}
      onPropertyChange={handleContextSwitch}
    >
      <div className="max-w-7xl mx-auto space-y-6 pb-8">
        {/* COMMAND HEADER */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
                {isSuperAdmin ? "Super Admin Console" : "Hotel Mailbox Settings"}
              </h1>
              {isSuperAdmin ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200/80">
                  <Shield className="w-3 h-3" /> Root Access
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                  <Mail className="w-3 h-3" /> Hotel IT Admin
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {isSuperAdmin
                ? "Manage global branding, hotel properties, granular user permissions, two-way email mailboxes, and audit trails."
                : "Configure incoming and outgoing email mailboxes for your hotel to create and manage support tickets via email."}
            </p>
          </div>
        </header>

        {/* PILL TAB BAR (Super Admin Only — IT Admins land directly on Mailbox Settings) */}
        {isSuperAdmin && (
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-2.5 flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
            {[
              { id: "branding", label: "Branding", icon: LayoutDashboard },
              { id: "properties", label: "Properties", icon: Building2 },
              { id: "permissions", label: "Permissions", icon: Shield },
              { id: "audit", label: "Audit Logs", icon: FileText },
              { id: "email", label: "Email Settings", icon: Mail },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/20"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* TAB 1: BRANDING (Super Admin Only) */}
        {isSuperAdmin && activeTab === "branding" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
              <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900">Tenant Customization</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update the company name and navigation logo displayed across the workspace and PDF reports.
                </p>
              </div>
              <div className="p-6">
                <form onSubmit={handleSaveBranding} className="space-y-5">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Company Name *
                    </Label>
                    <Input
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      required
                      className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Navigation Logo (Optional)
                    </Label>
                    <div className="border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-2xl p-5 text-center cursor-pointer bg-slate-50 transition-colors relative">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setLogoFile(e.target.files ? e.target.files[0] : null)}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                      <div className="flex flex-col items-center">
                        <Upload className="w-6 h-6 text-indigo-400 mb-1.5" />
                        <span className="text-xs md:text-sm font-semibold text-slate-700 break-all">
                          {logoFile ? logoFile.name : "Click to upload a new PNG or SVG logo"}
                        </span>
                        <span className="text-[11px] text-slate-400 mt-0.5">
                          Recommended: transparent PNG, height ~40px
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Button
                      type="submit"
                      disabled={savingBranding}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-6 rounded-xl shadow-sm shadow-indigo-600/20 font-semibold"
                    >
                      {savingBranding ? "Saving..." : "Save Configuration"}
                    </Button>

                    {brandingSaved && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
                        <CheckCircle2 className="w-4 h-4" /> Branding saved! Refresh to update top bar.
                      </span>
                    )}
                  </div>
                </form>
              </div>
            </div>

            {/* Live Header Preview */}
            <div className="lg:col-span-5 bg-white rounded-2xl shadow-sm border border-slate-200/70 p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                  Live Navigation Preview
                </h3>
                <div className="rounded-xl bg-slate-900 text-white px-4 py-3.5 flex items-center justify-between shadow-md">
                  <div className="flex items-center gap-3 min-w-0">
                    {appSettings.logoUrl && !logoFailed && (
                      <img
                        src={appSettings.logoUrl}
                        alt={companyName || "Logo"}
                        onError={() => setLogoFailed(true)}
                        className="h-8 w-auto rounded object-contain shrink-0"
                      />
                    )}
                    <span className="font-bold text-base truncate">
                      {companyName || appSettings.companyName || "IT NextGen"}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-1 rounded-md bg-slate-800 text-amber-400 border border-slate-700 shrink-0">
                    Super Admin
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                  Changes apply globally to the top navigation ribbon, exported helpdesk reports, email headers, and executive project PDFs.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PROPERTIES (Super Admin Only) */}
        {isSuperAdmin && activeTab === "properties" && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search properties by name, code, or city..."
                  className="pl-10 h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                  value={propertySearch}
                  onChange={(e) => setPropertySearch(e.target.value)}
                />
              </div>

              <Button
                onClick={() => {
                  setPropData({ ...EMPTY_PROPERTY })
                  setIsPropOpen(true)
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-4 rounded-xl shadow-sm shadow-indigo-600/20 font-semibold w-full sm:w-auto"
              >
                <Plus className="w-4 h-4 mr-2" /> Add Property
              </Button>
            </div>

            <div className="overflow-x-auto w-full">
              <Table className="min-w-[680px] w-full">
                <TableHeader>
                  <TableRow className="border-b border-slate-100 bg-slate-50/50 hover:bg-slate-50/50">
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider w-[110px]">
                      Code
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Property Name
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Address & City
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Contact
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={5} className="text-center py-12 text-slate-400 text-sm">
                        Loading properties...
                      </TableCell>
                    </TableRow>
                  ) : filteredProperties.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={5} className="text-center py-12 text-slate-400 text-sm">
                        No properties found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredProperties.map((p) => (
                      <TableRow
                        key={p.id}
                        className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors"
                      >
                        <TableCell className="px-5 py-3.5">
                          <span className="px-2.5 py-1 rounded-md font-mono text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                            {p.code}
                          </span>
                        </TableCell>
                        <TableCell className="px-5 py-3.5 font-semibold text-slate-900 text-sm">
                          {p.name}
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-slate-500 text-xs md:text-sm">
                          <div className="truncate max-w-[240px]">{p.address || "—"}</div>
                          {p.location && (
                            <div className="text-[11px] text-slate-400 font-medium">{p.location}</div>
                          )}
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-slate-600 text-xs md:text-sm whitespace-nowrap">
                          {p.landphone || "—"}
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setPropData(normalizeProperty(p))
                                setIsPropOpen(true)
                              }}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                              title="Edit property"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeletePropTarget(p)}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                              title="Delete property"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* TAB 3: PERMISSIONS (Super Admin Only) */}
        {isSuperAdmin && activeTab === "permissions" && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Granular Feature Access</h2>
                <p className="text-xs text-slate-500">
                  Assign multi-property visibility and module permissions per staff member.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search staff or email..."
                  className="pl-10 h-9 rounded-xl bg-slate-50 border-slate-200 text-xs focus-visible:ring-indigo-500"
                  value={permissionSearch}
                  onChange={(e) => setPermissionSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="overflow-x-auto w-full">
              <Table className="min-w-[600px] w-full">
                <TableHeader>
                  <TableRow className="border-b border-slate-100 bg-slate-50/50 hover:bg-slate-50/50">
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Staff Member
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Email
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Role
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={4} className="text-center py-12 text-slate-400 text-sm">
                        Loading staff accounts...
                      </TableCell>
                    </TableRow>
                  ) : filteredPermissionUsers.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={4} className="text-center py-12 text-slate-400 text-sm">
                        No staff members match your search.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredPermissionUsers.map((u) => (
                      <TableRow
                        key={u.id}
                        className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors"
                      >
                        <TableCell className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                              {getInitials(u)}
                            </div>
                            <span className="font-semibold text-slate-900 text-sm">
                              {getDisplayName(u)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-slate-600 text-xs md:text-sm">
                          {u.email}
                        </TableCell>
                        <TableCell className="px-5 py-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap border ${
                              u.role === "Admin"
                                ? "bg-indigo-50 text-indigo-700 border-indigo-100"
                                : "bg-slate-100 text-slate-700 border-slate-200/80"
                            }`}
                          >
                            {(u.role || "User").replace(/_/g, " ")}
                          </span>
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-right whitespace-nowrap">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openPermissionsModal(u)}
                            className="h-8 rounded-xl border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold"
                          >
                            <Shield className="w-3.5 h-3.5 mr-1.5" /> Manage Access
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* TAB 4: AUDIT LOGS (Super Admin Only) */}
        {isSuperAdmin && activeTab === "audit" && (
          <div className="max-w-2xl bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-6 text-white">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-white/10 text-emerald-300 border border-white/10">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold">System Audit Trail</h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Export a complete chronological record of operational activity across all modules.
                  </p>
                </div>
              </div>
            </div>
            <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs md:text-sm text-slate-600 leading-relaxed">
                Includes ticket updates, project milestones, vendor quotation uploads, routine checklist submissions, user management changes, and Resource Hub uploads.
              </p>
              <Button
                onClick={downloadAuditLog}
                disabled={isDownloading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white h-11 px-5 rounded-xl shadow-sm shadow-emerald-600/20 font-semibold shrink-0"
              >
                <Download className="w-4 h-4 mr-2" />
                {isDownloading ? "Generating..." : "Download Excel (.xlsx)"}
              </Button>
            </div>
          </div>
        )}

        {/* TAB 5: TWO-WAY EMAIL SETTINGS (Super Admin + Hotel IT Admin) */}
        {activeTab === "email" && (
          <EmailSettingsPanel
            userRole={userRole}
            userPropertyId={userPropertyId}
            properties={properties}
          />
        )}
      </div>

      {/* ADD / EDIT PROPERTY MODAL */}
      <Dialog
        open={isPropOpen}
        onOpenChange={(open) => {
          setIsPropOpen(open)
          if (!open) setPropData({ ...EMPTY_PROPERTY })
        }}
      >
        <DialogContent className="w-[92vw] max-w-[560px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-1">
            <DialogTitle className="text-xl font-bold text-slate-900">
              {propData.id ? "Edit Property" : "Add New Property"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Configure hotel details, contact numbers, and web channels shown in Hotel Details.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSaveProperty}
            className="space-y-4 mt-2 max-h-[72vh] overflow-y-auto pr-1"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Property Name *
                </Label>
                <Input
                  required
                  value={propData.name}
                  onChange={(e) => setPropData({ ...propData, name: e.target.value })}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Short Code *
                </Label>
                <Input
                  required
                  value={propData.code}
                  onChange={(e) => setPropData({ ...propData, code: e.target.value })}
                  placeholder="e.g. GGTVM"
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 uppercase"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Address
              </Label>
              <Textarea
                value={propData.address}
                onChange={(e) => setPropData({ ...propData, address: e.target.value })}
                className="h-20 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Phone
                </Label>
                <Input
                  value={propData.landphone}
                  onChange={(e) => setPropData({ ...propData, landphone: e.target.value })}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Location / City
                </Label>
                <Input
                  value={propData.location}
                  onChange={(e) => setPropData({ ...propData, location: e.target.value })}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            {/* Optional Web & Social Channels */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <Globe className="w-3.5 h-3.5 text-indigo-500" />
                Web & Social Links (Optional)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  placeholder="Website URL"
                  value={propData.website}
                  onChange={(e) => setPropData({ ...propData, website: e.target.value })}
                  className="h-9 text-xs rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
                <Input
                  placeholder="Facebook URL"
                  value={propData.facebook}
                  onChange={(e) => setPropData({ ...propData, facebook: e.target.value })}
                  className="h-9 text-xs rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
                <Input
                  placeholder="Instagram URL"
                  value={propData.instagram}
                  onChange={(e) => setPropData({ ...propData, instagram: e.target.value })}
                  className="h-9 text-xs rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
                <Input
                  placeholder="LinkedIn URL"
                  value={propData.linkedin}
                  onChange={(e) => setPropData({ ...propData, linkedin: e.target.value })}
                  className="h-9 text-xs rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
                <Input
                  placeholder="YouTube URL"
                  value={propData.youtube}
                  onChange={(e) => setPropData({ ...propData, youtube: e.target.value })}
                  className="h-9 text-xs rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
                <Input
                  placeholder="Threads URL"
                  value={propData.threads}
                  onChange={(e) => setPropData({ ...propData, threads: e.target.value })}
                  className="h-9 text-xs rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white mt-2 h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              {propData.id ? "Save Property Changes" : "Create Property"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* DELETE PROPERTY CONFIRMATION */}
      <AlertDialog
        open={!!deletePropTarget}
        onOpenChange={(open) => !open && setDeletePropTarget(null)}
      >
        <AlertDialogContent className="w-[90vw] max-w-[400px] bg-white rounded-2xl border-none shadow-2xl p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">
              Delete Property?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-500">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-700">{deletePropTarget?.name}</span>?
              Properties linked to existing users or assets cannot be removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel className="rounded-xl border-slate-200">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl"
              onClick={confirmDeleteProperty}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* PERMISSIONS MODAL */}
      <Dialog open={isPermOpen} onOpenChange={setIsPermOpen}>
        <DialogContent className="w-[92vw] max-w-[640px] bg-white p-6 rounded-2xl border-none shadow-2xl max-h-[88vh] flex flex-col">
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-xl font-bold text-slate-900">
              Feature Access Matrix
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Configure module permissions and property visibility for{" "}
              <strong className="text-slate-700">{selectedUser?.email}</strong>.
            </DialogDescription>
          </DialogHeader>

          <form
            id="permissionsForm"
            onSubmit={handleSavePermissions}
            className="flex-1 overflow-y-auto pr-1 mt-4 space-y-5"
          >
            {/* Multi-Property Access */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-1.5">
                Property Visibility (Multi-Property Access)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {properties.map((p) => {
                  const checked = (userPermissions.multi_property || []).includes(p.id)
                  return (
                    <label
                      key={p.id}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors text-xs font-medium ${
                        checked
                          ? "bg-indigo-50/70 border-indigo-200 text-indigo-900"
                          : "bg-slate-50 border-slate-200/70 text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handlePropertyToggle(p.id)}
                        className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500 shrink-0"
                      />
                      <span className="truncate">{p.name}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Ticket Module */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-1.5">
                Ticket Module
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {["view_all_tickets", "create_tickets", "edit_tickets", "delete_tickets"].map(
                  (perm) => {
                    const checked = !!userPermissions[perm]
                    return (
                      <label
                        key={perm}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors text-xs font-medium ${
                          checked
                            ? "bg-indigo-50/70 border-indigo-200 text-indigo-900"
                            : "bg-slate-50 border-slate-200/70 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setUserPermissions({ ...userPermissions, [perm]: e.target.checked })
                          }
                          className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500 shrink-0"
                        />
                        <span className="truncate">{formatPermissionLabel(perm)}</span>
                      </label>
                    )
                  }
                )}
              </div>
            </div>

            {/* Projects & Quotes Module */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-1.5">
                Project & Quotes Module
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  "view_all_projects",
                  "create_projects",
                  "edit_projects",
                  "delete_projects",
                  "add_quotes",
                  "edit_quotes",
                  "delete_quotes",
                ].map((perm) => {
                  const checked = !!userPermissions[perm]
                  return (
                    <label
                      key={perm}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors text-xs font-medium ${
                        checked
                          ? "bg-indigo-50/70 border-indigo-200 text-indigo-900"
                          : "bg-slate-50 border-slate-200/70 text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setUserPermissions({ ...userPermissions, [perm]: e.target.checked })
                        }
                        className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500 shrink-0"
                      />
                      <span className="truncate">{formatPermissionLabel(perm)}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Operations Modules */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-1.5">
                Operations Modules
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  "execute_checklists",
                  "manage_templates",
                  "view_resources",
                  "upload_resources",
                  "delete_resources",
                  "view_amc",
                  "manage_amc",
                ].map((perm) => {
                  const checked = !!userPermissions[perm]
                  return (
                    <label
                      key={perm}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors text-xs font-medium ${
                        checked
                          ? "bg-indigo-50/70 border-indigo-200 text-indigo-900"
                          : "bg-slate-50 border-slate-200/70 text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setUserPermissions({ ...userPermissions, [perm]: e.target.checked })
                        }
                        className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500 shrink-0"
                      />
                      <span className="truncate">{formatPermissionLabel(perm)}</span>
                    </label>
                  )
                })}
              </div>
            </div>
          </form>

          <div className="pt-4 mt-4 border-t border-slate-100 shrink-0">
            <Button
              type="submit"
              form="permissionsForm"
              disabled={savingPerms}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              {savingPerms ? "Saving Permissions..." : "Save Permissions"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}