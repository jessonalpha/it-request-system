import { useState, useEffect, useMemo, type FormEvent } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import {
  Search,
  Phone,
  Mail,
  Building2,
  Users,
  ShieldCheck,
  UserCheck,
  MapPin,
  Copy,
  Check,
  UserPlus,
  Inbox,
  Rows3,
  AlignJustify,
  X,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type SourceTab = "all" | "portal" | "email"
type RoleFilter = "All" | "Super_Admin" | "Admin" | "User"
type DensityMode = "comfortable" | "compact"

export default function Directory() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"

  const initialTabParam = searchParams.get("tab")
  const initialTab: SourceTab =
    initialTabParam === "email" || initialTabParam === "portal" ? initialTabParam : "all"
  const propertyQueryParam = searchParams.get("property")

  const [users, setUsers] = useState<any[]>([])
  const [properties, setProperties] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  // --- Filters & View State ---
  const [sourceTab, setSourceTab] = useState<SourceTab>(initialTab)
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("All")
  const [searchQuery, setSearchQuery] = useState("")
  const [density, setDensity] = useState<DensityMode>("comfortable")
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [scopedHotelId, setScopedHotelId] = useState<string | null>(propertyQueryParam)

  // --- Property Context Switcher State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(
    localStorage.getItem("activeProperty") || "All"
  )

  // --- Promote Email Contact -> Portal Staff Modal ---
  const [promoteTarget, setPromoteTarget] = useState<any | null>(null)
  const [promoFirstName, setPromoFirstName] = useState("")
  const [promoLastName, setPromoLastName] = useState("")
  const [promoUsername, setPromoUsername] = useState("")
  const [promoPassword, setPromoPassword] = useState("")
  const [promoPhone, setPromoPhone] = useState("")
  const [promoRole, setPromoRole] = useState("User")
  const [promoPropertyId, setPromoPropertyId] = useState("Global")
  const [promoSaving, setPromoSaving] = useState(false)
  const [promoError, setPromoError] = useState("")

  const handleLogout = () => {
    localStorage.clear()
    window.location.href = "/login"
  }

  useEffect(() => {
    const tabParam = searchParams.get("tab")
    if (tabParam === "email" || tabParam === "portal" || tabParam === "all") {
      setSourceTab(tabParam)
    }
    setScopedHotelId(searchParams.get("property"))
  }, [searchParams])

  useEffect(() => {
    const token = localStorage.getItem("token")
    if (!token || token === "undefined") {
      navigate("/login")
      return
    }

    const headers = { Authorization: `Bearer ${token}` }

    const loadDirectory = async () => {
      try {
        const [propAccessRes, propsRes] = await Promise.all([
          fetch("/api/my-properties", { headers }),
          fetch("/api/properties", { headers }),
        ])

        if (propAccessRes.ok) {
          const propData = await propAccessRes.json()
          const propsList = Array.isArray(propData.properties) ? propData.properties : []
          setAllowedProperties(propsList)

          if (propData.role !== "Super_Admin" && activeProperty === "All") {
            const defaultProp = propsList.length > 0 ? propsList[0].id.toString() : ""
            setActiveProperty(defaultProp)
            localStorage.setItem("activeProperty", defaultProp)
          }
        }

        if (propsRes.ok) {
          const allProps = await propsRes.json()
          setProperties(Array.isArray(allProps) ? allProps : [])
        }

        const response = await fetch(
          `/api/users?propertyFilter=${activeProperty}&source=all`,
          { headers }
        )
        if (response.status === 401 || response.status === 403) return handleLogout()
        if (response.ok) {
          const data = await response.json()
          setUsers(Array.isArray(data) ? data : [])
        }
      } catch (error) {
        console.error("Failed to fetch directory contacts:", error)
      } finally {
        setLoading(false)
      }
    }

    loadDirectory()
  }, [navigate, activeProperty])

  const handleContextSwitch = (val: string) => {
    setActiveProperty(val)
    localStorage.setItem("activeProperty", val)
    window.location.reload()
  }

  const getDisplayName = (u: any) => {
    if (!u) return "Unknown"
    if (u.firstName || u.lastName) {
      return `${u.firstName || ""} ${u.lastName || ""}`.trim()
    }
    return u.email?.split("@")[0] || "Unknown"
  }

  const getInitials = (u: any) => {
    const name = getDisplayName(u)
    const parts = name.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    return name.slice(0, 2).toUpperCase()
  }

  const getRoleBadgeStyle = (role?: string) => {
    if (role === "Super_Admin") return "bg-amber-50 text-amber-700 border-amber-200/80"
    if (role === "Admin") return "bg-indigo-50 text-indigo-700 border-indigo-200/80"
    return "bg-slate-100 text-slate-600 border-slate-200/80"
  }

  const handleCopyEmail = (id: number, email: string) => {
    navigator.clipboard?.writeText(email).catch(() => {})
    setCopiedId(id)
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600)
  }

  const clearHotelScope = () => {
    setScopedHotelId(null)
    const next = new URLSearchParams(searchParams)
    next.delete("property")
    setSearchParams(next)
  }

  const openPromoteModal = (contact: any) => {
    const suggestedUsername = (contact.email?.split("@")[0] || "staff")
      .replace(/[^a-z0-9._-]/gi, "")
      .toLowerCase()

    setPromoteTarget(contact)
    setPromoFirstName(contact.firstName || "")
    setPromoLastName(contact.lastName || "")
    setPromoUsername(suggestedUsername)
    setPromoPassword("")
    setPromoPhone(contact.phone || "")
    setPromoRole("User")
    setPromoPropertyId(contact.propertyId ? String(contact.propertyId) : "Global")
    setPromoError("")
  }

  const handlePromoteSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!promoteTarget) return
    setPromoError("")
    setPromoSaving(true)

    try {
      const res = await fetch(`/api/users/${promoteTarget.id}/promote`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          username: promoUsername,
          firstName: promoFirstName,
          lastName: promoLastName,
          password: promoPassword,
          role: promoRole,
          phone: promoPhone,
          propertyId: promoPropertyId,
        }),
      })

      if (res.ok) {
        const promoted = await res.json()
        setUsers((prev) => prev.map((u) => (u.id === promoted.id ? promoted : u)))
        setPromoteTarget(null)
      } else {
        const err = await res.json().catch(() => ({}))
        setPromoError(err.error || "Could not register contact.")
      }
    } catch {
      setPromoError("Network error while registering user.")
    } finally {
      setPromoSaving(false)
    }
  }

  // --- Base Scoped List (respects optional ?property= link from Hotel Details) ---
  const scopedUsers = useMemo(() => {
    if (!scopedHotelId) return users
    return users.filter((u) => String(u.propertyId || "") === scopedHotelId)
  }, [users, scopedHotelId])

  const scopedHotelName = useMemo(() => {
    if (!scopedHotelId) return null
    const found = properties.find((p) => String(p.id) === scopedHotelId)
    return found ? `${found.name} (${found.code})` : `Property #${scopedHotelId}`
  }, [properties, scopedHotelId])

  // --- Metrics ---
  const portalCount = useMemo(
    () => scopedUsers.filter((u) => u.accountSource !== "EMAIL_CONTACT").length,
    [scopedUsers]
  )

  const emailContactCount = useMemo(
    () => scopedUsers.filter((u) => u.accountSource === "EMAIL_CONTACT").length,
    [scopedUsers]
  )

  const uniqueLocationsCount = useMemo(() => {
    const locs = new Set(scopedUsers.map((u) => u.property?.name || "Global HQ"))
    return locs.size
  }, [scopedUsers])

  // --- Filtered Rows ---
  const displayedContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return scopedUsers.filter((u) => {
      const isEmailContact = u.accountSource === "EMAIL_CONTACT"
      const matchesSource =
        sourceTab === "all" ||
        (sourceTab === "portal" && !isEmailContact) ||
        (sourceTab === "email" && isEmailContact)

      const matchesRole = roleFilter === "All" || (u.role || "User") === roleFilter

      const searchString = `${u.firstName || ""} ${u.lastName || ""} ${u.username || ""} ${
        u.email || ""
      } ${u.phone || ""} ${u.role || ""} ${u.property?.name || "Global HQ"} ${
        u.property?.code || ""
      }`.toLowerCase()

      return matchesSource && matchesRole && searchString.includes(q)
    })
  }, [scopedUsers, sourceTab, roleFilter, searchQuery])

  const rowPadClass = density === "compact" ? "py-2" : "py-3.5"

  return (
    <AppLayout
      activeProperty={activeProperty}
      allowedProperties={allowedProperties}
      onPropertyChange={handleContextSwitch}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* COMMAND HEADER */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
              Contacts Directory
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Row-by-row directory of portal-registered staff and auto-captured email contacts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {scopedHotelName && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700">
                <Building2 className="w-3.5 h-3.5" />
                {scopedHotelName}
                <button
                  type="button"
                  onClick={clearHotelScope}
                  className="ml-0.5 hover:text-indigo-950"
                  aria-label="Clear property filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 text-xs font-semibold text-slate-600 shadow-xs">
              <Users className="w-3.5 h-3.5 text-indigo-600" />
              Showing {displayedContacts.length} of {scopedUsers.length} contacts
            </span>
          </div>
        </header>

        {/* 4-COLUMN METRICS GRID */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <Card
            onClick={() => setSourceTab("all")}
            className={`cursor-pointer border-none transition-all rounded-2xl bg-white ${
              sourceTab === "all"
                ? "ring-2 ring-indigo-600 shadow-md"
                : "shadow-sm hover:shadow-md opacity-85 hover:opacity-100"
            }`}
          >
            <CardContent className="p-5 md:p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
                  <Users className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2.5} />
                </div>
                <span className="hidden sm:inline-block text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                  Combined
                </span>
              </div>
              <h3 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                {scopedUsers.length}
              </h3>
              <p className="text-xs md:text-sm font-medium text-slate-500 mt-1">All Contacts</p>
            </CardContent>
          </Card>

          <Card
            onClick={() => setSourceTab("portal")}
            className={`cursor-pointer border-none transition-all rounded-2xl bg-white ${
              sourceTab === "portal"
                ? "ring-2 ring-emerald-600 shadow-md"
                : "shadow-sm hover:shadow-md opacity-85 hover:opacity-100"
            }`}
          >
            <CardContent className="p-5 md:p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
                  <UserCheck className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2.5} />
                </div>
                <span className="hidden sm:inline-block text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  Registered
                </span>
              </div>
              <h3 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                {portalCount}
              </h3>
              <p className="text-xs md:text-sm font-medium text-slate-500 mt-1">Portal Staff</p>
            </CardContent>
          </Card>

          <Card
            onClick={() => setSourceTab("email")}
            className={`cursor-pointer border-none transition-all rounded-2xl bg-white ${
              sourceTab === "email"
                ? "ring-2 ring-sky-600 shadow-md"
                : "shadow-sm hover:shadow-md opacity-85 hover:opacity-100"
            }`}
          >
            <CardContent className="p-5 md:p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 rounded-xl bg-sky-50 text-sky-600">
                  <Inbox className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2.5} />
                </div>
                <span className="hidden sm:inline-block text-[11px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md">
                  Auto-picked
                </span>
              </div>
              <h3 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                {emailContactCount}
              </h3>
              <p className="text-xs md:text-sm font-medium text-slate-500 mt-1">Email Contacts</p>
            </CardContent>
          </Card>

          <Card className="border border-slate-200/70 shadow-sm rounded-2xl bg-white">
            <CardContent className="p-5 md:p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
                  <MapPin className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2.5} />
                </div>
                <span className="hidden sm:inline-block text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                  Properties
                </span>
              </div>
              <h3 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                {uniqueLocationsCount}
              </h3>
              <p className="text-xs md:text-sm font-medium text-slate-500 mt-1">Locations</p>
            </CardContent>
          </Card>
        </div>

        {/* FILTER & DENSITY TOOLBAR */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-3 md:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Source Segmented Tabs */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl w-fit overflow-x-auto max-w-full">
            {(
              [
                { id: "all", label: "All Contacts", count: scopedUsers.length },
                { id: "portal", label: "Portal Staff", count: portalCount },
                { id: "email", label: "Email Contacts", count: emailContactCount },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  sourceTab === tab.id
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    sourceTab === tab.id
                      ? "bg-indigo-50 text-indigo-700"
                      : "bg-slate-200/80 text-slate-500"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Right Controls: Search + Role Filter + Density Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 lg:justify-end">
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search name, email, phone, hotel..."
                className="pl-9 h-9 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 text-xs md:text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <Select
              value={roleFilter}
              onValueChange={(v) => setRoleFilter(v as RoleFilter)}
            >
              <SelectTrigger className="h-9 w-full sm:w-[140px] rounded-xl bg-slate-50 border-slate-200 text-xs font-medium">
                <SelectValue placeholder="All Roles" />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="All">All Roles</SelectItem>
                <SelectItem value="Super_Admin">Super Admin</SelectItem>
                <SelectItem value="Admin">Admin</SelectItem>
                <SelectItem value="User">User</SelectItem>
              </SelectContent>
            </Select>

            <div
              className="hidden sm:flex items-center bg-slate-100 p-1 rounded-xl shrink-0"
              title="Row Density"
            >
              <button
                type="button"
                onClick={() => setDensity("comfortable")}
                className={`p-1.5 rounded-lg transition-all ${
                  density === "comfortable"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
                title="Comfortable rows"
                aria-label="Comfortable row density"
              >
                <Rows3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDensity("compact")}
                className={`p-1.5 rounded-lg transition-all ${
                  density === "compact"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
                title="Compact rows"
                aria-label="Compact row density"
              >
                <AlignJustify className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* ROW-BY-ROW CONTACTS TABLE */}
        <Card className="bg-white border border-slate-200/70 rounded-2xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-400">
              Loading contacts directory...
            </div>
          ) : displayedContacts.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-500">
                No contacts found matching your filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto w-full">
              <Table className="min-w-[820px] w-full">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 border-b border-slate-100 hover:bg-slate-50/80">
                    <TableHead className="px-4 h-11 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Contact
                    </TableHead>
                    <TableHead className="px-4 h-11 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Source
                    </TableHead>
                    <TableHead className="px-4 h-11 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Role
                    </TableHead>
                    <TableHead className="px-4 h-11 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Email
                    </TableHead>
                    <TableHead className="px-4 h-11 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Phone
                    </TableHead>
                    <TableHead className="px-4 h-11 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Property
                    </TableHead>
                    <TableHead className="px-4 h-11 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedContacts.map((contact) => {
                    const isEmailContact = contact.accountSource === "EMAIL_CONTACT"
                    const roleLabel = (contact.role || "User").replace(/_/g, " ")

                    return (
                      <TableRow
                        key={contact.id}
                        className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/80 transition-colors group"
                      >
                        {/* CONTACT NAME & AVATAR */}
                        <TableCell className={`px-4 ${rowPadClass}`}>
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`h-8 w-8 rounded-lg font-bold text-xs flex items-center justify-center shrink-0 ${
                                isEmailContact
                                  ? "bg-sky-50 text-sky-700 border border-sky-200/70"
                                  : "bg-indigo-50 text-indigo-700 border border-indigo-200/70"
                              }`}
                            >
                              {getInitials(contact)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 text-xs md:text-sm truncate max-w-[200px]">
                                {getDisplayName(contact)}
                              </p>
                              {!isEmailContact && contact.username && (
                                <p className="text-[11px] text-slate-400 truncate">
                                  @{contact.username}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        {/* SOURCE TYPE */}
                        <TableCell className={`px-4 ${rowPadClass}`}>
                          {isEmailContact ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-50 text-sky-700 border border-sky-200/80 whitespace-nowrap">
                              <Inbox className="w-3 h-3" /> Email Contact
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/80 whitespace-nowrap">
                              <ShieldCheck className="w-3 h-3" /> Portal Staff
                            </span>
                          )}
                        </TableCell>

                        {/* ROLE */}
                        <TableCell className={`px-4 ${rowPadClass}`}>
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap ${getRoleBadgeStyle(
                              contact.role
                            )}`}
                          >
                            {isEmailContact ? "External / Email" : roleLabel}
                          </span>
                        </TableCell>

                        {/* EMAIL + HOVER COPY */}
                        <TableCell className={`px-4 ${rowPadClass}`}>
                          <div className="flex items-center gap-1.5 max-w-[240px]">
                            <a
                              href={`mailto:${contact.email}`}
                              className="text-xs md:text-sm text-slate-700 hover:text-indigo-600 truncate transition-colors"
                              title={contact.email}
                            >
                              {contact.email}
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopyEmail(contact.id, contact.email)}
                              className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all shrink-0"
                              title="Copy email"
                              aria-label="Copy email"
                            >
                              {copiedId === contact.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </TableCell>

                        {/* PHONE */}
                        <TableCell className={`px-4 ${rowPadClass} whitespace-nowrap`}>
                          {contact.phone ? (
                            <a
                              href={`tel:${contact.phone}`}
                              className="inline-flex items-center gap-1.5 text-xs text-slate-700 hover:text-emerald-700 transition-colors"
                            >
                              <Phone className="w-3 h-3 text-slate-400" />
                              {contact.phone}
                            </a>
                          ) : (
                            <span className="text-xs text-slate-300">—</span>
                          )}
                        </TableCell>

                        {/* PROPERTY */}
                        <TableCell className={`px-4 ${rowPadClass} whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[140px]">
                              {contact.property ? contact.property.name : "Global HQ"}
                            </span>
                            {contact.property?.code && (
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                                {contact.property.code}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        {/* ACTIONS */}
                        <TableCell className={`px-4 ${rowPadClass} text-right whitespace-nowrap`}>
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isAdmin && isEmailContact && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openPromoteModal(contact)}
                                className="h-7 px-2.5 text-[11px] font-semibold rounded-lg border-indigo-200 text-indigo-700 hover:bg-indigo-50 hover:text-indigo-800"
                              >
                                <UserPlus className="w-3 h-3 mr-1" /> Register
                              </Button>
                            )}
                            <a
                              href={`mailto:${contact.email}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                              title={`Email ${getDisplayName(contact)}`}
                            >
                              <Mail className="w-4 h-4" />
                            </a>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </div>

      {/* PROMOTE EMAIL CONTACT TO PORTAL STAFF MODAL */}
      <Dialog
        open={Boolean(promoteTarget)}
        onOpenChange={(open) => !open && setPromoteTarget(null)}
      >
        <DialogContent className="w-[92vw] max-w-[460px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">
              Register as Portal Staff
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Upgrade{" "}
              <span className="font-semibold text-slate-700">{promoteTarget?.email}</span>{" "}
              from an auto-captured email contact to a registered portal user. They will also
              appear under their hotel&apos;s Assigned Personnel list.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePromoteSubmit} className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  First Name
                </Label>
                <Input
                  required
                  value={promoFirstName}
                  onChange={(e) => setPromoFirstName(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Last Name
                </Label>
                <Input
                  value={promoLastName}
                  onChange={(e) => setPromoLastName(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Username
                </Label>
                <Input
                  required
                  value={promoUsername}
                  onChange={(e) => setPromoUsername(e.target.value)}
                  placeholder="e.g. arun.pankaj"
                  className="h-10 rounded-xl bg-slate-50 border-slate-200"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Portal Password
                </Label>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={promoPassword}
                  onChange={(e) => setPromoPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="h-10 rounded-xl bg-slate-50 border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Role
                </Label>
                <Select value={promoRole} onValueChange={setPromoRole}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white">
                    <SelectItem value="User">User</SelectItem>
                    <SelectItem value="Admin">Admin</SelectItem>
                    {userRole === "Super_Admin" && (
                      <SelectItem value="Super_Admin">Super Admin</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Phone (Optional)
                </Label>
                <Input
                  value={promoPhone}
                  onChange={(e) => setPromoPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="h-10 rounded-xl bg-slate-50 border-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Assigned Hotel
              </Label>
              <Select value={promoPropertyId} onValueChange={setPromoPropertyId}>
                <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="Global">Global HQ</SelectItem>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name} ({p.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {promoError && (
              <div className="p-3 rounded-xl text-xs font-medium bg-red-50 text-red-700 border border-red-200">
                {promoError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPromoteTarget(null)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={promoSaving}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold"
              >
                {promoSaving ? "Registering..." : "Confirm Registration"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}