import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import {
  CheckSquare,
  Plus,
  Trash2,
  Edit,
  ListChecks,
  History,
  FileEdit,
  Search,
  ClipboardCheck,
  Building2,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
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

function parseTasks(raw: any): string[] {
  if (Array.isArray(raw)) return raw
  try {
    const parsed = JSON.parse(raw || "[]")
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function parseResponses(raw: any): Record<string, boolean> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw
  try {
    const parsed = JSON.parse(raw || "{}")
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

export default function Checklists() {
  const navigate = useNavigate()

  const [templates, setTemplates] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"

  const [activeTab, setActiveTab] = useState<"pending" | "history" | "templates">("pending")
  const [searchQuery, setSearchQuery] = useState("")
  const [frequencyFilter, setFrequencyFilter] = useState<string>("All")

  // --- Property Filter State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(localStorage.getItem("activeProperty") || "All")

  // --- Template Builder State ---
  const [isTemplateOpen, setIsTemplateOpen] = useState(false)
  const [editTemplateId, setEditTemplateId] = useState<number | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [frequency, setFrequency] = useState("Daily")
  const [propertyId, setPropertyId] = useState("Global")
  const [tasks, setTasks] = useState<string[]>([""])

  // --- Execute Checklist State ---
  const [isExecuteOpen, setIsExecuteOpen] = useState(false)
  const [executingTemplate, setExecutingTemplate] = useState<any>(null)
  const [taskResponses, setTaskResponses] = useState<Record<string, boolean>>({})
  const [executionNotes, setExecutionNotes] = useState("")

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

    const loadPageData = async () => {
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

        const [tplRes, logRes] = await Promise.all([
          fetch(`/api/checklists?propertyFilter=${activeProperty}`, { headers }),
          fetch(`/api/checklists/logs?propertyFilter=${activeProperty}`, { headers }),
        ])

        if (
          tplRes.status === 401 ||
          tplRes.status === 403 ||
          logRes.status === 401 ||
          logRes.status === 403
        ) {
          return handleLogout()
        }

        if (tplRes.ok) {
          const tplData = await tplRes.json()
          setTemplates(Array.isArray(tplData) ? tplData : [])
        }
        if (logRes.ok) {
          const logData = await logRes.json()
          setLogs(Array.isArray(logData) ? logData : [])
        }
      } catch (error) {
        console.error("Failed to fetch checklist data:", error)
      } finally {
        setLoading(false)
      }
    }

    loadPageData()
  }, [navigate, activeProperty])

  const handleContextSwitch = (val: string) => {
    setActiveProperty(val)
    localStorage.setItem("activeProperty", val)
    window.location.reload()
  }

  // --- Template Builder Logic ---
  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault()
    const validTasks = tasks.map((t) => t.trim()).filter((t) => t !== "")
    if (validTasks.length === 0) return alert("You must add at least one task.")

    const payload = {
      title,
      description,
      frequency,
      tasks: validTasks,
      propertyId: propertyId === "Global" || !propertyId ? null : propertyId,
    }

    try {
      const url = editTemplateId ? `/api/checklists/${editTemplateId}` : "/api/checklists"
      const method = editTemplateId ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify(payload),
      })

      if (response.ok) {
        const savedTemplate = await response.json()
        if (editTemplateId) {
          setTemplates(templates.map((t) => (t.id === editTemplateId ? savedTemplate : t)))
        } else {
          setTemplates([savedTemplate, ...templates])
        }
        setIsTemplateOpen(false)
        resetTemplateForm()
      } else {
        const errorData = await response.json().catch(() => ({}))
        alert(`Failed to save template: ${errorData.message || errorData.error || response.statusText}`)
      }
    } catch {
      alert("Network Error: Failed to save template.")
    }
  }

  const handleDeleteTemplate = async (id: number) => {
    try {
      const response = await fetch(`/api/checklists/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (response.ok) {
        setTemplates(templates.filter((t) => t.id !== id))
      } else {
        alert("Failed to delete template.")
      }
    } catch {
      alert("Network Error: Failed to delete template.")
    }
  }

  const openEditTemplate = (tpl: any) => {
    setEditTemplateId(tpl.id)
    setTitle(tpl.title || "")
    setDescription(tpl.description || "")
    setFrequency(tpl.frequency || "Daily")
    setPropertyId(tpl.propertyId ? tpl.propertyId.toString() : "Global")
    const parsed = parseTasks(tpl.tasks)
    setTasks(parsed.length > 0 ? parsed : [""])
    setIsTemplateOpen(true)
  }

  const resetTemplateForm = () => {
    setEditTemplateId(null)
    setTitle("")
    setDescription("")
    setFrequency("Daily")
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
    setTasks([""])
  }

  // --- Checklist Execution Logic ---
  const openExecuteModal = (tpl: any) => {
    setExecutingTemplate(tpl)
    const parsedTasks = parseTasks(tpl.tasks)
    const initialResponses: Record<string, boolean> = {}
    parsedTasks.forEach((t) => {
      initialResponses[t] = false
    })
    setTaskResponses(initialResponses)
    setExecutionNotes("")
    setIsExecuteOpen(true)
  }

  const handleExecuteSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!executingTemplate) return

    try {
      const response = await fetch(`/api/checklists/${executingTemplate.id}/logs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ responses: taskResponses, notes: executionNotes }),
      })

      if (response.ok) {
        const newLog = await response.json()
        setLogs([newLog, ...logs])
        setIsExecuteOpen(false)
        setActiveTab("history")
      } else {
        const errorData = await response.json().catch(() => ({}))
        alert(`Failed to submit checklist: ${errorData.message || errorData.error || response.statusText}`)
      }
    } catch {
      alert("Network Error: Failed to submit checklist.")
    }
  }

  const getDisplayName = (u: any) => {
    if (!u) return "Unknown"
    if (u.firstName || u.lastName) return `${u.firstName || ""} ${u.lastName || ""}`.trim()
    return u.email?.split("@")[0] || "Unknown"
  }

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return templates.filter((tpl) => {
      const matchesFreq = frequencyFilter === "All" || tpl.frequency === frequencyFilter
      const matchesQuery =
        !q ||
        (tpl.title && tpl.title.toLowerCase().includes(q)) ||
        (tpl.description && tpl.description.toLowerCase().includes(q)) ||
        (tpl.property?.name && tpl.property.name.toLowerCase().includes(q))
      return matchesFreq && matchesQuery
    })
  }, [templates, frequencyFilter, searchQuery])

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return logs.filter((log) => {
      const matchesFreq =
        frequencyFilter === "All" || log.template?.frequency === frequencyFilter
      const matchesQuery =
        !q ||
        (log.template?.title && log.template.title.toLowerCase().includes(q)) ||
        getDisplayName(log.user).toLowerCase().includes(q) ||
        (log.notes && log.notes.toLowerCase().includes(q))
      return matchesFreq && matchesQuery
    })
  }, [logs, frequencyFilter, searchQuery])

  const executingTasks = executingTemplate ? parseTasks(executingTemplate.tasks) : []
  const checkedExecutionCount = executingTasks.filter((t) => taskResponses[t]).length

  const frequencyBadgeClass = (freq: string) => {
    if (freq === "Daily") return "bg-emerald-50 text-emerald-700 border-emerald-100"
    if (freq === "Weekly") return "bg-blue-50 text-blue-700 border-blue-100"
    return "bg-purple-50 text-purple-700 border-purple-100"
  }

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
              Routine Checklists
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Track and audit daily, weekly, and monthly IT operational walkthroughs.
            </p>
          </div>

          {isAdmin && (
            <Button
              onClick={() => {
                resetTemplateForm()
                setIsTemplateOpen(true)
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-4 rounded-xl shadow-md shadow-indigo-600/20 font-semibold w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 mr-2" /> Create Template
            </Button>
          )}
        </header>

        {/* NAVIGATION PILLS + FILTER TOOLBAR */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-3 md:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl overflow-x-auto [&::-webkit-scrollbar]:hidden">
            <button
              onClick={() => setActiveTab("pending")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === "pending"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <CheckSquare className="w-4 h-4" /> Active Checklists
            </button>

            <button
              onClick={() => setActiveTab("history")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === "history"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <History className="w-4 h-4" /> Submission History
            </button>

            {isAdmin && (
              <button
                onClick={() => setActiveTab("templates")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeTab === "templates"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileEdit className="w-4 h-4" /> Manage Templates
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative sm:w-60">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === "history" ? "Search logs or staff..." : "Search checklists..."
                }
                className="pl-9 h-9 rounded-xl bg-slate-50 border-slate-200 text-xs focus-visible:ring-indigo-500"
              />
            </div>

            <Select value={frequencyFilter} onValueChange={setFrequencyFilter}>
              <SelectTrigger className="w-full sm:w-[140px] h-9 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold text-slate-700 focus:ring-indigo-500">
                <SelectValue placeholder="Frequency" />
              </SelectTrigger>
              <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                <SelectItem value="All">All Frequencies</SelectItem>
                <SelectItem value="Daily">Daily</SelectItem>
                <SelectItem value="Weekly">Weekly</SelectItem>
                <SelectItem value="Monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* TAB 1: ACTIVE CHECKLISTS */}
        {activeTab === "pending" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {loading ? (
              <div className="col-span-full py-12 text-center text-sm text-slate-400">
                Loading checklists...
              </div>
            ) : filteredTemplates.length === 0 ? (
              <div className="col-span-full bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
                <ClipboardCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-500">
                  No checklists match your current context or filter.
                </p>
              </div>
            ) : (
              filteredTemplates.map((tpl) => {
                const taskList = parseTasks(tpl.tasks)
                const latestLog = logs.find((l) => l.templateId === tpl.id)

                return (
                  <Card
                    key={tpl.id}
                    className="bg-white border border-slate-200/70 rounded-2xl shadow-sm hover:shadow-md hover:border-indigo-200 transition-all flex flex-col justify-between overflow-hidden"
                  >
                    <CardContent className="p-5 md:p-6 flex flex-col flex-1">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${frequencyBadgeClass(
                            tpl.frequency
                          )}`}
                        >
                          {tpl.frequency}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-medium truncate max-w-[140px]">
                          <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{tpl.property?.name || "Global"}</span>
                        </span>
                      </div>

                      <h3 className="text-base md:text-lg font-bold text-slate-900 mb-1.5 leading-snug">
                        {tpl.title}
                      </h3>
                      <p className="text-xs md:text-sm text-slate-500 mb-4 line-clamp-2 flex-1">
                        {tpl.description || "Standard operational walkthrough checklist."}
                      </p>

                      <div className="flex items-center justify-between text-xs text-slate-500 pt-3 pb-4 border-t border-slate-100">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                          <ListChecks className="w-3.5 h-3.5 text-indigo-600" />
                          {taskList.length} {taskList.length === 1 ? "Task" : "Tasks"}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {latestLog
                            ? `Last: ${new Date(latestLog.date).toLocaleDateString()}`
                            : "Not logged yet"}
                        </span>
                      </div>

                      <Button
                        onClick={() => openExecuteModal(tpl)}
                        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-10 font-semibold shadow-sm shadow-indigo-600/20"
                      >
                        Execute Checklist
                      </Button>
                    </CardContent>
                  </Card>
                )
              })
            )}
          </div>
        )}

        {/* TAB 2: SUBMISSION HISTORY */}
        {activeTab === "history" && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-400">Loading history...</div>
            ) : filteredLogs.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                No checklist submissions found matching your criteria.
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <Table className="min-w-[720px] w-full">
                  <TableHeader>
                    <TableRow className="border-b border-slate-100 bg-slate-50/50 hover:bg-slate-50/50">
                      <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                        Date / Time
                      </TableHead>
                      <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                        Checklist Name
                      </TableHead>
                      <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                        Submitted By
                      </TableHead>
                      <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                        Completion
                      </TableHead>
                      <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                        Notes
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLogs.map((log) => {
                      const responses = parseResponses(log.responses)
                      const totalTasks = Object.keys(responses).length
                      const completedTasks = Object.values(responses).filter(Boolean).length
                      const isComplete = totalTasks > 0 && completedTasks === totalTasks

                      return (
                        <TableRow
                          key={log.id}
                          className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors"
                        >
                          <TableCell className="px-5 py-3.5 font-medium text-slate-800 text-xs md:text-sm whitespace-nowrap">
                            {new Date(log.date).toLocaleString([], {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </TableCell>
                          <TableCell className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900 text-sm">
                              {log.template?.title || "Archived Checklist"}
                            </div>
                            {log.template?.frequency && (
                              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                {log.template.frequency}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="px-5 py-3.5 text-slate-600 text-sm font-medium">
                            {getDisplayName(log.user)}
                          </TableCell>
                          <TableCell className="px-5 py-3.5">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border ${
                                isComplete
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                                  : "bg-amber-50 text-amber-700 border-amber-100"
                              }`}
                            >
                              {completedTasks} / {totalTasks} Completed
                            </span>
                          </TableCell>
                          <TableCell className="px-5 py-3.5 text-xs text-slate-500 max-w-[240px] truncate">
                            {log.notes || "—"}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MANAGE TEMPLATES (Admin) */}
        {isAdmin && activeTab === "templates" && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-400">Loading templates...</div>
            ) : filteredTemplates.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                No templates found in this context.
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <Table className="min-w-[720px] w-full">
                  <TableHeader>
                    <TableRow className="border-b border-slate-100 bg-slate-50/50 hover:bg-slate-50/50">
                      <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                        Title
                      </TableHead>
                      <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                        Frequency
                      </TableHead>
                      <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                        Location
                      </TableHead>
                      <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                        Tasks
                      </TableHead>
                      <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider text-right">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTemplates.map((tpl) => (
                      <TableRow
                        key={tpl.id}
                        className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors"
                      >
                        <TableCell className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900 text-sm">{tpl.title}</div>
                          {tpl.description && (
                            <div className="text-xs text-slate-500 truncate max-w-[280px] mt-0.5">
                              {tpl.description}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="px-5 py-3.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${frequencyBadgeClass(
                              tpl.frequency
                            )}`}
                          >
                            {tpl.frequency}
                          </span>
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-slate-600 text-sm font-medium">
                          {tpl.property?.name || "Global"}
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-slate-600 text-sm font-medium">
                          {parseTasks(tpl.tasks).length} tasks
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditTemplate(tpl)}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                              title="Edit template"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>

                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                  title="Delete template"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="w-[90vw] max-w-[400px] bg-white rounded-2xl border-none shadow-2xl p-6">
                                <AlertDialogHeader>
                                  <AlertDialogTitle className="text-lg font-bold text-slate-900">
                                    Delete Template?
                                  </AlertDialogTitle>
                                  <AlertDialogDescription className="text-sm text-slate-500">
                                    This removes{" "}
                                    <span className="font-semibold text-slate-700">{tpl.title}</span>.
                                    Past logs will be preserved or detached based on database settings.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter className="mt-4 gap-2">
                                  <AlertDialogCancel className="rounded-xl border-slate-200">
                                    Cancel
                                  </AlertDialogCancel>
                                  <AlertDialogAction
                                    className="bg-red-600 text-white hover:bg-red-700 rounded-xl"
                                    onClick={() => handleDeleteTemplate(tpl.id)}
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* CREATE / EDIT TEMPLATE MODAL */}
      <Dialog
        open={isTemplateOpen}
        onOpenChange={(open) => {
          setIsTemplateOpen(open)
          if (!open) resetTemplateForm()
        }}
      >
        <DialogContent className="w-[90vw] max-w-[560px] bg-white max-h-[90vh] flex flex-col p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-900">
              {editTemplateId ? "Edit Checklist Template" : "Build Checklist Template"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Define recurring operational tasks and assign them globally or to a specific property.
            </DialogDescription>
          </DialogHeader>

          <div className="overflow-y-auto pr-1 py-3 flex-1">
            <form id="templateForm" onSubmit={handleSaveTemplate} className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Checklist Title *
                </Label>
                <Input
                  required
                  placeholder="e.g., Server Room Daily Walkthrough"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Description
                </Label>
                <Textarea
                  placeholder="Instructions for the team..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="h-20 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Frequency *
                  </Label>
                  <Select required value={frequency} onValueChange={setFrequency}>
                    <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                      <SelectItem value="Daily">Daily</SelectItem>
                      <SelectItem value="Weekly">Weekly</SelectItem>
                      <SelectItem value="Monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Assign to Location
                  </Label>
                  <Select value={propertyId} onValueChange={setPropertyId}>
                    <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                      {userRole === "Super_Admin" && (
                        <SelectItem value="Global">Global / All Properties</SelectItem>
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

              <div className="pt-4 border-t border-slate-100">
                <div className="flex justify-between items-center mb-3">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Tasks / Action Items
                  </Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setTasks([...tasks, ""])}
                    className="h-8 text-xs rounded-lg border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add Task
                  </Button>
                </div>

                <div className="space-y-2">
                  {tasks.map((task, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <div className="bg-slate-100 w-7 h-9 rounded-lg flex items-center justify-center text-xs font-bold text-slate-500 shrink-0">
                        {idx + 1}
                      </div>
                      <Input
                        required
                        placeholder="e.g., Check AC temperature"
                        value={task}
                        onChange={(e) => {
                          const newTasks = [...tasks]
                          newTasks[idx] = e.target.value
                          setTasks(newTasks)
                        }}
                        className="h-9 rounded-xl bg-slate-50 border-slate-200 text-sm focus-visible:ring-indigo-500"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setTasks(tasks.filter((_, i) => i !== idx))}
                        disabled={tasks.length === 1}
                        className="h-9 w-9 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </form>
          </div>

          <div className="pt-4 border-t border-slate-100 mt-auto shrink-0">
            <Button
              type="submit"
              form="templateForm"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              Save Template
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* EXECUTE CHECKLIST MODAL */}
      <Dialog open={isExecuteOpen} onOpenChange={setIsExecuteOpen}>
        <DialogContent className="w-[90vw] max-w-[520px] bg-white p-6 rounded-2xl border-none shadow-2xl max-h-[90vh] flex flex-col">
          <DialogHeader className="shrink-0">
            <div className="flex items-center justify-between gap-2 pr-6">
              <DialogTitle className="text-xl font-bold text-slate-900">
                {executingTemplate?.title}
              </DialogTitle>
              <span className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-full shrink-0">
                {checkedExecutionCount} / {executingTasks.length}
              </span>
            </div>
            {executingTemplate?.description && (
              <DialogDescription className="text-xs text-slate-500">
                {executingTemplate.description}
              </DialogDescription>
            )}
          </DialogHeader>

          {/* Progress Bar */}
          {executingTasks.length > 0 && (
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1 shrink-0">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.round((checkedExecutionCount / executingTasks.length) * 100)}%` }}
              />
            </div>
          )}

          <form onSubmit={handleExecuteSubmit} className="space-y-5 mt-3 overflow-y-auto pr-1 flex-1">
            <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3 space-y-2.5">
              {executingTasks.map((task: string, idx: number) => {
                const isChecked = !!taskResponses[task]
                return (
                  <div
                    key={idx}
                    onClick={() => setTaskResponses({ ...taskResponses, [task]: !isChecked })}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                      isChecked
                        ? "bg-emerald-50/60 border-emerald-200"
                        : "bg-white border-slate-200/70 hover:border-indigo-300"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {}}
                      className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 mt-0.5 cursor-pointer shrink-0"
                    />
                    <span
                      className={`text-sm leading-snug select-none ${
                        isChecked ? "text-slate-400 line-through" : "text-slate-800 font-medium"
                      }`}
                    >
                      {task}
                    </span>
                  </div>
                )
              })}
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Completion Notes (Optional)
              </Label>
              <Textarea
                placeholder="Any issues or observations found during the check?"
                value={executionNotes}
                onChange={(e) => setExecutionNotes(e.target.value)}
                className="h-20 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-11 rounded-xl shadow-lg shadow-emerald-600/20 font-bold tracking-wide"
            >
              Submit Checklist Log
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}