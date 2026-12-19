import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import {
  FileSpreadsheet,
  FileText,
  Filter,
  RotateCcw,
  Calendar,
  Eye,
  Building2,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

// --- Export Libraries ---
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

export default function Reports() {
  const navigate = useNavigate()
  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"

  const [companyName, setCompanyName] = useState("IT NextGen")
  const [isExporting, setIsExporting] = useState<"excel" | "pdf" | null>(null)
  const [isPreviewLoading, setIsPreviewLoading] = useState(false)

  // --- Property Context Switcher State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(
    localStorage.getItem("activeProperty") || "All"
  )

  // --- Filter Data Lookups ---
  const [users, setUsers] = useState<any[]>([])
  const [properties, setProperties] = useState<any[]>([])

  // --- Selected Filter States ---
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")
  const [selectedUser, setSelectedUser] = useState("All")
  const [selectedProperty, setSelectedProperty] = useState(activeProperty)
  const [activePreset, setActivePreset] = useState<"all" | "7d" | "30d" | "month" | "custom">("all")

  // --- Preview Data State ---
  const [previewRows, setPreviewRows] = useState<any[] | null>(null)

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

    const loadLookups = async () => {
      try {
        const [setRes, myPropRes, usersRes, propsRes] = await Promise.all([
          fetch("/api/settings", { headers }),
          fetch("/api/my-properties", { headers }),
          fetch(`/api/users?propertyFilter=${activeProperty}`, { headers }),
          fetch("/api/properties", { headers }),
        ])

        if (
          myPropRes.status === 401 ||
          myPropRes.status === 403 ||
          usersRes.status === 401 ||
          usersRes.status === 403
        ) {
          return handleLogout()
        }

        if (setRes.ok) {
          const settingsData = await setRes.json()
          if (settingsData?.companyName) setCompanyName(settingsData.companyName)
        }

        if (myPropRes.ok) {
          const propAccess = await myPropRes.json()
          const allowedList = Array.isArray(propAccess.properties) ? propAccess.properties : []
          setAllowedProperties(allowedList)

          if (propAccess.role !== "Super_Admin" && activeProperty === "All") {
            const defaultProp = allowedList.length > 0 ? allowedList[0].id.toString() : ""
            setActiveProperty(defaultProp)
            setSelectedProperty(defaultProp)
            localStorage.setItem("activeProperty", defaultProp)
          }
        }

        if (usersRes.ok) {
          const usersData = await usersRes.json()
          setUsers(Array.isArray(usersData) ? usersData : [])
        }

        if (propsRes.ok) {
          const propsData = await propsRes.json()
          setProperties(Array.isArray(propsData) ? propsData : [])
        }
      } catch (error) {
        console.error("Failed to load reporting lookups:", error)
      }
    }

    loadLookups()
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

  const formatDateInput = (date: Date) => date.toISOString().split("T")[0]

  const applyDatePreset = (preset: "all" | "7d" | "30d" | "month") => {
    setActivePreset(preset)
    const today = new Date()

    if (preset === "all") {
      setStartDate("")
      setEndDate("")
      return
    }

    if (preset === "7d") {
      const start = new Date()
      start.setDate(today.getDate() - 7)
      setStartDate(formatDateInput(start))
      setEndDate(formatDateInput(today))
      return
    }

    if (preset === "30d") {
      const start = new Date()
      start.setDate(today.getDate() - 30)
      setStartDate(formatDateInput(start))
      setEndDate(formatDateInput(today))
      return
    }

    if (preset === "month") {
      const start = new Date(today.getFullYear(), today.getMonth(), 1)
      setStartDate(formatDateInput(start))
      setEndDate(formatDateInput(today))
    }
  }

  const resetFilters = () => {
    setStartDate("")
    setEndDate("")
    setStatusFilter("All")
    setSelectedUser("All")
    setSelectedProperty(
      userRole === "Super_Admin"
        ? activeProperty
        : activeProperty !== "All"
        ? activeProperty
        : allowedProperties.length > 0
        ? allowedProperties[0].id.toString()
        : "All"
    )
    setActivePreset("all")
    setPreviewRows(null)
  }

  const buildReportQuery = () => {
    const params = new URLSearchParams()
    if (startDate) params.append("startDate", startDate)
    if (endDate) params.append("endDate", endDate)
    if (statusFilter !== "All") params.append("status", statusFilter)
    if (selectedUser !== "All") params.append("userId", selectedUser)
    if (selectedProperty && selectedProperty !== "All") {
      params.append("propertyId", selectedProperty)
    }
    return params.toString()
  }

  const fetchFilteredTickets = async () => {
    const queryString = buildReportQuery()
    const response = await fetch(`/api/reports/tickets?${queryString}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    })
    if (response.status === 401 || response.status === 403) {
      handleLogout()
      return null
    }
    if (!response.ok) throw new Error("Failed to fetch report data")
    const data = await response.json()
    return Array.isArray(data) ? data : []
  }

  const handlePreview = async () => {
    setIsPreviewLoading(true)
    try {
      const data = await fetchFilteredTickets()
      if (data) setPreviewRows(data)
    } catch {
      alert("Failed to load preview data. Please try again.")
    } finally {
      setIsPreviewLoading(false)
    }
  }

  const handleExport = async (format: "excel" | "pdf") => {
    setIsExporting(format)
    try {
      const data = await fetchFilteredTickets()
      if (!data) return

      setPreviewRows(data)

      if (data.length === 0) {
        alert("No tickets found for this date range and criteria.")
        return
      }

      const exportData: Record<string, string>[] = data.map((req: any) => ({
        "Ticket ID": String(req.ticketNum || ""),
        "Created Date": req.createdAt ? new Date(req.createdAt).toLocaleDateString() : "",
        Title: String(req.title || ""),
        Category: String(req.category || ""),
        Priority: String(req.priority || ""),
        Status: String(req.status || ""),
        "Creator Name":
          req.user?.firstName || req.user?.lastName
            ? `${req.user?.firstName || ""} ${req.user?.lastName || ""}`.trim()
            : "",
        "Creator Email": String(req.user?.email || ""),
        "Assigned Hotel": String(req.user?.property?.name || "Global"),
        "Hotel Code": String(req.user?.property?.code || "GLB"),
      }))

      if (format === "excel") {
        const worksheet = XLSX.utils.json_to_sheet(exportData)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, "Support Tickets")
        XLSX.writeFile(workbook, `Helpdesk_Report_${Date.now()}.xlsx`)
      } else {
        const doc = new jsPDF("landscape")
        doc.setFont("helvetica", "bold")
        doc.setFontSize(14)
        doc.text(`${companyName} - Helpdesk Export`, 14, 15)

        doc.setFont("helvetica", "normal")
        doc.setFontSize(9)
        doc.text(
          `Generated: ${new Date().toLocaleString()} | Records: ${exportData.length}`,
          14,
          21
        )

        const tableColumn: string[] = Object.keys(exportData[0])
        const tableRows: string[][] = exportData.map((obj) => Object.values(obj))

        autoTable(doc, {
          head: [tableColumn],
          body: tableRows,
          startY: 26,
          styles: { fontSize: 8, cellPadding: 2.5 },
          headStyles: { fillColor: [15, 23, 42] },
        })

        doc.save(`Helpdesk_Report_${Date.now()}.pdf`)
      }
    } catch {
      alert("Failed to generate export. Please try again.")
    } finally {
      setIsExporting(null)
    }
  }

  const selectedPropertyLabel = useMemo(() => {
    if (!selectedProperty || selectedProperty === "All") return "All Properties"
    const match = selectableProperties.find((p) => p.id.toString() === selectedProperty)
    return match ? `${match.name} (${match.code})` : "Selected Property"
  }, [selectedProperty, selectableProperties])

  return (
    <AppLayout
      activeProperty={activeProperty}
      allowedProperties={allowedProperties}
      onPropertyChange={handleContextSwitch}
    >
      <div className="max-w-6xl mx-auto space-y-6 pb-8">
        {/* COMMAND HEADER */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
              Reports & Exports
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Filter ticket history and export structured Excel spreadsheets or executive PDF reports.
            </p>
          </div>

          <Button
            variant="outline"
            onClick={resetFilters}
            className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl h-10 px-4 text-xs font-semibold w-full sm:w-auto"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-2" />
            Reset Filters
          </Button>
        </header>

        {/* MAIN REPORT BUILDER CARD */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
          {/* Card Header Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-5 md:p-6 text-white relative overflow-hidden">
            <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-indigo-500/10 blur-2xl pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 rounded-xl bg-white/10 border border-white/10 text-indigo-300 shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Ticket Volume & Operations Export
                  </h2>
                  <p className="text-xs md:text-sm text-slate-300 mt-0.5">
                    Configure date range, status, property, and staff criteria below.
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold text-indigo-200 w-fit">
                <Building2 className="w-3.5 h-3.5" />
                Scope: {selectedPropertyLabel}
              </span>
            </div>
          </div>

          <div className="p-5 md:p-6 space-y-6">
            {/* QUICK DATE PRESETS */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <Calendar className="w-4 h-4 text-indigo-600" />
                Quick Date Presets
              </div>

              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-fit">
                {[
                  { id: "all", label: "All Time" },
                  { id: "7d", label: "Last 7 Days" },
                  { id: "30d", label: "Last 30 Days" },
                  { id: "month", label: "This Month" },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyDatePreset(preset.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activePreset === preset.id
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* DATE INPUTS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Start Date
                </Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value)
                    setActivePreset("custom")
                  }}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  End Date
                </Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value)
                    setActivePreset("custom")
                  }}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            {/* FILTER DROPDOWNS */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Ticket Status
                </Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="All">All Statuses</SelectItem>
                    <SelectItem value="Open">Open Only</SelectItem>
                    <SelectItem value="In Progress">In Progress Only</SelectItem>
                    <SelectItem value="Resolved">Resolved Only</SelectItem>
                    <SelectItem value="Closed">Closed Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Hotel / Property
                </Label>
                <Select value={selectedProperty} onValueChange={setSelectedProperty}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue placeholder="Select Property" />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    {userRole === "Super_Admin" && (
                      <SelectItem value="All" className="font-semibold">
                        All Properties
                      </SelectItem>
                    )}
                    {selectableProperties.map((p) => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Creator / User
                </Label>
                <Select value={selectedUser} onValueChange={setSelectedUser}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue placeholder="All Users" />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="All">All Users</SelectItem>
                    {users.map((u) => (
                      <SelectItem key={u.id} value={u.id.toString()}>
                        {u.firstName || u.lastName
                          ? `${u.firstName || ""} ${u.lastName || ""}`.trim()
                          : u.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* ACTION BUTTONS */}
            <div className="pt-5 border-t border-slate-100 flex flex-col md:flex-row items-stretch md:items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handlePreview}
                disabled={isPreviewLoading || isExporting !== null}
                className="md:w-48 h-11 rounded-xl border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-semibold text-xs md:text-sm"
              >
                <Eye className="w-4 h-4 mr-2" />
                {isPreviewLoading ? "Loading..." : "Preview Data"}
              </Button>

              <Button
                type="button"
                onClick={() => handleExport("excel")}
                disabled={isExporting !== null}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white h-11 rounded-xl shadow-sm shadow-emerald-600/20 font-semibold text-xs md:text-sm"
              >
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                {isExporting === "excel" ? "Generating Excel..." : "Download Excel (.xlsx)"}
              </Button>

              <Button
                type="button"
                onClick={() => handleExport("pdf")}
                disabled={isExporting !== null}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white h-11 rounded-xl shadow-sm shadow-indigo-600/20 font-semibold text-xs md:text-sm"
              >
                <FileText className="w-4 h-4 mr-2" />
                {isExporting === "pdf" ? "Generating PDF..." : "Download PDF (.pdf)"}
              </Button>
            </div>
          </div>
        </div>

        {/* LIVE PREVIEW TABLE (Shown after Preview or Export) */}
        {previewRows !== null && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-sm md:text-base">
                  Report Data Preview
                </h3>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {previewRows.length} {previewRows.length === 1 ? "record" : "records"} matched
              </span>
            </div>

            <div className="overflow-x-auto w-full">
              <Table className="min-w-[760px] w-full">
                <TableHeader>
                  <TableRow className="border-b border-slate-100 bg-slate-50/40 hover:bg-slate-50/40">
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Ticket ID
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Created
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Title
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Creator & Hotel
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
                  {previewRows.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="text-center py-12 text-slate-400 text-sm">
                        No tickets match the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    previewRows.slice(0, 25).map((req) => {
                      const creatorName =
                        req.user?.firstName || req.user?.lastName
                          ? `${req.user?.firstName || ""} ${req.user?.lastName || ""}`.trim()
                          : req.user?.email || "Unknown"

                      return (
                        <TableRow
                          key={req.id}
                          className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors"
                        >
                          <TableCell className="px-5 py-3 font-mono font-semibold text-slate-700 text-xs">
                            {req.ticketNum}
                          </TableCell>
                          <TableCell className="px-5 py-3 text-slate-600 text-xs whitespace-nowrap">
                            {new Date(req.createdAt).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="px-5 py-3">
                            <div className="font-semibold text-slate-900 text-sm truncate max-w-[240px]">
                              {req.title}
                            </div>
                            <div className="text-[11px] text-slate-400">{req.category}</div>
                          </TableCell>
                          <TableCell className="px-5 py-3">
                            <div className="text-xs font-medium text-slate-800">{creatorName}</div>
                            <div className="text-[11px] text-slate-500">
                              {req.user?.property?.name || "Global"}
                            </div>
                          </TableCell>
                          <TableCell className="px-5 py-3">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide border ${
                                req.priority === "High"
                                  ? "bg-red-50 text-red-700 border-red-100"
                                  : req.priority === "Medium"
                                  ? "bg-amber-50 text-amber-700 border-amber-100"
                                  : "bg-emerald-50 text-emerald-700 border-emerald-100"
                              }`}
                            >
                              {req.priority}
                            </span>
                          </TableCell>
                          <TableCell className="px-5 py-3">
                            <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 whitespace-nowrap">
                              {req.status || "Open"}
                            </span>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {previewRows.length > 25 && (
              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 text-xs text-slate-500 text-center">
                Showing first 25 of {previewRows.length} records. Download Excel or PDF to export all rows.
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  )
}