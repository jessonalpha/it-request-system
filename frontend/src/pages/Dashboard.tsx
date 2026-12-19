import { useState, useEffect, useMemo } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Activity,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  ClipboardCheck,
  FileBarChart2,
  FolderKanban,
  ShieldAlert,
  Sparkles,
  Ticket,
  Timer,
  Users,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"

const PROP_BADGE_STYLES = [
  "bg-indigo-50 text-indigo-700 border-indigo-200/70",
  "bg-cyan-50 text-cyan-700 border-cyan-200/70",
  "bg-violet-50 text-violet-700 border-violet-200/70",
  "bg-teal-50 text-teal-700 border-teal-200/70",
  "bg-amber-50 text-amber-700 border-amber-200/70",
]

function getPropBadgeStyle(code: string): string {
  if (code === "GLOBAL") return "bg-slate-100 text-slate-600 border-slate-200/80"
  let hash = 0
  for (let i = 0; i < code.length; i++) hash = code.charCodeAt(i) + ((hash << 5) - hash)
  return PROP_BADGE_STYLES[Math.abs(hash) % PROP_BADGE_STYLES.length]
}

function formatINR(amount: number): string {
  return amount.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  })
}

function normalizeProjectStage(status?: string): "Scoping" | "Quoting" | "Approved" | "In Progress" | "Completed" {
  const s = (status || "").toLowerCase()
  if (s.includes("complete") || s.includes("done") || s.includes("closed")) return "Completed"
  if (s.includes("progress") || s.includes("execut") || s.includes("active")) return "In Progress"
  if (s.includes("approv")) return "Approved"
  if (s.includes("quot") || s.includes("review")) return "Quoting"
  return "Scoping"
}

function isLogFlagged(responsesRaw: unknown): boolean {
  try {
    const parsed = typeof responsesRaw === "string" ? JSON.parse(responsesRaw) : responsesRaw
    if (!parsed) return false
    const values = Array.isArray(parsed) ? parsed : Object.values(parsed)
    return values.some((v) => {
      if (v === false) return true
      if (typeof v === "string") {
        const lower = v.toLowerCase()
        return lower === "fail" || lower === "failed" || lower === "no" || lower === "issue" || lower === "flagged"
      }
      if (v && typeof v === "object") {
        const obj = v as Record<string, unknown>
        return obj.checked === false || obj.status === "Fail" || obj.status === "Flagged"
      }
      return false
    })
  } catch {
    return false
  }
}

export default function Dashboard() {
  const navigate = useNavigate()

  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"

  // --- Data State ---
  const [requests, setRequests] = useState<any[]>([])
  const [amcs, setAmcs] = useState<any[]>([])
  const [projects, setProjects] = useState<any[]>([])
  const [checklists, setChecklists] = useState<any[]>([])
  const [checklistLogs, setChecklistLogs] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])

  // --- Property Context State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(localStorage.getItem("activeProperty") || "All")

  // --- Interactive UI State ---
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null)

  const handleLogout = () => {
    localStorage.removeItem("token")
    localStorage.removeItem("role")
    localStorage.removeItem("activeProperty")
    window.location.href = "/login"
  }

  useEffect(() => {
    const token = localStorage.getItem("token")
    if (!token || token === "undefined") {
      window.location.href = "/login"
      return
    }

    const headers = { Authorization: `Bearer ${token}` }

    fetch("/api/my-properties", { headers })
      .then((res) => (res.ok ? res.json() : { properties: [], role: "User" }))
      .then((data) => {
        const props = Array.isArray(data.properties) ? data.properties : []
        setAllowedProperties(props)
        if (data.role !== "Super_Admin" && activeProperty === "All" && props.length > 0) {
          const defaultProp = props[0].id.toString()
          setActiveProperty(defaultProp)
          localStorage.setItem("activeProperty", defaultProp)
        }
      })
      .catch(() => {})

    fetch(`/api/users?propertyFilter=${activeProperty}`, { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]))

    const fetchRequests = async () => {
      try {
        const res = await fetch(`/api/requests?propertyFilter=${activeProperty}`, { headers })
        if (res.status === 401 || res.status === 403) return handleLogout()
        if (res.ok) {
          const data = await res.json()
          setRequests(Array.isArray(data) ? data : [])
        }
      } catch (err) {
        console.error("Failed to fetch requests:", err)
      }
    }

    const fetchProjects = async () => {
      try {
        const res = await fetch(`/api/projects?propertyFilter=${activeProperty}`, { headers })
        if (res.ok) {
          const data = await res.json()
          setProjects(Array.isArray(data) ? data : [])
        }
      } catch (err) {
        console.error("Failed to fetch projects:", err)
      }
    }

    const fetchAmcs = async () => {
      if (!isAdmin) return
      try {
        const res = await fetch(`/api/amcs?propertyFilter=${activeProperty}`, { headers })
        if (res.ok) {
          const data = await res.json()
          setAmcs(Array.isArray(data) ? data : [])
        }
      } catch (err) {
        console.error("Failed to fetch AMCs:", err)
      }
    }

    const fetchChecklists = async () => {
      try {
        const [tplRes, logRes] = await Promise.all([
          fetch(`/api/checklists?propertyFilter=${activeProperty}`, { headers }),
          fetch(`/api/checklists/logs?propertyFilter=${activeProperty}`, { headers }),
        ])
        if (tplRes.ok) {
          const tplData = await tplRes.json()
          setChecklists(Array.isArray(tplData) ? tplData : [])
        }
        if (logRes.ok) {
          const logData = await logRes.json()
          setChecklistLogs(Array.isArray(logData) ? logData : [])
        }
      } catch (err) {
        console.error("Failed to fetch checklists:", err)
      }
    }

    fetchRequests()
    fetchProjects()
    fetchAmcs()
    fetchChecklists()
  }, [isAdmin, activeProperty])

  const handleContextSwitch = (val: string) => {
    setActiveProperty(val)
    localStorage.setItem("activeProperty", val)
  }

  // --- Property Lookup Helpers ---
  const propertyCodeMap = useMemo(() => {
    const map: Record<string, string> = {}
    allowedProperties.forEach((p) => {
      map[p.id.toString()] = p.code
    })
    return map
  }, [allowedProperties])

  const getPropertyCodeById = (propId?: number | string | null, fallbackObj?: { code?: string } | null): string => {
    if (fallbackObj?.code) return fallbackObj.code
    if (propId !== null && propId !== undefined && propertyCodeMap[propId.toString()]) {
      return propertyCodeMap[propId.toString()]
    }
    return "GLOBAL"
  }

  const activePropertyLabel = useMemo(() => {
    if (activeProperty === "All") return "All Properties (Global)"
    const found = allowedProperties.find((p) => p.id.toString() === activeProperty)
    return found ? `${found.name} (${found.code})` : "Selected Property"
  }, [activeProperty, allowedProperties])

  // --- Client-side Scope Filtering ---
  const scopedProjects = useMemo(() => {
    if (activeProperty === "All") return projects
    return projects.filter((p) => p.propertyId?.toString() === activeProperty)
  }, [projects, activeProperty])

  const scopedAmcs = useMemo(() => {
    if (activeProperty === "All") return amcs
    return amcs.filter((c) => c.propertyId?.toString() === activeProperty)
  }, [amcs, activeProperty])

  const scopedChecklists = useMemo(() => {
    if (activeProperty === "All") return checklists
    return checklists.filter((t) => t.propertyId === null || t.propertyId?.toString() === activeProperty)
  }, [checklists, activeProperty])

  const scopedLogs = useMemo(() => {
    if (activeProperty === "All") return checklistLogs
    return checklistLogs.filter(
      (l) => l.template?.propertyId === null || l.template?.propertyId?.toString() === activeProperty
    )
  }, [checklistLogs, activeProperty])

  const countByPropertyCode = (items: any[], resolver: (item: any) => string) => {
    const counts: Record<string, number> = {}
    items.forEach((item) => {
      const code = resolver(item)
      counts[code] = (counts[code] || 0) + 1
    })
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
  }

  // --- 1. TICKETS ANALYTICS ---
  const totalReqs = requests.length
  const openList = useMemo(() => requests.filter((r) => (r.status || "Open") === "Open"), [requests])
  const progressList = useMemo(() => requests.filter((r) => r.status === "In Progress"), [requests])
  const resolvedList = useMemo(() => requests.filter((r) => r.status === "Resolved"), [requests])

  const openCount = openList.length
  const progressCount = progressList.length
  const resolvedCount = resolvedList.length
  const slaResolutionPct = totalReqs > 0 ? Math.round((resolvedCount / totalReqs) * 100) : 100

  const highPriorityCount = requests.filter((r) => r.priority === "High").length
  const medPriorityCount = requests.filter((r) => r.priority === "Medium").length
  const lowPriorityCount = requests.filter((r) => r.priority === "Low").length

  const ticketPropResolver = (r: any) => getPropertyCodeById(r.user?.propertyId, r.user?.property)

  const openByProp = useMemo(() => countByPropertyCode(openList, ticketPropResolver), [openList, propertyCodeMap])
  const progressByProp = useMemo(() => countByPropertyCode(progressList, ticketPropResolver), [progressList, propertyCodeMap])
  const resolvedByProp = useMemo(() => countByPropertyCode(resolvedList, ticketPropResolver), [resolvedList, propertyCodeMap])

  const sevenDayTrend = useMemo(() => {
    const days: { label: string; dateKey: string; count: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      days.push({
        label: d.toLocaleDateString("en-US", { weekday: "short" }),
        dateKey: d.toISOString().split("T")[0],
        count: 0,
      })
    }
    requests.forEach((r) => {
      if (!r.createdAt) return
      const key = new Date(r.createdAt).toISOString().split("T")[0]
      const match = days.find((d) => d.dateKey === key)
      if (match) match.count += 1
    })
    return days
  }, [requests])

  const maxTrendCount = Math.max(...sevenDayTrend.map((d) => d.count), 1)

  const categoryMix = useMemo(() => {
    const defs = [
      { name: "Hardware", color: "bg-blue-500" },
      { name: "Software", color: "bg-indigo-500" },
      { name: "Network", color: "bg-amber-500" },
      { name: "Access", color: "bg-emerald-500" },
    ]
    return defs.map((d) => {
      const count = requests.filter((r) => (r.category || "").toLowerCase().includes(d.name.toLowerCase())).length
      const pct = totalReqs > 0 ? Math.round((count / totalReqs) * 100) : 0
      return { ...d, count, pct }
    })
  }, [requests, totalReqs])

  const ticketCircumference = 2 * Math.PI * 42
  const openDash = totalReqs > 0 ? (openCount / totalReqs) * ticketCircumference : 0
  const progressDash = totalReqs > 0 ? (progressCount / totalReqs) * ticketCircumference : 0
  const resolvedDash = totalReqs > 0 ? (resolvedCount / totalReqs) * ticketCircumference : 0

  // --- 2. AMC & LICENSES ANALYTICS ---
  const activeAmcs = useMemo(() => scopedAmcs.filter((c) => c.status === "Active"), [scopedAmcs])
  const expiringAmcs = useMemo(() => scopedAmcs.filter((c) => c.status === "Expiring_Soon"), [scopedAmcs])
  const expiredAmcs = useMemo(() => scopedAmcs.filter((c) => c.status === "Expired"), [scopedAmcs])
  const criticalAmcs = useMemo(() => [...expiredAmcs, ...expiringAmcs], [expiredAmcs, expiringAmcs])

  const totalAmcValue = useMemo(
    () => scopedAmcs.reduce((sum, c) => sum + (Number(c.cost) || 0), 0),
    [scopedAmcs]
  )
  const atRiskAmcValue = useMemo(
    () => criticalAmcs.reduce((sum, c) => sum + (Number(c.cost) || 0), 0),
    [criticalAmcs]
  )
  const amcRiskPct = totalAmcValue > 0 ? Math.round((atRiskAmcValue / totalAmcValue) * 100) : 0

  const amcAlertsByProp = useMemo(
    () => countByPropertyCode(criticalAmcs, (c) => getPropertyCodeById(c.propertyId)),
    [criticalAmcs, propertyCodeMap]
  )

  // --- 3. PROJECTS PORTFOLIO ANALYTICS ---
  const projectStages = useMemo(() => {
    const order: Array<"Scoping" | "Quoting" | "Approved" | "In Progress" | "Completed"> = [
      "Scoping",
      "Quoting",
      "Approved",
      "In Progress",
      "Completed",
    ]
    return order.map((stage) => {
      const matched = scopedProjects.filter((p) => normalizeProjectStage(p.status) === stage)
      return { stage, count: matched.length }
    })
  }, [scopedProjects])

  const activeProjectsList = useMemo(
    () => scopedProjects.filter((p) => normalizeProjectStage(p.status) !== "Completed"),
    [scopedProjects]
  )
  const activeCapEx = useMemo(
    () => activeProjectsList.reduce((sum, p) => sum + (Number(p.budget) || 0), 0),
    [activeProjectsList]
  )
  const totalCapEx = useMemo(
    () => scopedProjects.reduce((sum, p) => sum + (Number(p.budget) || 0), 0),
    [scopedProjects]
  )
  const completedProjectsCount = scopedProjects.length - activeProjectsList.length
  const projectCompletionPct =
    scopedProjects.length > 0 ? Math.round((completedProjectsCount / scopedProjects.length) * 100) : 0

  const projectsByProp = useMemo(
    () => countByPropertyCode(scopedProjects, (p) => getPropertyCodeById(p.propertyId, p.property)),
    [scopedProjects, propertyCodeMap]
  )

  // --- 4. ROUTINE CHECKLISTS ANALYTICS ---
  const todayStr = new Date().toDateString()
  const todaysLogs = useMemo(
    () => scopedLogs.filter((l) => l.date && new Date(l.date).toDateString() === todayStr),
    [scopedLogs, todayStr]
  )
  const completedTodayIds = useMemo(() => new Set(todaysLogs.map((l) => l.templateId)), [todaysLogs])
  const completedTodayCount = completedTodayIds.size
  const pendingChecklistsCount = Math.max(scopedChecklists.length - completedTodayCount, 0)
  const flaggedTodayCount = useMemo(() => todaysLogs.filter((l) => isLogFlagged(l.responses)).length, [todaysLogs])

  const checklistCompliancePct =
    scopedChecklists.length > 0
      ? Math.min(100, Math.round((completedTodayCount / scopedChecklists.length) * 100))
      : 100

  const checklistCircumference = 2 * Math.PI * 42
  const checklistOffset = checklistCircumference - (checklistCompliancePct / 100) * checklistCircumference

  const checklistByProperty = useMemo(() => {
    return allowedProperties.map((prop) => {
      const propTemplates = checklists.filter(
        (t) => t.propertyId === null || t.propertyId?.toString() === prop.id.toString()
      )
      const propTodayDone = new Set(
        checklistLogs
          .filter(
            (l) =>
              l.date &&
              new Date(l.date).toDateString() === todayStr &&
              (l.template?.propertyId === null || l.template?.propertyId?.toString() === prop.id.toString())
          )
          .map((l) => l.templateId)
      ).size
      const pct = propTemplates.length > 0 ? Math.min(100, Math.round((propTodayDone / propTemplates.length) * 100)) : 100
      return { id: prop.id, code: prop.code, name: prop.name, done: propTodayDone, total: propTemplates.length, pct }
    })
  }, [allowedProperties, checklists, checklistLogs, todayStr])

  // --- 5. COMPOSITE OPERATIONS HEALTH SCORE (0 - 100) ---
  const opsHealthScore = useMemo(() => {
    const amcScore = scopedAmcs.length > 0 ? Math.round((activeAmcs.length / scopedAmcs.length) * 100) : 100
    const ticketScore = totalReqs > 0 ? Math.max(40, slaResolutionPct) : 100
    const score = isAdmin
      ? Math.round(ticketScore * 0.4 + amcScore * 0.35 + checklistCompliancePct * 0.25)
      : Math.round(ticketScore * 0.6 + checklistCompliancePct * 0.4)
    return Math.min(100, Math.max(0, score))
  }, [scopedAmcs.length, activeAmcs.length, totalReqs, slaResolutionPct, checklistCompliancePct, isAdmin])

  const healthCircumference = 2 * Math.PI * 32
  const healthOffset = healthCircumference - (opsHealthScore / 100) * healthCircumference

  // --- 6. PROPERTY HEALTH MATRIX ---
  const propertyHealthCards = useMemo(() => {
    return allowedProperties.map((prop) => {
      const pid = prop.id.toString()
      const propOpenTickets = requests.filter(
        (r) => r.user?.propertyId?.toString() === pid && (r.status || "Open") !== "Resolved"
      ).length
      const propActiveProjects = projects.filter(
        (p) => p.propertyId?.toString() === pid && normalizeProjectStage(p.status) !== "Completed"
      ).length
      const propAmcAlerts = amcs.filter(
        (c) => c.propertyId?.toString() === pid && (c.status === "Expired" || c.status === "Expiring_Soon")
      ).length
      const chkInfo = checklistByProperty.find((c) => c.id === prop.id)
      return {
        ...prop,
        openTickets: propOpenTickets,
        activeProjects: propActiveProjects,
        amcAlerts: propAmcAlerts,
        checklistPct: chkInfo?.pct ?? 100,
      }
    })
  }, [allowedProperties, requests, projects, amcs, checklistByProperty])

  return (
    <AppLayout
      activeProperty={activeProperty}
      allowedProperties={allowedProperties}
      onPropertyChange={handleContextSwitch}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* COMMAND HEADER */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Visual operations overview across{" "}
              <span className="font-semibold text-slate-700">{activePropertyLabel}</span>.
            </p>
          </div>
        </header>

        {/* OPERATIONS PULSE HERO BANNER */}
        <section className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-5 md:p-6 text-white shadow-lg shadow-slate-900/10 border border-slate-800 relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-60 h-60 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Left: Health Score Radial Ring + Context Summary */}
            <div className="flex items-center gap-4">
              <div className="relative w-20 h-20 shrink-0">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                  <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="7" />
                  <circle
                    cx="40"
                    cy="40"
                    r="32"
                    fill="none"
                    stroke={opsHealthScore >= 75 ? "#34d399" : opsHealthScore >= 50 ? "#fbbf24" : "#f87171"}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={healthCircumference}
                    strokeDashoffset={healthOffset}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold leading-none">{opsHealthScore}</span>
                  <span className="text-[9px] uppercase tracking-wider text-slate-300 mt-0.5">Health</span>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-300" />
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">Operations Pulse</span>
                </div>
                <p className="text-sm md:text-base font-semibold text-white mt-1">
                  {openCount + progressCount === 0
                    ? "All queues clear with zero active bottlenecks."
                    : `${openCount + progressCount} active ${openCount + progressCount === 1 ? "ticket" : "tickets"} & ${activeProjectsList.length} live ${activeProjectsList.length === 1 ? "project" : "projects"}`}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  Click any visual block below to drill down directly into its module.
                </p>
              </div>
            </div>

            {/* Right: 4 Executive KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 border-white/10 shrink-0">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">SLA Resolution</div>
                <div className="text-xl md:text-2xl font-bold text-emerald-400 mt-0.5">{slaResolutionPct}%</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Active CapEx</div>
                <div className="text-xl md:text-2xl font-bold text-white mt-0.5">{formatINR(activeCapEx)}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  {isAdmin ? "AMC At-Risk" : "Active Queue"}
                </div>
                <div className="text-xl md:text-2xl font-bold text-amber-300 mt-0.5">
                  {isAdmin ? formatINR(atRiskAmcValue) : openCount + progressCount}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Audit Compliance</div>
                <div className="text-xl md:text-2xl font-bold text-indigo-300 mt-0.5">{checklistCompliancePct}%</div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 VISUAL MODULE OVERVIEW CARDS (2x2 BENTO GRID) */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* MODULE 1: SUPPORT TICKETS OVERVIEW */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 md:p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
                  <Ticket className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 text-base">Support Tickets</h2>
                  <p className="text-xs text-slate-500">Queue distribution, 7-day velocity & category mix</p>
                </div>
              </div>
              <Link
                to="/tickets"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5"
              >
                Open Module <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Donut Ring + 3 Clickable Status Tiles */}
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div
                onClick={() => navigate("/tickets")}
                className="relative w-28 h-28 shrink-0 cursor-pointer group"
                title="View all tickets"
              >
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#f1f5f9" strokeWidth="10" />
                  {totalReqs > 0 && (
                    <>
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="10"
                        strokeDasharray={`${openDash} ${ticketCircumference}`}
                        strokeDashoffset={0}
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="#4f46e5"
                        strokeWidth="10"
                        strokeDasharray={`${progressDash} ${ticketCircumference}`}
                        strokeDashoffset={-openDash}
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="10"
                        strokeDasharray={`${resolvedDash} ${ticketCircumference}`}
                        strokeDashoffset={-(openDash + progressDash)}
                      />
                    </>
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                    {totalReqs}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Total</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 flex-1 w-full">
                {[
                  {
                    label: "Open",
                    count: openCount,
                    filter: "Open",
                    icon: CircleDashed,
                    accent: "text-amber-600 bg-amber-50/70 border-amber-200/70 hover:border-amber-300",
                    props: openByProp,
                  },
                  {
                    label: "In Progress",
                    count: progressCount,
                    filter: "In Progress",
                    icon: Timer,
                    accent: "text-indigo-600 bg-indigo-50/70 border-indigo-200/70 hover:border-indigo-300",
                    props: progressByProp,
                  },
                  {
                    label: "Resolved",
                    count: resolvedCount,
                    filter: "Resolved",
                    icon: CheckCircle2,
                    accent: "text-emerald-600 bg-emerald-50/70 border-emerald-200/70 hover:border-emerald-300",
                    props: resolvedByProp,
                  },
                ].map((tile) => (
                  <button
                    key={tile.label}
                    type="button"
                    onClick={() => navigate("/tickets", { state: { filter: tile.filter } })}
                    className={`p-3 rounded-xl border text-left transition-all hover:shadow-sm ${tile.accent}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <tile.icon className="w-3.5 h-3.5" />
                      <span className="text-lg font-bold text-slate-900">{tile.count}</span>
                    </div>
                    <div className="text-[11px] font-semibold text-slate-700 truncate">{tile.label}</div>
                    {tile.props.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {tile.props.slice(0, 2).map(([code, cnt]) => (
                          <span
                            key={code}
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${getPropBadgeStyle(code)}`}
                          >
                            {code}·{cnt}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* 7-Day Mini Velocity + Priority & Category Strip */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600">7-Day Intake Velocity</span>
                <div className="flex items-center gap-1.5 text-[10px] font-bold">
                  <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-100">
                    High: {highPriorityCount}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-100">
                    Med: {medPriorityCount}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                    Low: {lowPriorityCount}
                  </span>
                </div>
              </div>

              <div className="flex items-end gap-2 h-16 bg-slate-50/80 rounded-xl px-3 py-2 border border-slate-100">
                {sevenDayTrend.map((day, idx) => {
                  const pct = Math.max(Math.round((day.count / maxTrendCount) * 100), day.count > 0 ? 22 : 10)
                  const isHovered = hoveredDayIdx === idx
                  return (
                    <div
                      key={day.dateKey}
                      onMouseEnter={() => setHoveredDayIdx(idx)}
                      onMouseLeave={() => setHoveredDayIdx(null)}
                      className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                    >
                      <div className="w-full max-w-[24px] h-full flex items-end bg-slate-200/60 rounded overflow-hidden">
                        <div
                          style={{ height: `${pct}%` }}
                          className={`w-full rounded-t transition-all ${
                            day.count > 0 ? "bg-indigo-600" : "bg-slate-300/70"
                          }`}
                          title={`${day.label}: ${day.count}`}
                        />
                      </div>
                      <span className={`text-[10px] font-medium ${isHovered ? "text-indigo-700 font-bold" : "text-slate-400"}`}>
                        {isHovered ? day.count : day.label[0]}
                      </span>
                    </div>
                  )
                })}
              </div>

              {/* Segmented Category Share */}
              <div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex gap-0.5 mb-2">
                  {totalReqs === 0 ? (
                    <div className="w-full h-full bg-slate-200" />
                  ) : (
                    categoryMix.map(
                      (c) =>
                        c.count > 0 && (
                          <div
                            key={c.name}
                            style={{ width: `${c.pct}%` }}
                            className={`${c.color} h-full`}
                            title={`${c.name}: ${c.count}`}
                          />
                        )
                    )
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  {categoryMix.map((c) => (
                    <span key={c.name} className="inline-flex items-center gap-1.5 font-medium">
                      <span className={`w-2 h-2 rounded-full ${c.color}`} />
                      {c.name}: <strong className="text-slate-900">{c.count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* MODULE 2: AMC & LICENSES OVERVIEW (Admin/Super Admin) OR QUICK WORKSPACE (Standard Users) */}
          {isAdmin ? (
            <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 md:p-6 flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-red-50 text-red-600">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900 text-base">AMC & Licenses</h2>
                    <p className="text-xs text-slate-500">Contract health, renewal exposure & risk distribution</p>
                  </div>
                </div>
                <Link
                  to="/amc"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5"
                >
                  Open Module <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Segmented Contract Health Bar */}
              <div className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-600">Contract Portfolio Health</span>
                  <span className="font-bold text-slate-900">{scopedAmcs.length} Contracts</span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex gap-0.5">
                  {scopedAmcs.length === 0 ? (
                    <div className="w-full h-full bg-slate-200" />
                  ) : (
                    <>
                      {activeAmcs.length > 0 && (
                        <div
                          style={{ width: `${(activeAmcs.length / scopedAmcs.length) * 100}%` }}
                          className="bg-emerald-500 h-full"
                        />
                      )}
                      {expiringAmcs.length > 0 && (
                        <div
                          style={{ width: `${(expiringAmcs.length / scopedAmcs.length) * 100}%` }}
                          className="bg-amber-400 h-full"
                        />
                      )}
                      {expiredAmcs.length > 0 && (
                        <div
                          style={{ width: `${(expiredAmcs.length / scopedAmcs.length) * 100}%` }}
                          className="bg-red-500 h-full"
                        />
                      )}
                    </>
                  )}
                </div>

                {/* 3 Clickable AMC Status Blocks */}
                <div className="grid grid-cols-3 gap-3 pt-1">
                  {[
                    {
                      label: "Active",
                      count: activeAmcs.length,
                      style: "bg-emerald-50/70 border-emerald-200/70 text-emerald-700 hover:border-emerald-300",
                    },
                    {
                      label: "Expiring Soon",
                      count: expiringAmcs.length,
                      style: "bg-amber-50/70 border-amber-200/70 text-amber-700 hover:border-amber-300",
                    },
                    {
                      label: "Expired",
                      count: expiredAmcs.length,
                      style: "bg-red-50/70 border-red-200/70 text-red-700 hover:border-red-300",
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => navigate("/amc")}
                      className={`p-3.5 rounded-xl border text-left transition-all hover:shadow-sm ${item.style}`}
                    >
                      <div className="text-2xl font-bold text-slate-900">{item.count}</div>
                      <div className="text-[11px] font-semibold mt-0.5">{item.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Financial Exposure Meter + Property Alert Tags */}
              <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Total Annual Portfolio
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">{formatINR(totalAmcValue)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-red-500">
                      At-Risk / Renewal Exposure
                    </div>
                    <div className="text-lg font-bold text-red-600 mt-0.5">{formatINR(atRiskAmcValue)}</div>
                  </div>
                </div>

                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${amcRiskPct}%` }}
                    className="h-full bg-gradient-to-r from-amber-500 to-red-500 rounded-full transition-all"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-medium text-slate-500">Alert Concentration by Property:</span>
                  {amcAlertsByProp.length === 0 ? (
                    <span className="text-[11px] font-semibold text-emerald-600">Zero expiring contracts</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {amcAlertsByProp.map(([code, cnt]) => (
                        <span
                          key={code}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getPropBadgeStyle(code)}`}
                        >
                          {code} · {cnt} {cnt === 1 ? "alert" : "alerts"}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 md:p-6 flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900 text-base">Quick Workspace</h2>
                    <p className="text-xs text-slate-500">Direct shortcuts to SOPs, property info & contacts</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 flex-1">
                {[
                  { to: "/resources", label: "Resource Hub", desc: "SOPs & manuals", icon: BookOpen, tone: "bg-blue-50 text-blue-600" },
                  { to: "/hotels", label: "Hotel Details", desc: "Property directory", icon: Building2, tone: "bg-amber-50 text-amber-600" },
                  { to: "/contacts", label: "Staff Directory", desc: `${users.length} active staff`, icon: Users, tone: "bg-purple-50 text-purple-600" },
                  { to: "/checklists", label: "Routine Audits", desc: `${scopedChecklists.length} templates`, icon: ClipboardCheck, tone: "bg-emerald-50 text-emerald-600" },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="p-4 rounded-xl bg-slate-50/80 hover:bg-indigo-50/60 border border-slate-100 hover:border-indigo-200 transition-all flex flex-col justify-between group"
                  >
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${item.tone}`}>
                      <item.icon className="w-4 h-4" />
                    </div>
                    <div className="mt-3">
                      <div className="text-sm font-bold text-slate-900 group-hover:text-indigo-700">{item.label}</div>
                      <div className="text-xs text-slate-500">{item.desc}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* MODULE 3: PROJECTS PORTFOLIO FUNNEL */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 md:p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                  <FolderKanban className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 text-base">Projects Portfolio</h2>
                  <p className="text-xs text-slate-500">5-stage rollout pipeline & CapEx allocation</p>
                </div>
              </div>
              <Link
                to="/projects"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5"
              >
                Open Pipeline <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* 5-Stage Connected Pipeline Funnel */}
            <div className="grid grid-cols-5 gap-2">
              {projectStages.map((s, idx) => {
                const isDone = s.stage === "Completed"
                const isActiveStage = s.count > 0
                return (
                  <button
                    key={s.stage}
                    type="button"
                    onClick={() => navigate("/projects")}
                    className={`p-3 rounded-xl border text-center transition-all hover:shadow-sm ${
                      isDone && isActiveStage
                        ? "bg-emerald-50/70 border-emerald-200/80"
                        : isActiveStage
                        ? "bg-indigo-50/60 border-indigo-200/80"
                        : "bg-slate-50/70 border-slate-100"
                    }`}
                  >
                    <div className="text-[10px] font-bold text-slate-400 mb-1">0{idx + 1}</div>
                    <div className="text-xl font-bold text-slate-900">{s.count}</div>
                    <div className="text-[10px] font-semibold text-slate-600 truncate mt-0.5">{s.stage}</div>
                  </button>
                )
              })}
            </div>

            {/* CapEx Allocation & Property Tags */}
            <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Portfolio CapEx</div>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">{formatINR(totalCapEx)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Completion Rate</div>
                  <div className="text-lg font-bold text-emerald-600 mt-0.5">
                    {projectCompletionPct}%{" "}
                    <span className="text-xs font-medium text-slate-400">
                      ({completedProjectsCount}/{scopedProjects.length})
                    </span>
                  </div>
                </div>
              </div>

              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  style={{ width: `${projectCompletionPct}%` }}
                  className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-medium text-slate-500">Projects by Property:</span>
                {projectsByProp.length === 0 ? (
                  <span className="text-[11px] text-slate-400">No projects in this scope</span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {projectsByProp.map(([code, cnt]) => (
                      <span
                        key={code}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getPropBadgeStyle(code)}`}
                      >
                        {code} · {cnt}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* MODULE 4: ROUTINE CHECKLISTS COMPLIANCE */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 md:p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                  <ClipboardCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 text-base">Routine Checklists</h2>
                  <p className="text-xs text-slate-500">Daily audit compliance & per-property completion</p>
                </div>
              </div>
              <Link
                to="/checklists"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5"
              >
                Open Audits <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Radial Gauge + Status Tiles */}
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div
                onClick={() => navigate("/checklists")}
                className="relative w-28 h-28 shrink-0 cursor-pointer group"
                title="Open Routine Checklists"
              >
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#f1f5f9" strokeWidth="10" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke={checklistCompliancePct >= 80 ? "#10b981" : checklistCompliancePct >= 40 ? "#f59e0b" : "#ef4444"}
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={checklistCircumference}
                    strokeDashoffset={checklistOffset}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">
                    {checklistCompliancePct}%
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Today</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 flex-1 w-full">
                {[
                  {
                    label: "Done Today",
                    count: completedTodayCount,
                    style: "bg-emerald-50/70 border-emerald-200/70 text-emerald-700",
                  },
                  {
                    label: "Pending",
                    count: pendingChecklistsCount,
                    style: "bg-amber-50/70 border-amber-200/70 text-amber-700",
                  },
                  {
                    label: "Flagged",
                    count: flaggedTodayCount,
                    style: "bg-red-50/70 border-red-200/70 text-red-700",
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => navigate("/checklists")}
                    className={`p-3 rounded-xl border text-left transition-all hover:shadow-sm ${chip.style}`}
                  >
                    <div className="text-xl font-bold text-slate-900">{chip.count}</div>
                    <div className="text-[11px] font-semibold mt-0.5 truncate">{chip.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Per-Property Compliance Bars */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600">Property Audit Progress</span>
                <span className="text-slate-400">{scopedLogs.length} total logs</span>
              </div>

              {checklistByProperty.length === 0 ? (
                <p className="text-xs text-slate-400">No properties assigned.</p>
              ) : (
                <div className="space-y-2">
                  {checklistByProperty.slice(0, 3).map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 w-16 text-center ${getPropBadgeStyle(
                          item.code
                        )}`}
                      >
                        {item.code}
                      </span>
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${item.pct}%` }}
                          className="h-full bg-emerald-500 rounded-full transition-all"
                        />
                      </div>
                      <span className="text-xs font-bold text-slate-700 w-10 text-right">{item.pct}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* PROPERTY HEALTH MATRIX (Multi-Property Interactive Switcher Cards) */}
        {propertyHealthCards.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-indigo-600" />
                  Property Health Matrix
                </h2>
                <p className="text-xs text-slate-500">Click any property card to focus the Dashboard on that location</p>
              </div>
              {activeProperty !== "All" && userRole === "Super_Admin" && (
                <button
                  type="button"
                  onClick={() => handleContextSwitch("All")}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Reset to All Properties
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {propertyHealthCards.map((prop) => {
                const isSelected = activeProperty === prop.id.toString()
                return (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() =>
                      handleContextSwitch(
                        isSelected && userRole === "Super_Admin" ? "All" : prop.id.toString()
                      )
                    }
                    className={`p-4 rounded-2xl border text-left transition-all bg-white ${
                      isSelected
                        ? "border-indigo-500 ring-2 ring-indigo-500/20 shadow-md"
                        : "border-slate-200/70 hover:border-indigo-300 shadow-sm"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-sm truncate">{prop.name}</div>
                        <span
                          className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded border ${getPropBadgeStyle(
                            prop.code
                          )}`}
                        >
                          {prop.code}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2 py-1 rounded-lg ${
                          prop.openTickets === 0 && prop.amcAlerts === 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {prop.openTickets === 0 && prop.amcAlerts === 0 ? "Healthy" : "Attention"}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
                      <div>
                        <div className="text-sm font-bold text-slate-900">{prop.openTickets}</div>
                        <div className="text-[10px] font-medium text-slate-500">Active Tickets</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{prop.activeProjects}</div>
                        <div className="text-[10px] font-medium text-slate-500">Projects</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {isAdmin ? prop.amcAlerts : `${prop.checklistPct}%`}
                        </div>
                        <div className="text-[10px] font-medium text-slate-500">
                          {isAdmin ? "AMC Alerts" : "Audits"}
                        </div>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {/* COMPACT QUICK LAUNCH STRIP (Admin / Global Navigation) */}
        {isAdmin && (
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4">
            {[
              { to: "/resources", label: "Resource Hub", icon: BookOpen, tone: "bg-blue-50 text-blue-600" },
              { to: "/hotels", label: "Hotel Details", icon: Building2, tone: "bg-amber-50 text-amber-600" },
              { to: "/contacts", label: "Staff Directory", icon: Users, tone: "bg-purple-50 text-purple-600" },
              { to: "/reports", label: "Reports & Exports", icon: FileBarChart2, tone: "bg-emerald-50 text-emerald-600" },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between p-3.5 rounded-xl bg-white border border-slate-200/70 hover:border-indigo-300 shadow-xs transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${item.tone}`}>
                    <item.icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 group-hover:text-indigo-700">{item.label}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-500" />
              </Link>
            ))}
          </section>
        )}
      </div>
    </AppLayout>
  )
}