import { useState, useEffect, useMemo } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Search,
  Plus,
  Trash2,
  Edit,
  Key,
  Shield,
  UserX,
  UserCheck,
  Unlink,
  AlertTriangle,
  Mail,
  Phone,
  Building2,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export default function Users() {
  const navigate = useNavigate()

  const [users, setUsers] = useState<any[]>([])
  const [properties, setProperties] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"All" | "Active" | "Inactive">("All")
  const [roleFilter, setRoleFilter] = useState<"All" | "Admins" | "Users">("All")
  const [loading, setLoading] = useState(true)

  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"

  // --- Property Context Switcher State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(
    localStorage.getItem("activeProperty") || "All"
  )

  // --- Add / Edit User Modal State ---
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [username, setUsername] = useState("")
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [role, setRole] = useState("User")
  const [propertyId, setPropertyId] = useState("Global")
  const [password, setPassword] = useState("")
  const [isSavingUser, setIsSavingUser] = useState(false)

  // --- Reset Password Modal State ---
  const [isResetOpen, setIsResetOpen] = useState(false)
  const [resetUserId, setResetUserId] = useState<number | null>(null)
  const [resetUserLabel, setResetUserLabel] = useState("")
  const [newPassword, setNewPassword] = useState("")

  // --- Offboarding (Inactive / Remove Summary) State ---
  const [offboardUser, setOffboardUser] = useState<any>(null)
  const [offboardMode, setOffboardMode] = useState<"deactivate" | "delete" | null>(null)
  const [linkedItems, setLinkedItems] = useState<any>(null)
  const [loadingLinks, setLoadingLinks] = useState(false)
  const [isProcessingOffboard, setIsProcessingOffboard] = useState(false)

  const handleLogout = () => {
    localStorage.clear()
    window.location.href = "/login"
  }

  useEffect(() => {
    if (!isAdmin) {
      navigate("/dashboard")
      return
    }

    const token = localStorage.getItem("token")
    if (!token || token === "undefined") {
      navigate("/login")
      return
    }

    const headers = { Authorization: `Bearer ${token}` }

    const loadUserManagement = async () => {
      try {
        const [propsRes, myPropsRes, usersRes] = await Promise.all([
          fetch("/api/properties", { headers }),
          fetch("/api/my-properties", { headers }),
          fetch(`/api/users?propertyFilter=${activeProperty}&includeInactive=true`, { headers }),
        ])

        if (usersRes.status === 401 || usersRes.status === 403) {
          return handleLogout()
        }

        if (propsRes.ok) {
          const propsData = await propsRes.json()
          setProperties(Array.isArray(propsData) ? propsData : [])
        }

        if (myPropsRes.ok) {
          const accessData = await myPropsRes.json()
          const allowedList = Array.isArray(accessData.properties) ? accessData.properties : []
          setAllowedProperties(allowedList)

          if (accessData.role !== "Super_Admin" && activeProperty === "All") {
            const defaultProp = allowedList.length > 0 ? allowedList[0].id.toString() : ""
            setActiveProperty(defaultProp)
            localStorage.setItem("activeProperty", defaultProp)
          }
        }

        if (usersRes.ok) {
          const usersData = await usersRes.json()
          setUsers(Array.isArray(usersData) ? usersData : [])
        }
      } catch (error) {
        console.error("Failed to fetch users:", error)
      } finally {
        setLoading(false)
      }
    }

    loadUserManagement()
  }, [navigate, isAdmin, activeProperty])

  const handleContextSwitch = (val: string) => {
    setActiveProperty(val)
    localStorage.setItem("activeProperty", val)
    window.location.reload()
  }

  const selectableProperties = useMemo(() => {
    if (userRole === "Super_Admin") {
      return properties.length > 0 ? properties : allowedProperties
    }
    return allowedProperties.length > 0 ? allowedProperties : properties
  }, [userRole, properties, allowedProperties])

  // --- CRUD Actions ---
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault()

    const payload = {
      username: username.trim().toLowerCase(),
      firstName,
      lastName,
      email,
      phone,
      role,
      propertyId: propertyId === "Global" || !propertyId ? null : propertyId,
      ...(!editId && { password }),
    }

    setIsSavingUser(true)
    try {
      const url = editId ? `/api/users/${editId}` : "/api/users"
      const method = editId ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify(payload),
      })

      if (response.ok) {
        const savedUser = await response.json()
        if (editId) {
          setUsers(users.map((u) => (u.id === editId ? savedUser : u)))
        } else if (
          activeProperty === "All" ||
          savedUser.propertyId?.toString() === activeProperty
        ) {
          setUsers([savedUser, ...users])
        }
        setIsModalOpen(false)
        resetForm()
      } else {
        const errData = await response.json().catch(() => ({}))
        alert(errData.error || "Failed to save user. Username or email might already exist.")
      }
    } catch {
      alert("Network Error: Could not connect to the server.")
    } finally {
      setIsSavingUser(false)
    }
  }

  // --- Offboarding (Inactive / Remove) Actions ---
  const openOffboardModal = async (user: any, mode: "deactivate" | "delete") => {
    setOffboardUser(user)
    setOffboardMode(mode)
    setLoadingLinks(true)
    setLinkedItems(null)

    try {
      const res = await fetch(`/api/users/${user.id}/linked-items`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (res.ok) {
        const data = await res.json()
        setLinkedItems({
          taggedTickets: data.taggedTickets || [],
          taggedProjects: data.taggedProjects || [],
          createdTickets: data.createdTickets || [],
          createdProjects: data.createdProjects || [],
          activityCounts: data.activityCounts || {
            ticketComments: 0,
            projectComments: 0,
            quotes: 0,
            checklists: 0,
            resources: 0,
          },
        })
      } else {
        alert("Failed to load user's linked tickets and projects.")
      }
    } catch (error) {
      console.error("Failed to load linked items:", error)
    } finally {
      setLoadingLinks(false)
    }
  }

  const handleUnlinkTask = async (type: "ticket" | "project" | "all", itemId?: number) => {
    if (!offboardUser) return
    try {
      const res = await fetch(`/api/users/${offboardUser.id}/unlink`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ type, itemId }),
      })

      if (res.ok && linkedItems) {
        if (type === "all") {
          setLinkedItems({ ...linkedItems, taggedTickets: [], taggedProjects: [] })
        } else if (type === "ticket") {
          setLinkedItems({
            ...linkedItems,
            taggedTickets: linkedItems.taggedTickets.filter((t: any) => t.id !== itemId),
          })
        } else if (type === "project") {
          setLinkedItems({
            ...linkedItems,
            taggedProjects: linkedItems.taggedProjects.filter((p: any) => p.id !== itemId),
          })
        }
      } else {
        alert("Failed to unlink task.")
      }
    } catch {
      alert("Network error while unlinking task.")
    }
  }

  const handleConfirmOffboard = async () => {
    if (!offboardUser || !offboardMode) return
    setIsProcessingOffboard(true)

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    }

    try {
      if (offboardMode === "deactivate") {
        const res = await fetch(`/api/users/${offboardUser.id}/status`, {
          method: "PATCH",
          headers,
          body: JSON.stringify({ status: "Inactive" }),
        })
        if (res.ok) {
          const updated = await res.json()
          setUsers(users.map((u) => (u.id === updated.id ? updated : u)))
          setOffboardUser(null)
          setOffboardMode(null)
        } else {
          const err = await res.json().catch(() => ({}))
          alert(err.error || "Failed to deactivate user.")
        }
      } else {
        const res = await fetch(`/api/users/${offboardUser.id}`, {
          method: "DELETE",
          headers,
        })
        if (res.ok) {
          setUsers(users.filter((u) => u.id !== offboardUser.id))
          setOffboardUser(null)
          setOffboardMode(null)
        } else {
          const err = await res.json().catch(() => ({}))
          alert(err.error || "Failed to remove user.")
        }
      }
    } catch {
      alert("Network Error")
    } finally {
      setIsProcessingOffboard(false)
    }
  }

  const handleReactivate = async (userId: number) => {
    try {
      const res = await fetch(`/api/users/${userId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ status: "Active" }),
      })
      if (res.ok) {
        const updated = await res.json()
        setUsers(users.map((u) => (u.id === updated.id ? updated : u)))
      } else {
        alert("Failed to reactivate user.")
      }
    } catch {
      alert("Network Error")
    }
  }

  // --- Password Reset Actions ---
  const openResetModal = (user: any) => {
    setResetUserId(user.id)
    setResetUserLabel(getDisplayName(user))
    setNewPassword("")
    setIsResetOpen(true)
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPassword || !resetUserId) return

    try {
      const response = await fetch(`/api/users/${resetUserId}/reset-password`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ password: newPassword }),
      })

      if (response.ok) {
        alert("Password updated successfully.")
        setIsResetOpen(false)
        setNewPassword("")
        setResetUserId(null)
        setResetUserLabel("")
      } else {
        const err = await response.json().catch(() => ({}))
        alert(err.message || err.error || "Failed to reset password.")
      }
    } catch {
      alert("Network Error")
    }
  }

  const openEditModal = (user: any) => {
    setEditId(user.id)
    setUsername(user.username || "")
    setFirstName(user.firstName || "")
    setLastName(user.lastName || "")
    setEmail(user.email || "")
    setPhone(user.phone || "")
    setRole(user.role || "User")
    setPropertyId(user.propertyId ? user.propertyId.toString() : "Global")
    setIsModalOpen(true)
  }

  const resetForm = () => {
    setEditId(null)
    setUsername("")
    setFirstName("")
    setLastName("")
    setEmail("")
    setPhone("")
    setRole("User")

    if (userRole === "Super_Admin" && activeProperty === "All") {
      setPropertyId("Global")
    } else if (activeProperty && activeProperty !== "All") {
      setPropertyId(activeProperty)
    } else {
      setPropertyId(
        selectableProperties.length > 0 ? selectableProperties[0].id.toString() : "Global"
      )
    }

    setPassword("")
  }

  // --- Helpers ---
  const getDisplayName = (u: any) => {
    if (!u) return "—"
    if (u.firstName || u.lastName) return `${u.firstName || ""} ${u.lastName || ""}`.trim()
    return u.email?.split("@")[0] || "—"
  }

  const getInitials = (u: any) => {
    const name = getDisplayName(u)
    if (name === "—") return "?"
    const parts = name.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    return name.slice(0, 2).toUpperCase()
  }

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return users.filter((u) => {
      const isInactive = u.status === "Inactive"
      const isUserAdmin = u.role === "Admin" || u.role === "Super_Admin"

      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Active" && !isInactive) ||
        (statusFilter === "Inactive" && isInactive)

      const matchesRole =
        roleFilter === "All" ||
        (roleFilter === "Admins" && isUserAdmin) ||
        (roleFilter === "Users" && !isUserAdmin)

      const searchString = `${u.firstName || ""} ${u.lastName || ""} ${u.username || ""} ${
        u.email || ""
      } ${u.phone || ""} ${u.property?.name || "Global"}`.toLowerCase()

      return matchesStatus && matchesRole && searchString.includes(q)
    })
  }, [users, searchQuery, statusFilter, roleFilter])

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
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
              User Management
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Create staff accounts, manage roles, assign properties, and handle offboarding.
            </p>
          </div>

          <Button
            onClick={() => {
              resetForm()
              setIsModalOpen(true)
            }}
            className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-4 rounded-xl shadow-md shadow-indigo-600/20 font-semibold w-full sm:w-auto"
          >
            <Plus className="w-4 h-4 mr-2" /> Add User
          </Button>
        </header>

        {/* MODERN DATA TABLE CARD */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
          {/* Toolbar */}
          <div className="p-4 bg-white border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative w-full lg:max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search name, @username, email, or hotel..."
                className="pl-10 h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 w-full"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                {(["All", "Active", "Inactive"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      statusFilter === tab
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <Select value={roleFilter} onValueChange={(v: any) => setRoleFilter(v)}>
                <SelectTrigger className="w-[140px] h-9 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold text-slate-700 focus:ring-indigo-500">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                  <SelectItem value="All">All Roles</SelectItem>
                  <SelectItem value="Admins">Admins Only</SelectItem>
                  <SelectItem value="Users">Standard Users</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="overflow-x-auto w-full">
            <Table className="min-w-[900px] w-full">
              <TableHeader>
                <TableRow className="border-b border-slate-100 bg-slate-50/50 hover:bg-slate-50/50">
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Staff Member
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Contact
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Status
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    System Role
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Property Assignment
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider text-right">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {loading ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="text-center py-12 text-slate-400 text-sm">
                      Loading user accounts...
                    </TableCell>
                  </TableRow>
                ) : filteredUsers.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="text-center py-12 text-slate-400 text-sm">
                      No users found matching your criteria in this context.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((user) => {
                    const isInactive = user.status === "Inactive"
                    return (
                      <TableRow
                        key={user.id}
                        className={`border-b border-slate-50 transition-colors ${
                          isInactive
                            ? "bg-slate-50/70 opacity-80 hover:bg-slate-100/60"
                            : "hover:bg-slate-50/80"
                        }`}
                      >
                        <TableCell className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                                isInactive
                                  ? "bg-slate-200 text-slate-500"
                                  : user.role === "Super_Admin"
                                  ? "bg-amber-100 text-amber-800"
                                  : user.role === "Admin"
                                  ? "bg-indigo-100 text-indigo-700"
                                  : "bg-blue-50 text-blue-700"
                              }`}
                            >
                              {getInitials(user)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 text-sm truncate">
                                {getDisplayName(user)}
                              </div>
                              {user.username && (
                                <div className="text-[11px] font-medium text-slate-400">
                                  @{user.username}
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="px-5 py-3.5 text-slate-600 text-xs space-y-1">
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[200px]">{user.email}</span>
                          </div>
                          {user.phone && (
                            <div className="flex items-center gap-1.5 text-slate-400">
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{user.phone}</span>
                            </div>
                          )}
                        </TableCell>

                        <TableCell className="px-5 py-3.5 whitespace-nowrap">
                          {isInactive ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200/80">
                              Inactive / Resigned
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Active
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="px-5 py-3.5 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 border ${
                              user.role === "Super_Admin"
                                ? "bg-amber-50 text-amber-700 border-amber-200/80"
                                : user.role === "Admin"
                                ? "bg-indigo-50 text-indigo-700 border-indigo-100"
                                : "bg-slate-100 text-slate-700 border-slate-200/80"
                            }`}
                          >
                            {(user.role === "Super_Admin" || user.role === "Admin") && (
                              <Shield className="w-3 h-3" />
                            )}
                            {(user.role || "User").replace(/_/g, " ")}
                          </span>
                        </TableCell>

                        <TableCell className="px-5 py-3.5 text-xs md:text-sm whitespace-nowrap font-medium text-slate-700">
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              {user.property ? user.property.name : "Global / Corporate"}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openResetModal(user)}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg"
                              title="Reset Password"
                            >
                              <Key className="w-4 h-4" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditModal(user)}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                              title="Edit User"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>

                            {isInactive ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleReactivate(user.id)}
                                className="h-8 w-8 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                                title="Reactivate User"
                              >
                                <UserCheck className="w-4 h-4" />
                              </Button>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openOffboardModal(user, "deactivate")}
                                className="h-8 w-8 p-0 text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg"
                                title="Make Inactive (Resigned)"
                              >
                                <UserX className="w-4 h-4" />
                              </Button>
                            )}

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openOffboardModal(user, "delete")}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                              title="Remove User"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* CREATE / EDIT USER MODAL */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          setIsModalOpen(open)
          if (!open) resetForm()
        }}
      >
        <DialogContent className="w-[90vw] max-w-[460px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-1">
            <DialogTitle className="text-xl font-bold text-slate-900">
              {editId ? "Update Staff Member" : "Create Staff Account"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Define their profile, login handle, system role, and property assignment.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSaveUser}
            className="space-y-4 mt-2 max-h-[75vh] overflow-y-auto pr-1"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  First Name
                </Label>
                <Input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Last Name
                </Label>
                <Input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Username *
              </Label>
              <Input
                required
                placeholder="e.g. jdoe"
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ""))}
                className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Email Address *
                </Label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Phone Number
                </Label>
                <Input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            {!editId && (
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Temporary Password *
                </Label>
                <Input
                  type="text"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Must be at least 6 characters"
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  System Role *
                </Label>
                <Select required value={role} onValueChange={setRole}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="User">Standard User</SelectItem>
                    <SelectItem value="Admin">IT Admin</SelectItem>
                    {userRole === "Super_Admin" && (
                      <SelectItem value="Super_Admin">Super Admin</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Property Assignment *
                </Label>
                <Select required value={propertyId} onValueChange={setPropertyId}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue placeholder="Select property..." />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    {userRole === "Super_Admin" && (
                      <SelectItem value="Global">Global / Corporate</SelectItem>
                    )}
                    {selectableProperties.map((p) => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSavingUser}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white mt-2 h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              {isSavingUser
                ? "Saving..."
                : editId
                ? "Save Changes"
                : "Create Account"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* RESET PASSWORD MODAL */}
      <Dialog open={isResetOpen} onOpenChange={setIsResetOpen}>
        <DialogContent className="w-[90vw] max-w-[400px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-1">
            <DialogTitle className="text-xl font-bold text-slate-900">Reset Password</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Assign a new temporary password for{" "}
              <strong className="text-slate-700">{resetUserLabel || "this user"}</strong>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleResetPassword} className="space-y-4 mt-3">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                New Password *
              </Label>
              <Input
                type="text"
                required
                placeholder="Enter new password..."
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-amber-600 hover:bg-amber-700 text-white h-11 rounded-xl shadow-sm font-bold tracking-wide"
            >
              Update Password
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* OFFBOARDING SUMMARY MODAL (MAKE INACTIVE OR REMOVE USER) */}
      <Dialog
        open={!!offboardUser}
        onOpenChange={(open) => {
          if (!open) {
            setOffboardUser(null)
            setOffboardMode(null)
          }
        }}
      >
        <DialogContent className="w-[95vw] max-w-[640px] max-h-[88vh] overflow-y-auto bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <AlertTriangle
                className={`w-5 h-5 ${
                  offboardMode === "delete" ? "text-red-600" : "text-amber-600"
                }`}
              />
              {offboardMode === "delete"
                ? "Remove User Account"
                : "Make User Inactive (Resigned)"}
            </DialogTitle>
            <DialogDescription className="text-xs md:text-sm text-slate-500">
              Review all tickets, projects, and activity linked to{" "}
              <strong className="text-slate-800">{getDisplayName(offboardUser)}</strong>
              {offboardUser?.username ? ` (@${offboardUser.username})` : ""}. Past history will
              remain visible and labeled as{" "}
              <strong className="text-slate-800">
                {offboardMode === "delete" ? "User Removed" : "Resigned"}
              </strong>
              .
            </DialogDescription>
          </DialogHeader>

          {loadingLinks ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Scanning linked tickets, projects, and activity...
            </div>
          ) : (
            linkedItems && (
              <div className="space-y-4 mt-2">
                {/* ASSIGNED / TAGGED TASKS WITH INLINE UNLINK */}
                <div className="border border-slate-200/80 rounded-2xl p-4 bg-slate-50/70">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      Assigned / Tagged Tasks (
                      {linkedItems.taggedTickets.length + linkedItems.taggedProjects.length})
                    </h4>
                    {(linkedItems.taggedTickets.length > 0 ||
                      linkedItems.taggedProjects.length > 0) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleUnlinkTask("all")}
                        className="h-7 rounded-lg text-xs text-indigo-700 border-indigo-200 hover:bg-indigo-50 font-semibold"
                      >
                        <Unlink className="w-3 h-3 mr-1" /> Unlink All
                      </Button>
                    )}
                  </div>

                  {linkedItems.taggedTickets.length === 0 &&
                  linkedItems.taggedProjects.length === 0 ? (
                    <p className="text-xs text-slate-400">No active tagged tickets or projects.</p>
                  ) : (
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                      {linkedItems.taggedTickets.map((t: any) => (
                        <div
                          key={`tt-${t.id}`}
                          className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-slate-100 text-xs"
                        >
                          <div className="truncate pr-2">
                            <Link
                              to={`/tickets/${t.id}`}
                              className="font-bold text-indigo-600 hover:underline mr-2"
                            >
                              {t.ticketNum}
                            </Link>
                            <span className="text-slate-700 font-medium">{t.title}</span>
                            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold">
                              {t.status}
                            </span>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleUnlinkTask("ticket", t.id)}
                            className="h-7 px-2 text-red-600 hover:bg-red-50 rounded-lg shrink-0"
                          >
                            <Unlink className="w-3 h-3 mr-1" /> Unlink
                          </Button>
                        </div>
                      ))}

                      {linkedItems.taggedProjects.map((p: any) => (
                        <div
                          key={`tp-${p.id}`}
                          className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-slate-100 text-xs"
                        >
                          <div className="truncate pr-2">
                            <Link
                              to={`/projects/${p.id}`}
                              className="font-bold text-emerald-600 hover:underline mr-2"
                            >
                              {p.projectNum}
                            </Link>
                            <span className="text-slate-700 font-medium">{p.title}</span>
                            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold">
                              {p.status}
                            </span>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleUnlinkTask("project", p.id)}
                            className="h-7 px-2 text-red-600 hover:bg-red-50 rounded-lg shrink-0"
                          >
                            <Unlink className="w-3 h-3 mr-1" /> Unlink
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* CREATED TICKETS & PROJECTS (PRESERVED FOR HISTORY) */}
                <div className="border border-slate-200/80 rounded-2xl p-4 bg-white">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-2.5">
                    Created Records — Preserved in History ({linkedItems.createdTickets.length}{" "}
                    Tickets, {linkedItems.createdProjects.length} Projects)
                  </h4>
                  {linkedItems.createdTickets.length === 0 &&
                  linkedItems.createdProjects.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No tickets or projects created by this user.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs pr-1">
                      {linkedItems.createdTickets.map((t: any) => (
                        <div
                          key={`ct-${t.id}`}
                          className="flex justify-between items-center py-1.5 border-b border-slate-50 last:border-b-0"
                        >
                          <span className="truncate pr-2">
                            <Link
                              to={`/tickets/${t.id}`}
                              className="font-semibold text-indigo-600 hover:underline mr-2"
                            >
                              {t.ticketNum}
                            </Link>
                            {t.title}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold shrink-0">
                            {t.status}
                          </span>
                        </div>
                      ))}
                      {linkedItems.createdProjects.map((p: any) => (
                        <div
                          key={`cp-${p.id}`}
                          className="flex justify-between items-center py-1.5 border-b border-slate-50 last:border-b-0"
                        >
                          <span className="truncate pr-2">
                            <Link
                              to={`/projects/${p.id}`}
                              className="font-semibold text-emerald-600 hover:underline mr-2"
                            >
                              {p.projectNum}
                            </Link>
                            {p.title}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold shrink-0">
                            {p.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* HISTORICAL ACTIVITY COUNTS */}
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-center">
                  {[
                    { label: "Ticket Replies", val: linkedItems.activityCounts.ticketComments },
                    { label: "Project Notes", val: linkedItems.activityCounts.projectComments },
                    { label: "Quotes", val: linkedItems.activityCounts.quotes },
                    { label: "Checklists", val: linkedItems.activityCounts.checklists },
                    { label: "Resources", val: linkedItems.activityCounts.resources },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="bg-slate-50 rounded-xl p-2.5 border border-slate-100"
                    >
                      <div className="text-base font-bold text-slate-900">{item.val}</div>
                      <div className="text-[10px] font-medium text-slate-500">{item.label}</div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setOffboardUser(null)
                      setOffboardMode(null)
                    }}
                    className="rounded-xl border-slate-200"
                  >
                    Cancel
                  </Button>
                  <Button
                    disabled={isProcessingOffboard}
                    onClick={handleConfirmOffboard}
                    className={`rounded-xl font-semibold ${
                      offboardMode === "delete"
                        ? "bg-red-600 hover:bg-red-700 text-white"
                        : "bg-amber-600 hover:bg-amber-700 text-white"
                    }`}
                  >
                    {isProcessingOffboard
                      ? "Processing..."
                      : offboardMode === "delete"
                      ? "Confirm Remove User"
                      : "Confirm Make Inactive"}
                  </Button>
                </div>
              </div>
            )
          )}
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}