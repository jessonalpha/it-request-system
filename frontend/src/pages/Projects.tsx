import { useState, useEffect } from "react"
import { useNavigate, useLocation, Link } from "react-router-dom"
import { Search, X, ChevronRight, Plus } from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export default function Projects() {
  const navigate = useNavigate()
  const location = useLocation()

  const [projects, setProjects] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [properties, setProperties] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<string>((location.state as any)?.filter || "All")
  const [searchQuery, setSearchQuery] = useState("")

  const userRole = localStorage.getItem('role') || 'User'
  const isAdmin = userRole === 'Admin' || userRole === 'Super_Admin'

  // --- Property Filter State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(localStorage.getItem('activeProperty') || 'All')

  // --- New Project State ---
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState("")
  const [budget, setBudget] = useState("")
  const [targetDate, setTargetDate] = useState("")
  const [propertyId, setPropertyId] = useState("Global")
  const [taggedUserIds, setTaggedUserIds] = useState<string[]>([])
  const [isTagMenuOpen, setIsTagMenuOpen] = useState(false)

  const handleLogout = () => {
    localStorage.clear()
    window.location.href = '/login'
  }

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token || token === "undefined") {
      navigate('/login')
      return
    }

    const headers = { 'Authorization': `Bearer ${token}` }

    fetch('/api/properties', { headers })
      .then(res => (res.ok ? res.json() : []))
      .then((data: any) => setProperties(Array.isArray(data) ? data : []))
      .catch(() => setProperties([]))

    fetch(`/api/users?propertyFilter=${activeProperty}`, { headers })
      .then(res => (res.ok ? res.json() : []))
      .then((data: any) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]))

    fetch('/api/my-properties', { headers })
      .then(res => (res.ok ? res.json() : { properties: [], role: 'User' }))
      .then((data: any) => {
        setAllowedProperties(data.properties || [])
        if (data.role !== 'Super_Admin' && activeProperty === 'All') {
          const defaultProp =
            data.properties && data.properties.length > 0
              ? data.properties[0].id.toString()
              : ""
          setActiveProperty(defaultProp)
          localStorage.setItem('activeProperty', defaultProp)
        }
      })
      .catch(() => {})

    const fetchProjects = async () => {
      try {
        const response = await fetch(`/api/projects?propertyFilter=${activeProperty}`, { headers })
        if (response.status === 401 || response.status === 403) return handleLogout()
        if (response.ok) setProjects(await response.json())
      } catch (error) {
        console.error("Failed to fetch projects", error)
      } finally {
        setLoading(false)
      }
    }

    fetchProjects()
  }, [navigate, activeProperty])

  const handleContextSwitch = (val: string) => {
    setActiveProperty(val)
    localStorage.setItem('activeProperty', val)
    window.location.reload()
  }

  const selectableProperties =
    userRole === 'Super_Admin' && properties.length > 0
      ? properties
      : allowedProperties.length > 0
      ? allowedProperties
      : properties

  const openNewProjectModal = () => {
    setTitle("")
    setDescription("")
    setPriority("")
    setBudget("")
    setTargetDate("")
    setTaggedUserIds([])
    setIsTagMenuOpen(false)

    if (userRole === 'Super_Admin') {
      setPropertyId(activeProperty === 'All' ? 'Global' : activeProperty)
    } else if (activeProperty && activeProperty !== 'All') {
      setPropertyId(activeProperty)
    } else if (allowedProperties.length > 0) {
      setPropertyId(allowedProperties[0].id.toString())
    } else {
      setPropertyId('Global')
    }

    setIsDialogOpen(true)
  }

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title || !description || !priority) {
      return alert("Please fill out all required fields!")
    }

    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          title,
          description,
          priority,
          budget: budget || null,
          targetDate: targetDate || null,
          propertyId: propertyId === "Global" ? null : propertyId,
          taggedUserIds
        }),
      })

      if (response.ok) {
        const newProject = await response.json()
        setProjects([newProject, ...projects])
        setIsDialogOpen(false)
        setIsTagMenuOpen(false)
        setActiveTab("All")
      } else {
        const errorData = await response.json().catch(() => ({}))
        alert(`Failed to create project: ${errorData.message || errorData.error || response.statusText}`)
      }
    } catch {
      alert("Network Error: Could not connect to the server.")
    }
  }

  const displayedProjects = projects.filter((p: any) => {
    const matchesTab = activeTab === "All" || p.status === activeTab
    const matchesSearch =
      (p.title && p.title.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.projectNum && p.projectNum.toLowerCase().includes(searchQuery.toLowerCase()))
    return matchesTab && matchesSearch
  })

  const assignedPropertyName =
    allowedProperties.find((p: any) => p.id.toString() === propertyId)?.name ||
    allowedProperties[0]?.name ||
    "Assigned Property"

  return (
    <AppLayout
      activeProperty={activeProperty}
      allowedProperties={allowedProperties}
      onPropertyChange={handleContextSwitch}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Project Portfolio</h1>
            <p className="text-sm text-slate-500 mt-1">
              Track capex requests, vendor quotes, and execution timelines.
            </p>
          </div>

          {/* Visible for all user levels (User, Admin, Super_Admin) */}
          <Button
            onClick={openNewProjectModal}
            className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-4 rounded-xl shadow-md shadow-indigo-600/20 font-semibold w-full sm:w-auto"
          >
            <Plus className="w-4 h-4 mr-2" /> New Project
          </Button>
        </header>

        {/* DATA TABLE */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/60 overflow-hidden mb-8">
          <div className="p-4 bg-white border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search projects by ID or title..."
                className="pl-10 h-10 w-full max-w-none rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <Select value={activeTab} onValueChange={setActiveTab}>
              <SelectTrigger className="w-full sm:w-[170px] h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold text-slate-700 focus:ring-indigo-500">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                <SelectItem value="All">All Statuses</SelectItem>
                <SelectItem value="Scoping">Scoping</SelectItem>
                <SelectItem value="Quoting">Quoting</SelectItem>
                <SelectItem value="Approved">Approved</SelectItem>
                <SelectItem value="Execution">Execution</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto w-full">
            <Table className="min-w-[800px] w-full">
              <TableHeader>
                <TableRow className="border-b border-slate-100 bg-slate-50/50 hover:bg-slate-50/50">
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider w-[120px]">Project ID</TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">Details</TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">Location</TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider text-right">Budget</TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="text-center py-12 text-slate-400 text-sm border-none">
                      Loading projects...
                    </TableCell>
                  </TableRow>
                ) : displayedProjects.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="text-center py-12 text-slate-400 text-sm border-none">
                      No projects found matching your criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  displayedProjects.map((proj: any) => (
                    <TableRow key={proj.id} className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors group">
                      <TableCell className="px-5 py-3 font-semibold text-slate-700 text-xs">
                        <Link to={`/projects/${proj.id}`} className="group-hover:text-indigo-600 transition-colors flex items-center">
                          {proj.projectNum}
                          <ChevronRight className="w-3.5 h-3.5 ml-1 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </Link>
                      </TableCell>
                      <TableCell className="px-5 py-3">
                        <div className="font-medium text-slate-900 text-sm mb-0.5 truncate max-w-[250px] md:max-w-md">
                          {proj.title}
                        </div>
                        <div className="text-xs text-slate-500 truncate max-w-[250px] md:max-w-md mb-2">
                          {proj.description}
                        </div>

                        {proj.taggedUsers && proj.taggedUsers.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {proj.taggedUsers.map((tu: any) => (
                              <span
                                key={tu.id}
                                className="text-[9px] font-bold tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded uppercase"
                              >
                                @{tu.firstName || tu.email.split('@')[0]}
                              </span>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="px-5 py-3 text-slate-600 text-sm font-medium">
                        {proj.property ? proj.property.name : "Global / Corp"}
                      </TableCell>
                      <TableCell className="px-5 py-3 text-right font-semibold text-slate-700 text-sm">
                        {proj.budget
                          ? proj.budget.toLocaleString('en-IN', {
                              style: 'currency',
                              currency: 'INR',
                              maximumFractionDigits: 0,
                            })
                          : "TBD"}
                      </TableCell>
                      <TableCell className="px-5 py-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide border ${
                            proj.status === 'Completed'
                              ? 'bg-slate-100 text-slate-600 border-slate-200'
                              : proj.status === 'Execution'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                              : proj.status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                              : 'bg-white text-slate-700 border-slate-200 shadow-sm'
                          }`}
                        >
                          {proj.status}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* CREATE PROJECT MODAL */}
      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) setIsTagMenuOpen(false)
        }}
      >
        <DialogContent className="w-[90vw] max-w-[450px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-2">
            <DialogTitle className="text-xl font-bold text-slate-900">Draft New Project</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateProject} className="space-y-4 max-h-[75vh] overflow-y-auto pr-2">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Title *</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full max-w-none h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                placeholder="e.g. WiFi Upgrade"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Scope / Details *</Label>
              <Textarea
                required
                placeholder="Provide the initial project scope..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full max-w-none h-24 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Property</Label>
                {isAdmin ? (
                  <Select value={propertyId} onValueChange={setPropertyId}>
                    <SelectTrigger className="w-full max-w-none h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500">
                      <SelectValue placeholder="Select property..." />
                    </SelectTrigger>
                    <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                      {userRole === 'Super_Admin' && (
                        <SelectItem value="Global">Global / Corporate</SelectItem>
                      )}
                      {selectableProperties.map((p: any) => (
                        <SelectItem key={p.id} value={p.id.toString()}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    readOnly
                    value={assignedPropertyName}
                    className="w-full max-w-none h-10 rounded-xl bg-slate-100 border-slate-200 text-slate-600 cursor-not-allowed"
                  />
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Priority *</Label>
                <Select required value={priority} onValueChange={setPriority}>
                  <SelectTrigger className="w-full max-w-none h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="Low">Low</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Est. Budget (₹)</Label>
                <Input
                  type="number"
                  placeholder="Optional"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="w-full max-w-none h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Target Date</Label>
                <Input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full max-w-none h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Tag Stakeholders (Optional)</Label>
              <button
                type="button"
                onClick={() => setIsTagMenuOpen((prev) => !prev)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-left flex items-center justify-between text-slate-600 hover:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <span>
                  {taggedUserIds.length > 0
                    ? `${taggedUserIds.length} staff selected`
                    : "Select staff to tag..."}
                </span>
                <span className="text-slate-400 text-xs">{isTagMenuOpen ? "▲" : "▼"}</span>
              </button>

              {isTagMenuOpen && (
                <div className="w-full max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 space-y-1">
                  {users.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-slate-400">
                      No staff loaded — check /api/users in DevTools Network tab.
                    </div>
                  ) : (
                    users.map((u: any) => {
                      const idStr = u.id.toString()
                      const isSelected = taggedUserIds.includes(idStr)
                      const label =
                        u.firstName || u.lastName
                          ? `${u.firstName || ""} ${u.lastName || ""}`.trim()
                          : u.email
                      const propTag = u.property ? `(${u.property.code})` : "(Global)"

                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setTaggedUserIds((prev) =>
                              prev.includes(idStr)
                                ? prev.filter((x) => x !== idStr)
                                : [...prev, idStr]
                            )
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between transition-colors ${
                            isSelected
                              ? "bg-indigo-50 text-indigo-700 font-semibold"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span>
                            {label} <span className="text-xs text-slate-400">{propTag}</span>
                          </span>
                          {isSelected && <span className="text-xs font-bold">✓</span>}
                        </button>
                      )
                    })
                  )}
                </div>
              )}

              {taggedUserIds.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {taggedUserIds.map((id: string) => {
                    const u = users.find((x: any) => x.id.toString() === id)
                    return (
                      <span
                        key={id}
                        className="bg-indigo-50 text-indigo-700 text-[10px] md:text-xs px-2.5 py-1 rounded-md flex items-center border border-indigo-100 font-semibold"
                      >
                        @{u?.firstName || u?.email?.split('@')[0]}
                        <X
                          className="w-3 h-3 ml-1.5 cursor-pointer hover:text-red-500"
                          onClick={() => setTaggedUserIds(taggedUserIds.filter((x: string) => x !== id))}
                        />
                      </span>
                    )
                  })}
                </div>
              )}
            </div>

            <Button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white mt-4 h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              Initialize Project
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}