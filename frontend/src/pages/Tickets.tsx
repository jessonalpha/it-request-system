import { useState, useEffect, useCallback } from "react"
import { useNavigate, useLocation, Link } from "react-router-dom"
import {
  Search,
  CheckCircle2,
  X,
  Plus,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export default function Tickets() {
  const navigate = useNavigate()
  const location = useLocation()

  const [requests, setRequests] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [activeTab, setActiveTab] = useState<string>((location.state as any)?.filter || "All")
  const [searchQuery, setSearchQuery] = useState("")

  // --- Pagination State ---
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // --- Property Filter State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(localStorage.getItem("activeProperty") || "All")

  // --- New Ticket State ---
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [category, setCategory] = useState("")
  const [priority, setPriority] = useState("")
  const [taggedUserIds, setTaggedUserIds] = useState<string[]>([])
  const [isTagMenuOpen, setIsTagMenuOpen] = useState(false)

  // --- Success Popup State ---
  const [createdTicket, setCreatedTicket] = useState<{ id: number; ticketNum: string } | null>(null)

  const handleLogout = () => {
    localStorage.clear()
    window.location.href = "/login"
  }

  const fetchRequests = useCallback(
    async (isManualRefresh = false) => {
      const token = localStorage.getItem("token")
      if (!token || token === "undefined") {
        navigate("/login")
        return
      }

      if (isManualRefresh) setRefreshing(true)
      else setLoading(true)

      try {
        const response = await fetch(`/api/requests?propertyFilter=${activeProperty}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Cache-Control": "no-cache",
          },
          cache: "no-store",
        })
        if (response.status === 401 || response.status === 403) return handleLogout()
        if (response.ok) {
          const data = await response.json()
          setRequests(Array.isArray(data) ? data : [])
        }
      } catch (error) {
        console.error("Failed to fetch requests", error)
      } finally {
        if (isManualRefresh) setRefreshing(false)
        else setLoading(false)
      }
    },
    [activeProperty, navigate]
  )

  useEffect(() => {
    const token = localStorage.getItem("token")
    if (!token || token === "undefined") {
      navigate("/login")
      return
    }

    const headers = { Authorization: `Bearer ${token}` }

    fetch(`/api/users?propertyFilter=${activeProperty}`, { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]))

    fetch("/api/my-properties", { headers })
      .then((res) => (res.ok ? res.json() : { properties: [], role: "User" }))
      .then((data) => {
        setAllowedProperties(data.properties || [])
        if (data.role !== "Super_Admin" && activeProperty === "All") {
          const defaultProp =
            data.properties && data.properties.length > 0 ? data.properties[0].id.toString() : ""
          setActiveProperty(defaultProp)
          localStorage.setItem("activeProperty", defaultProp)
        }
      })
      .catch(() => {})

    fetchRequests(false)
  }, [navigate, activeProperty, fetchRequests])

  // Reset to page 1 whenever filters, search, or page size change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, activeTab, pageSize, activeProperty])

  const handleContextSwitch = (val: string) => {
    setActiveProperty(val)
    localStorage.setItem("activeProperty", val)
    window.location.reload()
  }

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title || !description || !category || !priority) {
      return alert("Please fill out all required fields!")
    }

    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ title, description, category, priority, taggedUserIds }),
      })

      if (response.ok) {
        const newTicket = await response.json()
        setRequests((prev) => [newTicket, ...prev])
        setIsDialogOpen(false)
        setIsTagMenuOpen(false)
        setTitle("")
        setDescription("")
        setCategory("")
        setPriority("")
        setTaggedUserIds([])
        setActiveTab("All")
        setCurrentPage(1)

        setCreatedTicket({ id: newTicket.id, ticketNum: newTicket.ticketNum })
      } else {
        const errorData = await response.json().catch(() => ({}))
        alert(`Failed to create ticket: ${errorData.message || errorData.error || response.statusText}`)
      }
    } catch {
      alert("Network Error: Could not connect to the server.")
    }
  }

  const displayedRequests = requests.filter((r) => {
    const status = r.status || "Open"
    const matchesTab = activeTab === "All" || status === activeTab
    const q = searchQuery.toLowerCase()
    const matchesSearch =
      (r.title && r.title.toLowerCase().includes(q)) ||
      (r.ticketNum && r.ticketNum.toLowerCase().includes(q))
    return matchesTab && matchesSearch
  })

  // --- Pagination Calculations ---
  const totalItems = displayedRequests.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * pageSize
  const endIndex = Math.min(startIndex + pageSize, totalItems)
  const paginatedRequests = displayedRequests.slice(startIndex, endIndex)

  const renderStatusBadge = (statusValue?: string) => {
    const status = statusValue || "Open"
    const styles =
      status === "Resolved"
        ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
        : status === "In Progress"
        ? "bg-indigo-50 text-indigo-700 border-indigo-200/80"
        : status === "Closed"
        ? "bg-slate-100 text-slate-600 border-slate-200/80"
        : "bg-amber-50 text-amber-700 border-amber-200/80"

    const dotColor =
      status === "Resolved"
        ? "bg-emerald-500"
        : status === "In Progress"
        ? "bg-indigo-500"
        : status === "Closed"
        ? "bg-slate-400"
        : "bg-amber-500"

    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${styles}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
        {status}
      </span>
    )
  }

  return (
    <AppLayout
      activeProperty={activeProperty}
      allowedProperties={allowedProperties}
      onPropertyChange={handleContextSwitch}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
              Support Tickets
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Search, organize, and manage active IT requests.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => fetchRequests(true)}
              disabled={refreshing || loading}
              className="h-10 px-3.5 rounded-xl bg-white border-slate-200 text-slate-700 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50/50 font-semibold shrink-0"
              title="Refresh tickets"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>

            <Button
              onClick={() => setIsDialogOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-4 rounded-xl shadow-md shadow-indigo-600/20 font-semibold flex-1 sm:flex-none"
            >
              <Plus className="w-4 h-4 mr-2" /> New Ticket
            </Button>
          </div>
        </header>

        {/* DATA TABLE */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/60 overflow-hidden mb-8">
          <div className="p-4 bg-white border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative w-full md:max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search tickets by ID or title..."
                className="pl-10 h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 w-full"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                  Show:
                </span>
                <Select
                  value={String(pageSize)}
                  onValueChange={(val) => setPageSize(Number(val))}
                >
                  <SelectTrigger className="w-[110px] h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold text-slate-700 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="10">10 / page</SelectItem>
                    <SelectItem value="25">25 / page</SelectItem>
                    <SelectItem value="50">50 / page</SelectItem>
                    <SelectItem value="100">100 / page</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Select value={activeTab} onValueChange={setActiveTab}>
                <SelectTrigger className="w-full sm:w-[160px] h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold text-slate-700 focus:ring-indigo-500">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                  <SelectItem value="All">All Statuses</SelectItem>
                  <SelectItem value="Open">Open</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Resolved">Resolved</SelectItem>
                  <SelectItem value="Closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="overflow-x-auto w-full">
            <Table className="min-w-[700px] w-full">
              <TableHeader>
                <TableRow className="border-b border-slate-100 bg-slate-50/50 hover:bg-slate-50/50">
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider w-[130px]">
                    Ticket ID
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Details
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Category
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Priority
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Status
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="text-center py-12 text-slate-400 text-sm border-none">
                      Loading tickets...
                    </TableCell>
                  </TableRow>
                ) : paginatedRequests.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="text-center py-12 text-slate-400 text-sm border-none">
                      No tickets found matching your criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRequests.map((req) => (
                    <TableRow
                      key={req.id}
                      className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors group"
                    >
                      <TableCell className="px-5 py-3 font-semibold text-slate-700 text-xs whitespace-nowrap">
                        <Link
                          to={`/tickets/${req.id}`}
                          className="group-hover:text-indigo-600 transition-colors"
                        >
                          {req.ticketNum}
                        </Link>
                      </TableCell>
                      <TableCell className="px-5 py-3">
                        <Link
                          to={`/tickets/${req.id}`}
                          className="block font-medium text-slate-900 text-sm mb-0.5 truncate max-w-[280px] hover:text-indigo-600 transition-colors"
                        >
                          {req.title}
                        </Link>
                        <div className="text-xs text-slate-500 truncate max-w-[280px]">
                          {req.description}
                        </div>

                        {req.taggedUsers && req.taggedUsers.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {req.taggedUsers.map((tu: any) => (
                              <span
                                key={tu.id}
                                className="bg-indigo-50 text-indigo-600 border border-indigo-100 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider"
                              >
                                @{tu.firstName || tu.email.split("@")[0]}
                              </span>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="px-5 py-3 text-slate-600 text-sm font-medium">
                        {req.category}
                      </TableCell>
                      <TableCell className="px-5 py-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide ${
                            req.priority === "High"
                              ? "bg-red-50 text-red-700 border border-red-100"
                              : req.priority === "Medium"
                              ? "bg-amber-50 text-amber-700 border border-amber-100"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                          }`}
                        >
                          {req.priority}
                        </span>
                      </TableCell>
                      <TableCell className="px-5 py-3">
                        {renderStatusBadge(req.status)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* PAGINATION FOOTER */}
          {!loading && totalItems > 0 && (
            <div className="px-5 py-3.5 bg-slate-50/50 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-700">
                  {startIndex + 1}–{endIndex}
                </span>{" "}
                of <span className="font-semibold text-slate-700">{totalItems}</span>{" "}
                {totalItems === 1 ? "ticket" : "tickets"}
              </p>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="h-8 px-2.5 rounded-lg bg-white border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Prev
                </Button>

                <span className="text-xs font-semibold text-slate-600 px-2">
                  Page {safePage} of {totalPages}
                </span>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="h-8 px-2.5 rounded-lg bg-white border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CREATE TICKET MODAL */}
      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) setIsTagMenuOpen(false)
        }}
      >
        <DialogContent className="w-[90vw] max-w-[450px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-2">
            <DialogTitle className="text-xl font-bold text-slate-900">Create Request</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTicket} className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Title *
              </Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full max-w-none h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                placeholder="Brief summary..."
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Description *
              </Label>
              <Textarea
                required
                placeholder="Please provide details about the issue..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full max-w-none h-24 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Category *
                </Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="w-full max-w-none h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500">
                    <SelectValue placeholder="Select..." />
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
                <Select value={priority} onValueChange={setPriority}>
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

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Tag Users (Optional)
              </Label>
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
                    users.map((u) => {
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
                  {taggedUserIds.map((id) => {
                    const u = users.find((x) => x.id.toString() === id)
                    return (
                      <span
                        key={id}
                        className="bg-indigo-50 text-indigo-700 text-[10px] md:text-xs px-2.5 py-1 rounded-md flex items-center border border-indigo-100 font-semibold"
                      >
                        @{u?.firstName || u?.email?.split("@")[0]}
                        <X
                          className="w-3 h-3 ml-1.5 cursor-pointer hover:text-red-500"
                          onClick={() => setTaggedUserIds(taggedUserIds.filter((x) => x !== id))}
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
              Submit Request
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* TICKET CREATED SUCCESS POPUP */}
      <Dialog open={!!createdTicket} onOpenChange={(open) => !open && setCreatedTicket(null)}>
        <DialogContent className="w-[90vw] max-w-[400px] bg-white p-6 rounded-2xl border-none shadow-2xl text-center">
          <div className="flex flex-col items-center justify-center space-y-4 py-2">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center shadow-sm border border-emerald-100">
              <CheckCircle2 className="w-8 h-8" strokeWidth={2.5} />
            </div>

            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-slate-900 text-center">
                Ticket Created Successfully!
              </DialogTitle>
            </DialogHeader>

            <p className="text-sm text-slate-500">
              Your support request has been registered. Please save your ticket reference number below:
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl py-3 px-6 w-full">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Ticket Number
              </span>
              <span className="text-2xl font-extrabold text-indigo-600 tracking-tight">
                {createdTicket?.ticketNum}
              </span>
            </div>

            <div className="flex gap-3 w-full pt-2">
              <Button
                variant="outline"
                onClick={() => setCreatedTicket(null)}
                className="flex-1 h-11 rounded-xl border-slate-200 text-slate-700 font-semibold"
              >
                Close
              </Button>
              <Button
                onClick={() => {
                  const id = createdTicket?.id
                  setCreatedTicket(null)
                  if (id) navigate(`/tickets/${id}`)
                }}
                className="flex-1 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md shadow-indigo-600/20"
              >
                View Ticket
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}