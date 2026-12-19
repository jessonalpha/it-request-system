import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import {
  Building2,
  MapPin,
  Phone,
  Globe,
  MessageCircle,
  Camera,
  Video,
  Briefcase,
  AtSign,
  Users as UsersIcon,
  Search,
  Settings,
  ShieldCheck,
  Mail,
  ExternalLink,
  Inbox,
  ArrowRight,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export default function HotelDetails() {
  const navigate = useNavigate()

  const [properties, setProperties] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")

  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"

  // --- Property Filter State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(
    localStorage.getItem("activeProperty") || "All"
  )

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

    const headers = { Authorization: `Bearer ${token}` }

    const loadHotelData = async () => {
      try {
        const propAccessRes = await fetch("/api/my-properties", { headers })
        if (propAccessRes.ok) {
          const accessData = await propAccessRes.json()
          const propsList = Array.isArray(accessData.properties) ? accessData.properties : []
          setAllowedProperties(propsList)

          if (accessData.role !== "Super_Admin" && activeProperty === "All") {
            const defaultProp = propsList.length > 0 ? propsList[0].id.toString() : ""
            setActiveProperty(defaultProp)
            localStorage.setItem("activeProperty", defaultProp)
          }
        }

        const [propRes, userRes] = await Promise.all([
          fetch("/api/properties", { headers }),
          fetch(`/api/users?propertyFilter=${activeProperty}&source=all`, { headers }),
        ])

        if (
          propRes.status === 401 ||
          propRes.status === 403 ||
          userRes.status === 401 ||
          userRes.status === 403
        ) {
          return handleLogout()
        }

        if (propRes.ok) {
          const propData = await propRes.json()
          setProperties(Array.isArray(propData) ? propData : [])
        }
        if (userRes.ok) {
          const userData = await userRes.json()
          setUsers(Array.isArray(userData) ? userData : [])
        }
      } catch (error) {
        console.error("Failed to fetch hotel details:", error)
      } finally {
        setLoading(false)
      }
    }

    loadHotelData()
  }, [navigate, activeProperty])

  const handleContextSwitch = (val: string) => {
    setActiveProperty(val)
    localStorage.setItem("activeProperty", val)
    window.location.reload()
  }

  const getDisplayName = (staff: any) => {
    if (!staff) return "—"
    if (staff.firstName || staff.lastName) {
      return `${staff.firstName || ""} ${staff.lastName || ""}`.trim()
    }
    return staff.email?.split("@")[0] || "—"
  }

  const getInitials = (staff: any) => {
    const name = getDisplayName(staff)
    if (name === "—") return "?"
    const parts = name.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    return name.slice(0, 2).toUpperCase()
  }

  const getRoleBadgeClass = (role?: string) => {
    if (role === "Super_Admin") return "bg-amber-50 text-amber-700 border-amber-200/80"
    if (role === "Admin") return "bg-indigo-50 text-indigo-700 border-indigo-100"
    return "bg-slate-100 text-slate-700 border-slate-200/80"
  }

  // Strictly separate portal-registered staff from auto-captured email contacts
  const portalUsers = useMemo(
    () => users.filter((u) => u.accountSource !== "EMAIL_CONTACT"),
    [users]
  )

  const emailContactUsers = useMemo(
    () => users.filter((u) => u.accountSource === "EMAIL_CONTACT"),
    [users]
  )

  // Properties visible in the current context (before text search)
  const contextProperties = useMemo(() => {
    return properties.filter(
      (h) => activeProperty === "All" || h.id.toString() === activeProperty
    )
  }, [properties, activeProperty])

  // Filter properties by search query and active context
  const filteredProperties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return contextProperties.filter((h) => {
      const searchString = `${h.name || ""} ${h.code || ""} ${h.location || ""} ${
        h.address || ""
      }`.toLowerCase()
      return searchString.includes(q)
    })
  }, [contextProperties, searchQuery])

  // --- Computed Metrics (Portal Staff Only) ---
  const contextPropertyIds = useMemo(
    () => new Set(contextProperties.map((h) => h.id)),
    [contextProperties]
  )

  const assignedStaffInContext = useMemo(
    () => portalUsers.filter((u) => contextPropertyIds.has(u.propertyId)),
    [portalUsers, contextPropertyIds]
  )

  const assignedAdminsCount = useMemo(
    () =>
      assignedStaffInContext.filter(
        (u) => u.role === "Admin" || u.role === "Super_Admin"
      ).length,
    [assignedStaffInContext]
  )

  const uniqueLocationsCount = useMemo(() => {
    const locs = new Set(
      contextProperties
        .map((h) => (h.location || "").trim())
        .filter((loc) => loc.length > 0)
    )
    return locs.size || contextProperties.length
  }, [contextProperties])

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
              Hotel Details & Staffing
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Active properties, contact channels, and portal-registered personnel.
            </p>
          </div>

          {isAdmin && (
            <Button
              onClick={() => navigate("/settings")}
              className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-4 rounded-xl shadow-md shadow-indigo-600/20 font-semibold w-full sm:w-auto"
            >
              <Settings className="w-4 h-4 mr-2" /> Manage Hotels
            </Button>
          )}
        </header>

        {/* 4-COLUMN NEWGEN METRICS GRID */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <Card className="border border-slate-200/70 shadow-sm rounded-2xl bg-white">
            <CardContent className="p-5 md:p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
                  <Building2 className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2.5} />
                </div>
                <span className="hidden sm:inline-block text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                  Active scope
                </span>
              </div>
              <h3 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                {contextProperties.length}
              </h3>
              <p className="text-xs md:text-sm font-medium text-slate-500 mt-1">Properties</p>
            </CardContent>
          </Card>

          <Card className="border border-slate-200/70 shadow-sm rounded-2xl bg-white">
            <CardContent className="p-5 md:p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 rounded-xl bg-blue-50 text-blue-600">
                  <UsersIcon className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2.5} />
                </div>
                <span className="hidden sm:inline-block text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                  Portal registered
                </span>
              </div>
              <h3 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                {assignedStaffInContext.length}
              </h3>
              <p className="text-xs md:text-sm font-medium text-slate-500 mt-1">Assigned Staff</p>
            </CardContent>
          </Card>

          <Card className="border border-slate-200/70 shadow-sm rounded-2xl bg-white">
            <CardContent className="p-5 md:p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
                  <ShieldCheck className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2.5} />
                </div>
                <span className="hidden sm:inline-block text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                  IT leads
                </span>
              </div>
              <h3 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                {assignedAdminsCount}
              </h3>
              <p className="text-xs md:text-sm font-medium text-slate-500 mt-1">Property Admins</p>
            </CardContent>
          </Card>

          <Card className="border border-slate-200/70 shadow-sm rounded-2xl bg-white">
            <CardContent className="p-5 md:p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
                  <MapPin className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2.5} />
                </div>
                <span className="hidden sm:inline-block text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  Regions
                </span>
              </div>
              <h3 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                {uniqueLocationsCount}
              </h3>
              <p className="text-xs md:text-sm font-medium text-slate-500 mt-1">Locations</p>
            </CardContent>
          </Card>
        </div>

        {/* SEARCH TOOLBAR */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-3 md:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by hotel name, code, or city..."
              className="pl-10 h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <span className="text-xs font-semibold text-slate-500 px-2">
            Showing {filteredProperties.length} of {contextProperties.length}{" "}
            {contextProperties.length === 1 ? "property" : "properties"}
          </span>
        </div>

        {/* HOTEL CARDS LIST */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/70 p-12 text-center text-sm text-slate-400">
            Loading hotel details...
          </div>
        ) : filteredProperties.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
            <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-500">
              {searchQuery
                ? `No properties found matching "${searchQuery}" in this context.`
                : "No properties found in this context."}
            </p>
          </div>
        ) : (
          <div className="space-y-6 pb-8">
            {filteredProperties.map((hotel) => {
              const hotelStaff = portalUsers.filter((u) => u.propertyId === hotel.id)
              const hotelEmailCount = emailContactUsers.filter(
                (u) => u.propertyId === hotel.id
              ).length
              const hasSocials =
                hotel.website ||
                hotel.facebook ||
                hotel.instagram ||
                hotel.linkedin ||
                hotel.youtube ||
                hotel.threads

              return (
                <Card
                  key={hotel.id}
                  className="bg-white border border-slate-200/70 rounded-2xl shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col lg:flex-row"
                >
                  {/* LEFT PANEL: PROPERTY PROFILE */}
                  <div className="bg-slate-50/70 p-5 md:p-6 lg:w-[36%] border-b lg:border-b-0 lg:border-r border-slate-200/70 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start gap-3.5 mb-5">
                        <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-sm shadow-indigo-600/20 shrink-0">
                          <Building2 className="w-5 h-5 md:w-6 md:h-6" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-lg md:text-xl font-bold text-slate-900 leading-snug">
                            {hotel.name}
                          </h2>
                          <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-100">
                            {hotel.code}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-3 text-sm text-slate-600">
                        {(hotel.address || hotel.location) && (
                          <div className="flex items-start gap-3">
                            <div className="p-1.5 rounded-lg bg-white border border-slate-200/80 text-slate-400 shrink-0 mt-0.5">
                              <MapPin className="w-3.5 h-3.5" />
                            </div>
                            <span className="leading-relaxed text-xs md:text-sm text-slate-700">
                              {hotel.address}
                              {hotel.address && hotel.location && <br />}
                              {hotel.location && (
                                <span className="text-slate-500 font-medium">{hotel.location}</span>
                              )}
                            </span>
                          </div>
                        )}

                        {hotel.landphone && (
                          <a
                            href={`tel:${hotel.landphone}`}
                            className="flex items-center gap-3 group/tel w-fit"
                          >
                            <div className="p-1.5 rounded-lg bg-white border border-slate-200/80 text-slate-400 group-hover/tel:text-emerald-600 group-hover/tel:border-emerald-200 transition-colors shrink-0">
                              <Phone className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-xs md:text-sm font-medium text-slate-700 group-hover/tel:text-emerald-700 transition-colors">
                              {hotel.landphone}
                            </span>
                          </a>
                        )}

                        {hotel.website && (
                          <a
                            href={hotel.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 group/web min-w-0"
                          >
                            <div className="p-1.5 rounded-lg bg-white border border-slate-200/80 text-slate-400 group-hover/web:text-indigo-600 group-hover/web:border-indigo-200 transition-colors shrink-0">
                              <Globe className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-xs md:text-sm font-medium text-slate-700 group-hover/web:text-indigo-600 transition-colors truncate flex items-center gap-1">
                              <span className="truncate">
                                {hotel.website.replace(/^https?:\/\//, "")}
                              </span>
                              <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                            </span>
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Social Links Row */}
                    <div className="pt-5 mt-6 border-t border-slate-200/70">
                      {hasSocials ? (
                        <div className="flex flex-wrap gap-2">
                          {hotel.website && (
                            <a
                              href={hotel.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 bg-white border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-100 hover:border-slate-300 transition-colors shadow-xs"
                              title="Website"
                            >
                              <Globe className="w-4 h-4" />
                            </a>
                          )}
                          {hotel.facebook && (
                            <a
                              href={hotel.facebook}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 bg-white border border-slate-200 text-blue-600 rounded-xl hover:bg-blue-50 hover:border-blue-200 transition-colors shadow-xs"
                              title="Facebook"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                          {hotel.instagram && (
                            <a
                              href={hotel.instagram}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 bg-white border border-slate-200 text-pink-600 rounded-xl hover:bg-pink-50 hover:border-pink-200 transition-colors shadow-xs"
                              title="Instagram"
                            >
                              <Camera className="w-4 h-4" />
                            </a>
                          )}
                          {hotel.linkedin && (
                            <a
                              href={hotel.linkedin}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 bg-white border border-slate-200 text-sky-600 rounded-xl hover:bg-sky-50 hover:border-sky-200 transition-colors shadow-xs"
                              title="LinkedIn"
                            >
                              <Briefcase className="w-4 h-4" />
                            </a>
                          )}
                          {hotel.youtube && (
                            <a
                              href={hotel.youtube}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 bg-white border border-slate-200 text-red-600 rounded-xl hover:bg-red-50 hover:border-red-200 transition-colors shadow-xs"
                              title="YouTube"
                            >
                              <Video className="w-4 h-4" />
                            </a>
                          )}
                          {hotel.threads && (
                            <a
                              href={hotel.threads}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 bg-white border border-slate-200 text-slate-800 rounded-xl hover:bg-slate-100 hover:border-slate-300 transition-colors shadow-xs"
                              title="Threads"
                            >
                              <AtSign className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">
                          No web or social channels configured
                        </span>
                      )}
                    </div>
                  </div>

                  {/* RIGHT PANEL: PORTAL-REGISTERED ASSIGNED PERSONNEL */}
                  <div className="p-5 md:p-6 lg:w-[64%] bg-white w-full overflow-hidden flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs md:text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                            <UsersIcon className="w-4 h-4 text-indigo-600" />
                            Assigned Personnel
                          </h3>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                            Portal Users Only
                          </span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">
                          {hotelStaff.length} {hotelStaff.length === 1 ? "Member" : "Members"}
                        </span>
                      </div>

                      {hotelStaff.length === 0 ? (
                        <div className="py-10 px-6 text-center bg-slate-50/70 border border-dashed border-slate-200 rounded-xl">
                          <UsersIcon className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                          <p className="text-xs md:text-sm font-medium text-slate-500">
                            No portal-registered staff currently assigned to this property.
                          </p>
                        </div>
                      ) : (
                        <div className="border border-slate-200/70 rounded-xl overflow-x-auto w-full">
                          <Table className="min-w-[460px] w-full">
                            <TableHeader>
                              <TableRow className="border-b border-slate-100 bg-slate-50/60 hover:bg-slate-50/60">
                                <TableHead className="font-semibold text-slate-500 h-10 px-4 text-[11px] uppercase tracking-wider">
                                  Staff Name
                                </TableHead>
                                <TableHead className="font-semibold text-slate-500 h-10 px-4 text-[11px] uppercase tracking-wider">
                                  Role
                                </TableHead>
                                <TableHead className="font-semibold text-slate-500 h-10 px-4 text-[11px] uppercase tracking-wider">
                                  Contact Details
                                </TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {hotelStaff.map((staff) => (
                                <TableRow
                                  key={staff.id}
                                  className="border-b border-slate-50 last:border-b-0 hover:bg-slate-50/80 transition-colors"
                                >
                                  <TableCell className="px-4 py-3">
                                    <div className="flex items-center gap-2.5">
                                      <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                                        {getInitials(staff)}
                                      </div>
                                      <div className="min-w-0">
                                        <span className="font-semibold text-slate-900 text-xs md:text-sm block truncate">
                                          {getDisplayName(staff)}
                                        </span>
                                        {staff.username && (
                                          <span className="text-[11px] text-slate-400">
                                            @{staff.username}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell className="px-4 py-3">
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap border ${getRoleBadgeClass(
                                        staff.role
                                      )}`}
                                    >
                                      {(staff.role || "User").replace(/_/g, " ")}
                                    </span>
                                  </TableCell>
                                  <TableCell className="px-4 py-3 text-slate-600 text-xs space-y-1">
                                    <a
                                      href={`mailto:${staff.email}`}
                                      className="flex items-center gap-1.5 hover:text-indigo-600 transition-colors truncate max-w-[220px] md:max-w-none"
                                      title={staff.email}
                                    >
                                      <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                      <span className="truncate">{staff.email}</span>
                                    </a>
                                    {staff.phone && (
                                      <a
                                        href={`tel:${staff.phone}`}
                                        className="flex items-center gap-1.5 hover:text-emerald-700 transition-colors truncate"
                                      >
                                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                        <span className="truncate">{staff.phone}</span>
                                      </a>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </div>

                    {/* Footer Link to Email Contacts in Directory */}
                    {hotelEmailCount > 0 && (
                      <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <Inbox className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>
                            <strong className="text-slate-700">{hotelEmailCount}</strong>{" "}
                            auto-captured email {hotelEmailCount === 1 ? "contact" : "contacts"}{" "}
                            excluded from this table.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/contacts?tab=email&property=${hotel.id}`)
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
                        >
                          View in Directory <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </AppLayout>
  )
}