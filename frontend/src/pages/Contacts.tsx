import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import {
  Search,
  Phone,
  Mail,
  Building2,
  Users,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"

export default function Contacts() {
  const navigate = useNavigate()

  const [users, setUsers] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<"All" | "Admins" | "Users">("All")
  const [loading, setLoading] = useState(true)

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

    const loadDirectory = async () => {
      try {
        const propRes = await fetch("/api/my-properties", { headers })
        if (propRes.ok) {
          const propData = await propRes.json()
          const propsList = Array.isArray(propData.properties) ? propData.properties : []
          setAllowedProperties(propsList)

          if (propData.role !== "Super_Admin" && activeProperty === "All") {
            const defaultProp = propsList.length > 0 ? propsList[0].id.toString() : ""
            setActiveProperty(defaultProp)
            localStorage.setItem("activeProperty", defaultProp)
          }
        }

        const response = await fetch(`/api/users?propertyFilter=${activeProperty}`, { headers })
        if (response.status === 401 || response.status === 403) return handleLogout()
        if (response.ok) {
          const data = await response.json()
          setUsers(Array.isArray(data) ? data : [])
        }
      } catch (error) {
        console.error("Failed to fetch directory users:", error)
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
    if (role === "Super_Admin") {
      return {
        pill: "bg-amber-50 text-amber-700 border-amber-200/80",
        avatar: "bg-amber-100 text-amber-800 ring-amber-200/70",
      }
    }
    if (role === "Admin") {
      return {
        pill: "bg-indigo-50 text-indigo-700 border-indigo-100",
        avatar: "bg-indigo-100 text-indigo-700 ring-indigo-200/70",
      }
    }
    return {
      pill: "bg-slate-100 text-slate-700 border-slate-200/80",
      avatar: "bg-blue-50 text-blue-700 ring-blue-100",
    }
  }

  const displayedUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return users.filter((u) => {
      const isUserAdmin = u.role === "Admin" || u.role === "Super_Admin"
      const matchesRole =
        roleFilter === "All" ||
        (roleFilter === "Admins" && isUserAdmin) ||
        (roleFilter === "Users" && !isUserAdmin)

      const searchString = `${u.firstName || ""} ${u.lastName || ""} ${u.email || ""} ${
        u.phone || ""
      } ${u.property?.name || "Global HQ"} ${u.property?.code || ""}`.toLowerCase()

      return matchesRole && searchString.includes(q)
    })
  }, [users, searchQuery, roleFilter])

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
              Staff Directory
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Contact details, roles, and property assignments across your team.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 text-xs font-semibold text-slate-600 shadow-xs w-fit">
            <Users className="w-3.5 h-3.5 text-indigo-600" />
            Showing {displayedUsers.length} of {users.length} staff
          </span>
        </header>

        {/* SEARCH & ROLE FILTER TOOLBAR */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-3 md:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search name, email, phone, or hotel..."
              className="pl-10 h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl w-fit">
            {(["All", "Admins", "Users"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setRoleFilter(tab)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  roleFilter === tab
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* DIRECTORY GRID */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/70 p-12 text-center text-sm text-slate-400">
            Loading staff directory...
          </div>
        ) : displayedUsers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-500">
              No staff members found matching your criteria.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6 pb-6">
            {displayedUsers.map((user) => {
              const roleStyle = getRoleBadgeStyle(user.role)
              const roleLabel = (user.role || "User").replace(/_/g, " ")

              return (
                <Card
                  key={user.id}
                  className="bg-white border border-slate-200/70 rounded-2xl shadow-sm hover:shadow-md hover:border-indigo-200 transition-all group"
                >
                  <CardContent className="p-5 md:p-6">
                    {/* Header: Avatar + Name + Role Pill */}
                    <div className="flex items-start gap-3.5 mb-4">
                      <div
                        className={`h-12 w-12 rounded-2xl ring-1 flex items-center justify-center shrink-0 font-bold text-sm tracking-wide ${roleStyle.avatar}`}
                      >
                        {getInitials(user)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-slate-900 text-base truncate group-hover:text-indigo-700 transition-colors">
                            {getDisplayName(user)}
                          </h3>
                        </div>
                        <span
                          className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${roleStyle.pill}`}
                        >
                          {roleLabel}
                        </span>
                      </div>
                    </div>

                    {/* Contact Details */}
                    <div className="space-y-2.5 text-sm text-slate-600">
                      <a
                        href={`mailto:${user.email}`}
                        className="flex items-center gap-2.5 p-2 -mx-2 rounded-xl hover:bg-slate-50 transition-colors group/link"
                      >
                        <div className="p-1.5 rounded-lg bg-slate-100 text-slate-500 group-hover/link:bg-indigo-50 group-hover/link:text-indigo-600 transition-colors shrink-0">
                          <Mail className="w-3.5 h-3.5" />
                        </div>
                        <span className="truncate text-xs md:text-sm font-medium text-slate-700 group-hover/link:text-indigo-600">
                          {user.email}
                        </span>
                      </a>

                      {user.phone ? (
                        <a
                          href={`tel:${user.phone}`}
                          className="flex items-center gap-2.5 p-2 -mx-2 rounded-xl hover:bg-slate-50 transition-colors group/link"
                        >
                          <div className="p-1.5 rounded-lg bg-slate-100 text-slate-500 group-hover/link:bg-emerald-50 group-hover/link:text-emerald-600 transition-colors shrink-0">
                            <Phone className="w-3.5 h-3.5" />
                          </div>
                          <span className="text-xs md:text-sm font-medium text-slate-700 group-hover/link:text-emerald-700">
                            {user.phone}
                          </span>
                        </a>
                      ) : (
                        <div className="flex items-center gap-2.5 px-2 py-1.5 -mx-2 text-slate-400">
                          <div className="p-1.5 rounded-lg bg-slate-50 text-slate-300 shrink-0">
                            <Phone className="w-3.5 h-3.5" />
                          </div>
                          <span className="text-xs italic">No phone number added</span>
                        </div>
                      )}
                    </div>

                    {/* Property Footer */}
                    <div className="flex items-center justify-between gap-2 pt-3.5 mt-4 border-t border-slate-100">
                      <div className="flex items-center gap-2 min-w-0 text-xs font-medium text-slate-600">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {user.property ? user.property.name : "Global HQ"}
                        </span>
                      </div>
                      {user.property?.code && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 shrink-0">
                          {user.property.code}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </AppLayout>
  )
}