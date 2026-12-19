import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import {
  Search,
  Plus,
  Trash2,
  Edit,
  AlertTriangle,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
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

export default function AMC() {
  const navigate = useNavigate()

  const [amcs, setAmcs] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [activeTab, setActiveTab] = useState<string>("All")
  const [typeFilter, setTypeFilter] = useState<string>("All")
  const [loading, setLoading] = useState(true)

  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"

  // --- Explicit User Permissions ---
  const [myPermissions, setMyPermissions] = useState<Record<string, any>>({})

  // --- Property Filter State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(localStorage.getItem("activeProperty") || "All")

  // --- AMC Modal State ---
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [vendorProduct, setVendorProduct] = useState("")
  const [type, setType] = useState("Software_License")
  const [cost, setCost] = useState("")
  const [startDate, setStartDate] = useState("")
  const [expiryDate, setExpiryDate] = useState("")
  const [status, setStatus] = useState("Active")
  const [notes, setNotes] = useState("")
  const [propertyId, setPropertyId] = useState("Global")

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

    const initializePage = async () => {
      try {
        // 1. Fetch explicit permissions to verify access
        const permRes = await fetch("/api/users/me/permissions", { headers })
        const permData = permRes.ok ? await permRes.json() : { permissions: {} }
        const perms = permData.permissions || {}
        setMyPermissions(perms)

        // Redirect users who are neither Admins nor granted 'view_amc'
        if (!isAdmin && !perms.view_amc) {
          navigate("/dashboard")
          return
        }

        // 2. Fetch allowed properties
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

        // 3. Fetch AMC records for active property context
        const amcRes = await fetch(`/api/amcs?propertyFilter=${activeProperty}`, { headers })
        if (amcRes.status === 401 || amcRes.status === 403) return handleLogout()
        if (amcRes.ok) {
          const data = await amcRes.json()
          setAmcs(Array.isArray(data) ? data : [])
        }
      } catch (error) {
        console.error("Failed to load AMC page data:", error)
      } finally {
        setLoading(false)
      }
    }

    initializePage()
  }, [navigate, isAdmin, activeProperty])

  const handleContextSwitch = (val: string) => {
    setActiveProperty(val)
    localStorage.setItem("activeProperty", val)
    window.location.reload()
  }

  const handleSaveAmc = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!vendorProduct || !type || !startDate || !expiryDate) {
      return alert("Please fill out all required fields.")
    }

    const payload = {
      vendorProduct,
      type,
      cost: cost ? parseFloat(cost) : 0,
      startDate,
      expiryDate,
      status,
      notes,
      propertyId: propertyId === "Global" || !propertyId ? null : parseInt(propertyId, 10),
    }

    try {
      const url = editId ? `/api/amcs/${editId}` : "/api/amcs"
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
        const savedAmc = await response.json()
        if (editId) {
          setAmcs(amcs.map((a) => (a.id === editId ? savedAmc : a)))
        } else {
          setAmcs([savedAmc, ...amcs])
        }
        setIsModalOpen(false)
        resetForm()
      } else {
        const errorData = await response.json().catch(() => ({}))
        alert(`Failed to save AMC record: ${errorData.message || errorData.error || response.statusText}`)
      }
    } catch {
      alert("Network Error: Could not connect to the server.")
    }
  }

  const handleDelete = async (id: number) => {
    try {
      const response = await fetch(`/api/amcs/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (response.ok) {
        setAmcs(amcs.filter((a) => a.id !== id))
      } else {
        alert("Failed to delete AMC record.")
      }
    } catch {
      alert("Error deleting record.")
    }
  }

  const openEditModal = (amc: any) => {
    setEditId(amc.id)
    setVendorProduct(amc.vendorProduct || "")
    setType(amc.type || "Software_License")
    setCost(amc.cost ? amc.cost.toString() : "")
    setStartDate(amc.startDate ? new Date(amc.startDate).toISOString().split("T")[0] : "")
    setExpiryDate(amc.expiryDate ? new Date(amc.expiryDate).toISOString().split("T")[0] : "")
    setStatus(amc.status || "Active")
    setNotes(amc.notes || "")
    setPropertyId(amc.propertyId ? amc.propertyId.toString() : "Global")
    setIsModalOpen(true)
  }

  const resetForm = () => {
    setEditId(null)
    setVendorProduct("")
    setType("Software_License")
    setCost("")
    setStartDate("")
    setExpiryDate("")
    setStatus("Active")
    setNotes("")
    setPropertyId(
      userRole === "Super_Admin"
        ? activeProperty === "All"
          ? "Global"
          : activeProperty
        : activeProperty && activeProperty !== "All"
        ? activeProperty
        : allowedProperties.length > 0
        ? allowedProperties[0].id.toString()
        : "Global"
    )
  }

  const formatINR = (amount: number) =>
    amount.toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    })

  const getDaysUntilExpiry = (dateStr: string) => {
    if (!dateStr) return ""
    const diff = Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    if (diff < 0) return `${Math.abs(diff)}d overdue`
    if (diff === 0) return "Expires today"
    return `${diff}d left`
  }

  const displayedAmcs = useMemo(() => {
    return amcs.filter((a) => {
      const matchesTab = activeTab === "All" || a.status === activeTab
      const matchesType = typeFilter === "All" || a.type === typeFilter
      const searchString = `${a.vendorProduct || ""} ${a.type || ""} ${a.notes || ""}`.toLowerCase()
      const matchesSearch = searchString.includes(searchQuery.trim().toLowerCase())
      return matchesTab && matchesType && matchesSearch
    })
  }, [amcs, activeTab, typeFilter, searchQuery])

  const canManageAmc = isAdmin || !!myPermissions.manage_amc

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
              AMC & Licenses
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Track vendor contracts, hardware warranties, and software renewal cycles.
            </p>
          </div>

          {canManageAmc && (
            <Button
              onClick={() => {
                resetForm()
                setIsModalOpen(true)
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-4 rounded-xl shadow-md shadow-indigo-600/20 font-semibold w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 mr-2" /> Add Record
            </Button>
          )}
        </header>

        {/* MODERN DATA TABLE CARD */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden mb-8">
          <div className="p-4 bg-white border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative w-full md:max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search vendor, product, or notes..."
                className="pl-10 h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 w-full"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Select value={activeTab} onValueChange={setActiveTab}>
                <SelectTrigger className="w-full sm:w-[165px] h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold text-slate-700 focus:ring-indigo-500">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                  <SelectItem value="All">All Statuses</SelectItem>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Expiring_Soon">Expiring Soon</SelectItem>
                  <SelectItem value="Expired">Expired</SelectItem>
                </SelectContent>
              </Select>

              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-full sm:w-[190px] h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold text-slate-700 focus:ring-indigo-500">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                  <SelectItem value="All">All Contract Types</SelectItem>
                  <SelectItem value="Software_License">Software License</SelectItem>
                  <SelectItem value="Hardware_Warranty">Hardware Warranty</SelectItem>
                  <SelectItem value="Service_Contract">Service Contract</SelectItem>
                  <SelectItem value="Domain_Hosting">Domain / Hosting</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="overflow-x-auto w-full">
            <Table className="min-w-[820px] w-full">
              <TableHeader>
                <TableRow className="border-b border-slate-100 bg-slate-50/50 hover:bg-slate-50/50">
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Vendor / Product
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Type
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider text-right">
                    Annual Cost
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Expiry Date
                  </TableHead>
                  <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                    Status
                  </TableHead>
                  {canManageAmc && (
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider text-right">
                      Actions
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={canManageAmc ? 6 : 5}
                      className="text-center py-12 text-slate-400 text-sm border-none"
                    >
                      Loading AMC & license records...
                    </TableCell>
                  </TableRow>
                ) : displayedAmcs.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={canManageAmc ? 6 : 5}
                      className="text-center py-12 text-slate-400 text-sm border-none"
                    >
                      No AMC or license records match your criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  displayedAmcs.map((amc) => {
                    const isCritical = amc.status === "Expiring_Soon" || amc.status === "Expired"

                    return (
                      <TableRow
                        key={amc.id}
                        className={`border-b border-slate-50 transition-colors ${
                          isCritical ? "bg-red-50/25 hover:bg-red-50/50" : "hover:bg-slate-50/80"
                        }`}
                      >
                        <TableCell className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900 text-sm">{amc.vendorProduct}</div>
                          {amc.notes && (
                            <div className="text-xs text-slate-500 mt-0.5 truncate max-w-[260px]">
                              {amc.notes}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="px-5 py-3.5">
                          <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-700 whitespace-nowrap">
                            {(amc.type || "").replace(/_/g, " ")}
                          </span>
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-right font-semibold text-slate-800 text-sm whitespace-nowrap">
                          {amc.cost ? formatINR(Number(amc.cost)) : "—"}
                        </TableCell>
                        <TableCell className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm ${
                                isCritical ? "text-red-600 font-bold" : "text-slate-700 font-medium"
                              }`}
                            >
                              {amc.expiryDate ? new Date(amc.expiryDate).toLocaleDateString() : "—"}
                            </span>
                            {amc.expiryDate && (
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                  amc.status === "Expired"
                                    ? "bg-red-100 text-red-700"
                                    : amc.status === "Expiring_Soon"
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {getDaysUntilExpiry(amc.expiryDate)}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-5 py-3.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide whitespace-nowrap inline-flex items-center gap-1.5 border ${
                              amc.status === "Active"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                                : amc.status === "Expiring_Soon"
                                ? "bg-amber-50 text-amber-700 border-amber-100"
                                : "bg-red-50 text-red-700 border-red-100"
                            }`}
                          >
                            {isCritical && <AlertTriangle className="w-3 h-3" />}
                            {(amc.status || "Active").replace(/_/g, " ")}
                          </span>
                        </TableCell>

                        {canManageAmc && (
                          <TableCell className="px-5 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditModal(amc)}
                                className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                                title="Edit record"
                              >
                                <Edit className="w-4 h-4" />
                              </Button>

                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                    title="Delete record"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent className="w-[90vw] max-w-[400px] bg-white rounded-2xl border-none shadow-2xl p-6">
                                  <AlertDialogHeader>
                                    <AlertDialogTitle className="text-lg font-bold text-slate-900">
                                      Delete AMC Record?
                                    </AlertDialogTitle>
                                    <AlertDialogDescription className="text-sm text-slate-500">
                                      This action cannot be undone. Tracking for{" "}
                                      <span className="font-semibold text-slate-700">
                                        {amc.vendorProduct}
                                      </span>{" "}
                                      will be permanently removed.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter className="mt-4 gap-2">
                                    <AlertDialogCancel className="rounded-xl border-slate-200">
                                      Cancel
                                    </AlertDialogCancel>
                                    <AlertDialogAction
                                      className="bg-red-600 hover:bg-red-700 text-white rounded-xl"
                                      onClick={() => handleDelete(amc.id)}
                                    >
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* CREATE / EDIT MODAL */}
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
              {editId ? "Update Contract Record" : "Add AMC / License"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Store warranty and contract details to track expiration dates and renewal budgets.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAmc} className="space-y-4 mt-2 max-h-[75vh] overflow-y-auto pr-1">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Vendor / Product Name *
              </Label>
              <Input
                required
                value={vendorProduct}
                onChange={(e) => setVendorProduct(e.target.value)}
                placeholder="e.g., Dell Servers, Adobe CC"
                className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Type *
                </Label>
                <Select required value={type} onValueChange={setType}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="Software_License">Software License</SelectItem>
                    <SelectItem value="Hardware_Warranty">Hardware Warranty</SelectItem>
                    <SelectItem value="Service_Contract">Service Contract</SelectItem>
                    <SelectItem value="Domain_Hosting">Domain / Hosting</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Status *
                </Label>
                <Select required value={status} onValueChange={setStatus}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Expiring_Soon">Expiring Soon</SelectItem>
                    <SelectItem value="Expired">Expired</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Start Date *
                </Label>
                <Input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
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
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Annual Cost (₹)
                </Label>
                <Input
                  type="number"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  placeholder="Optional"
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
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
                    {allowedProperties.map((p) => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Internal Notes / Support Contact
              </Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Phone numbers, portals, account IDs..."
                className="text-sm h-20 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white mt-2 h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              {editId ? "Save Changes" : "Create Record"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}