import { useState, useRef, useEffect } from "react"
import { useParams, Link, useNavigate } from "react-router-dom"
import {
  Sparkles,
  Paperclip,
  Send,
  X,
  FileText,
  Trash2,
  Edit,
  CheckCircle,
  TrendingDown,
  TrendingUp,
  Download,
  Check,
  RotateCcw,
  ArrowLeft,
  MessageSquare,
  FileSpreadsheet,
  Tag,
  User,
  Building2,
  Calendar,
  Wallet,
  Plus,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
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

import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import * as XLSX from "xlsx"

export default function ProjectDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [project, setProject] = useState<any>(null)
  const [activeTab, setActiveTab] = useState<"discussion" | "quotes">("discussion")

  const [users, setUsers] = useState<any[]>([])
  const [properties, setProperties] = useState<any[]>([])
  const [companyName, setCompanyName] = useState("IT NextGen")
  const [loading, setLoading] = useState(true)

  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"

  // --- User's Explicit Permissions ---
  const [myPermissions, setMyPermissions] = useState<Record<string, any>>({})

  // --- Edit Project State ---
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editTitle, setEditTitle] = useState("")
  const [editDescription, setEditDescription] = useState("")
  const [editPriority, setEditPriority] = useState("")
  const [editBudget, setEditBudget] = useState("")
  const [editTargetDate, setEditTargetDate] = useState("")
  const [editPropertyId, setEditPropertyId] = useState("Global")
  const [editTaggedUserIds, setEditTaggedUserIds] = useState<string[]>([])

  // --- Discussion State ---
  const [newMessage, setNewMessage] = useState("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const commentsEndRef = useRef<HTMLDivElement>(null)

  // --- Quotes State ---
  const [isQuoteOpen, setIsQuoteOpen] = useState(false)
  const [editQuoteId, setEditQuoteId] = useState<number | null>(null)
  const [quoteVendor, setQuoteVendor] = useState("")
  const [quoteAmount, setQuoteAmount] = useState("")
  const [quoteDesc, setQuoteDesc] = useState("")
  const [isRevised, setIsRevised] = useState("false")
  const [quoteFile, setQuoteFile] = useState<File | null>(null)
  const quoteFileRef = useRef<HTMLInputElement>(null)

  // --- Quote Comparison State ---
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false)
  const [comparisonData, setComparisonData] = useState<any>(null)
  const [isComparing, setIsComparing] = useState(false)
  const [compareDepth, setCompareDepth] = useState<"summary" | "full" | "audit">("full")
  const [customPrompt, setCustomPrompt] = useState("")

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

    // Fetch company name for PDF report exports
    fetch("/api/settings", { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.companyName) setCompanyName(data.companyName)
      })
      .catch(() => {})

    fetch("/api/users", { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]))

    fetch("/api/properties", { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setProperties(Array.isArray(data) ? data : []))
      .catch(() => setProperties([]))

    // Securely fetch permissions
    fetch("/api/users/me/permissions", { headers })
      .then((res) => (res.ok ? res.json() : { permissions: {} }))
      .then((data) => setMyPermissions(data.permissions || {}))
      .catch(() => setMyPermissions({}))

    const fetchProject = async () => {
      try {
        const response = await fetch(`/api/projects/${id}`, { headers })
        if (response.status === 401 || response.status === 403) return handleLogout()
        if (response.ok) {
          setProject(await response.json())
        } else {
          navigate("/projects")
        }
      } catch (error) {
        console.error("Failed to fetch project details:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchProject()
  }, [id, navigate])

  // Auto-scroll to bottom of comments
  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [project?.comments])

  const handleStatusChange = async (newStatus: string) => {
    try {
      const response = await fetch(`/api/projects/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ status: newStatus }),
      })
      if (response.ok) {
        setProject({
          ...project,
          status: newStatus,
          completedAt: newStatus === "Completed" ? new Date() : null,
        })
      }
    } catch (error) {
      console.error("Failed to update status:", error)
    }
  }

  const handleDelete = async () => {
    try {
      const response = await fetch(`/api/projects/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (response.ok) navigate("/projects")
    } catch (error) {
      alert("Network Error while deleting")
    }
  }

  const openEditModal = () => {
    setEditTitle(project.title || "")
    setEditDescription(project.description || "")
    setEditPriority(project.priority || "Medium")
    setEditBudget(project.budget ? project.budget.toString() : "")
    setEditTargetDate(
      project.targetDate ? new Date(project.targetDate).toISOString().split("T")[0] : ""
    )
    setEditPropertyId(project.propertyId ? project.propertyId.toString() : "Global")
    setEditTaggedUserIds(
      project.taggedUsers ? project.taggedUsers.map((tu: any) => tu.id.toString()) : []
    )
    setIsEditOpen(true)
  }

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await fetch(`/api/projects/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          title: editTitle,
          description: editDescription,
          priority: editPriority,
          budget: editBudget || null,
          targetDate: editTargetDate || null,
          propertyId: editPropertyId === "Global" ? null : editPropertyId,
          taggedUserIds: editTaggedUserIds,
        }),
      })
      if (response.ok) {
        const updatedProject = await response.json()
        setProject((prev: any) => ({
          ...prev,
          ...updatedProject,
          quotes: prev?.quotes || [],
          comments: prev?.comments || [],
        }))
        setIsEditOpen(false)
      } else {
        const err = await response.json().catch(() => ({}))
        alert(err.error || "Failed to update project.")
      }
    } catch (error) {
      alert("Network Error")
    }
  }

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim() && !selectedFile) return

    const formData = new FormData()
    formData.append("message", newMessage)
    if (selectedFile) formData.append("document", selectedFile)

    try {
      const response = await fetch(`/api/projects/${id}/comments`, {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData,
      })
      if (response.ok) {
        const comment = await response.json()
        setProject({ ...project, comments: [...(project.comments || []), comment] })
        setNewMessage("")
        setSelectedFile(null)
        if (fileInputRef.current) fileInputRef.current.value = ""
      }
    } catch (error) {
      console.error("Failed to post comment:", error)
    }
  }

  const openAddQuoteModal = () => {
    setEditQuoteId(null)
    setQuoteVendor("")
    setQuoteAmount("")
    setQuoteDesc("")
    setIsRevised("false")
    setQuoteFile(null)
    if (quoteFileRef.current) quoteFileRef.current.value = ""
    setIsQuoteOpen(true)
  }

  const openEditQuoteModal = (quote: any) => {
    setEditQuoteId(quote.id)
    setQuoteVendor(quote.vendorName || "")
    setQuoteAmount(quote.amount != null ? quote.amount.toString() : "")
    setQuoteDesc(quote.description || "")
    setIsRevised(quote.isRevised ? "true" : "false")
    setQuoteFile(null)
    if (quoteFileRef.current) quoteFileRef.current.value = ""
    setIsQuoteOpen(true)
  }

  const handleAddQuote = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData()
    formData.append("vendorName", quoteVendor)
    formData.append("amount", quoteAmount)
    formData.append("description", quoteDesc)
    formData.append("isRevised", isRevised)
    if (quoteFile) formData.append("document", quoteFile)

    try {
      const url = editQuoteId
        ? `/api/projects/${id}/quotes/${editQuoteId}`
        : `/api/projects/${id}/quotes`
      const method = editQuoteId ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData,
      })

      if (response.ok) {
        const quote = await response.json()
        const existingQuotes = project.quotes || []
        const updatedQuotes = editQuoteId
          ? existingQuotes
              .map((q: any) => (q.id === editQuoteId ? quote : q))
              .sort((a: any, b: any) => a.amount - b.amount)
          : [...existingQuotes, quote].sort((a: any, b: any) => a.amount - b.amount)

        setProject({ ...project, quotes: updatedQuotes })
        setIsQuoteOpen(false)
      } else {
        const err = await response.json().catch(() => ({}))
        alert(err.error || "Permission Denied or Failed to save quote.")
      }
    } catch (error) {
      alert("Failed to save quote")
    }
  }

  const handleDeleteQuote = async (quoteId: number) => {
    if (!window.confirm("Are you sure you want to delete this quote?")) return
    try {
      const response = await fetch(`/api/projects/${id}/quotes/${quoteId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (response.ok) {
        const updatedQuotes = (project.quotes || []).filter((q: any) => q.id !== quoteId)
        setProject({ ...project, quotes: updatedQuotes })
      } else {
        const err = await response.json().catch(() => ({}))
        alert(err.error || "Permission Denied.")
      }
    } catch (error) {
      alert("Network error deleting quote")
    }
  }

  const finalizeQuote = async (quoteId: number) => {
    try {
      const response = await fetch(`/api/projects/${id}/quotes/${quoteId}/finalize`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (response.ok) {
        const updatedQuotes = (project.quotes || []).map((q: any) => ({
          ...q,
          isFinalized: q.id === quoteId,
        }))
        setProject({ ...project, quotes: updatedQuotes, status: "Approved" })
      }
    } catch (error) {
      alert("Failed to finalize quote")
    }
  }

  const handleCompareQuotes = async () => {
    setIsComparing(true)
    try {
      const response = await fetch(`/api/projects/${id}/quotes/compare`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          depth: compareDepth,
          customPrompt: customPrompt.trim(),
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setComparisonData(data)
        setIsCompareModalOpen(true)
      } else {
        const err = await response.json().catch(() => ({}))
        alert(err.error || "Failed to compare quotations.")
      }
    } catch (error) {
      alert("Network error while trying to compare quotations.")
    } finally {
      setIsComparing(false)
    }
  }

  const exportComparisonToExcel = () => {
    if (!comparisonData) return
    const workbook = XLSX.utils.book_new()

    const commercialRows =
      comparisonData.vendors?.map((v: any) => ({
        Vendor: v.vendorName,
        "Total Price": v.totalQuoted,
        "Taxes / GST": v.taxes,
        "Delivery Timeline": v.deliveryTimeline,
        "Payment Terms": v.paymentTerms,
        "Warranty / SLA": v.warranty,
        "Key Advantages": (v.keyPros || []).join("; "),
        "Risks / Concerns": (v.keyCons || []).join("; "),
      })) || []
    const wsCommercial = XLSX.utils.json_to_sheet(commercialRows)
    XLSX.utils.book_append_sheet(workbook, wsCommercial, "Commercial Overview")

    if (comparisonData.itemizedMatrix && comparisonData.itemizedMatrix.length > 0) {
      const itemizedRows: any[] = []
      comparisonData.itemizedMatrix.forEach((item: any) => {
        const row: any = { "Item Description": item.itemDescription, Quantity: item.quantity }
        item.vendorPrices?.forEach((vp: any) => {
          row[`${vp.vendorName} Model`] = vp.brandModel || "-"
          row[`${vp.vendorName} Unit Rate`] = vp.unitPrice || "-"
          row[`${vp.vendorName} Total`] = vp.totalPrice || "-"
        })
        itemizedRows.push(row)
      })
      const wsItemized = XLSX.utils.json_to_sheet(itemizedRows)
      XLSX.utils.book_append_sheet(workbook, wsItemized, "Itemized Comparison")
    }
    XLSX.writeFile(workbook, `Quote_Comparison_${project?.projectNum || id}.xlsx`)
  }

  const exportComparisonToPdf = () => {
    if (!comparisonData) return
    const doc = new jsPDF("landscape")
    let currentY = 15

    doc.setFont("helvetica", "bold")
    doc.setFontSize(16)
    doc.text(
      `Quotation Comparison Report - ${project?.title || "Project"} (${project?.projectNum || ""})`,
      14,
      currentY
    )
    currentY += 8

    doc.setFont("helvetica", "normal")
    doc.setFontSize(10)
    doc.text(
      `Generated: ${new Date().toLocaleDateString()} | Recommended: ${
        comparisonData.recommendedVendor || "Under Evaluation"
      }`,
      14,
      currentY
    )
    currentY += 8

    const commercialHead = [["Vendor", "Total", "Taxes", "Delivery", "Payment Terms", "Warranty"]]
    const commercialBody =
      comparisonData.vendors?.map((v: any) => [
        v.vendorName,
        v.totalQuoted,
        v.taxes,
        v.deliveryTimeline,
        v.paymentTerms,
        v.warranty,
      ]) || []

    autoTable(doc, {
      startY: currentY,
      head: commercialHead,
      body: commercialBody,
      headStyles: { fillColor: [30, 58, 138] },
      styles: { fontSize: 8 },
    })
    currentY = (doc as any).lastAutoTable.finalY + 12

    if (comparisonData.itemizedMatrix && comparisonData.itemizedMatrix.length > 0) {
      if (currentY > 160) {
        doc.addPage()
        currentY = 15
      }

      doc.setFont("helvetica", "bold")
      doc.setFontSize(12)
      doc.text("Line-Item Breakdown", 14, currentY)
      currentY += 4

      const itemHead = ["Item / Specification", "Qty"]
      comparisonData.vendors?.forEach((v: any) =>
        itemHead.push(`${v.vendorName} (Model & Total)`)
      )

      const itemBody = comparisonData.itemizedMatrix.map((item: any) => {
        const row = [item.itemDescription, item.quantity]
        comparisonData.vendors?.forEach((v: any) => {
          const vp = item.vendorPrices?.find((p: any) => p.vendorName === v.vendorName)
          row.push(vp ? `${vp.brandModel || "-"} | ${vp.totalPrice || "-"}` : "Not Quoted")
        })
        return row
      })

      autoTable(doc, {
        startY: currentY,
        head: [itemHead],
        body: itemBody,
        headStyles: { fillColor: [15, 23, 42] },
        styles: { fontSize: 8 },
      })
    }
    doc.save(`Quote_Comparison_${project?.projectNum || id}.pdf`)
  }

  // --- User Name & Resigned / Removed Status Helpers ---
  const getDisplayName = (u: any) => {
    if (!u) return "Unknown User"
    if (u.firstName || u.lastName) return `${u.firstName || ""} ${u.lastName || ""}`.trim()
    const rawUsername = u.username ? u.username.split("__removed_")[0] : ""
    if (rawUsername) return rawUsername
    const cleanEmail = (u.email || "").split("__removed_")[0]
    return cleanEmail.split("@")[0] || "Unknown User"
  }

  const getTagHandle = (u: any) => {
    if (!u) return "unknown"
    if (u.username) return u.username.split("__removed_")[0]
    if (u.firstName) return u.firstName
    return (u.email || "").split("__removed_")[0].split("@")[0] || "unknown"
  }

  const getStatusSuffix = (u: any) => {
    if (!u || u.status === "Removed") return " (User Removed)"
    if (u.status === "Inactive") return " (Resigned)"
    return ""
  }

  const renderUserStatusBadge = (u: any, darkSurface = false) => {
    if (!u || u.status === "Removed") {
      return (
        <span
          className={`px-1.5 py-0.5 text-[9px] md:text-[10px] font-bold rounded border whitespace-nowrap ${
            darkSurface
              ? "bg-red-500/20 text-red-200 border-red-400/30"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          User Removed
        </span>
      )
    }
    if (u.status === "Inactive") {
      return (
        <span
          className={`px-1.5 py-0.5 text-[9px] md:text-[10px] font-bold rounded border whitespace-nowrap ${
            darkSurface
              ? "bg-amber-500/20 text-amber-200 border-amber-400/30"
              : "bg-amber-50 text-amber-700 border-amber-200"
          }`}
        >
          Resigned
        </span>
      )
    }
    return null
  }

  const exportProjectReport = () => {
    const doc = new jsPDF()
    const finalizedQuote = project.quotes?.find((q: any) => q.isFinalized)
    const propertyName = project.property?.name || "Global HQ"
    let currentY = 20

    doc.setFont("helvetica", "bold")
    doc.setFontSize(22)
    doc.setTextColor(40, 40, 40)
    doc.text(companyName.toUpperCase(), 105, currentY, { align: "center" })
    currentY += 10

    doc.setFontSize(16)
    doc.setTextColor(60, 60, 60)
    doc.text(`${project.title} Project Report`, 105, currentY, { align: "center" })
    currentY += 8

    doc.setFontSize(12)
    doc.setFont("helvetica", "normal")
    doc.text(propertyName, 105, currentY, { align: "center" })
    currentY += 15

    doc.setFont("helvetica", "bold")
    doc.setFontSize(10)
    doc.text(
      `SUBMITTED BY: ${getDisplayName(project.user).toUpperCase()}${getStatusSuffix(
        project.user
      ).toUpperCase()}`,
      14,
      currentY
    )
    doc.text(`DATE: ${new Date().toLocaleDateString()}`, 150, currentY)
    currentY += 15

    doc.setFontSize(14)
    doc.setTextColor(30, 58, 138)
    doc.text("1. Project Overview", 14, currentY)
    currentY += 8

    doc.setFontSize(11)
    doc.setTextColor(40, 40, 40)
    doc.setFont("helvetica", "normal")
    doc.text(`Project title: ${project.title}`, 14, currentY)
    currentY += 6
    doc.text(`Location: ${propertyName}`, 14, currentY)
    currentY += 6
    doc.text(`Project ID: ${project.projectNum}`, 14, currentY)
    currentY += 6

    doc.text("Scope:", 14, currentY)
    const splitScope = doc.splitTextToSize(project.description || "N/A", 160)
    doc.text(splitScope, 30, currentY)
    currentY += splitScope.length * 5 + 5

    doc.setFont("helvetica", "bold")
    doc.setFontSize(14)
    doc.setTextColor(30, 58, 138)
    doc.text("2. Commercial Summary", 14, currentY)
    currentY += 8

    doc.setFontSize(11)
    doc.setTextColor(40, 40, 40)
    doc.setFont("helvetica", "normal")

    doc.text(
      `Estimated Budget: ${
        project.budget
          ? project.budget.toLocaleString("en-IN", { style: "currency", currency: "INR" })
          : "N/A"
      }`,
      14,
      currentY
    )
    currentY += 6

    if (finalizedQuote) {
      doc.text(`Finalized vendor: ${finalizedQuote.vendorName}`, 14, currentY)
      currentY += 6
      doc.text(
        `Finalized quote value: ${finalizedQuote.amount.toLocaleString("en-IN", {
          style: "currency",
          currency: "INR",
        })} (inclusive of taxes)`,
        14,
        currentY
      )
      currentY += 6
      doc.text("Purchase order (PO) issued: _________", 14, currentY)
      currentY += 6

      if (project.budget) {
        const savings = project.budget - finalizedQuote.amount
        doc.text(
          `Budget Variance: ${savings >= 0 ? "+" : ""}${savings.toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
          })} (${savings >= 0 ? "Savings" : "Overrun"})`,
          14,
          currentY
        )
        currentY += 6
      }
    } else {
      doc.text("Finalized vendor: Pending Final Approval", 14, currentY)
      currentY += 6
    }
    currentY += 5

    doc.setFont("helvetica", "bold")
    doc.setFontSize(14)
    doc.setTextColor(30, 58, 138)
    doc.text("3. Implementation Timeline", 14, currentY)
    currentY += 8

    doc.setFontSize(11)
    doc.setTextColor(40, 40, 40)
    doc.setFont("helvetica", "normal")
    doc.text(`Work started: ${new Date(project.createdAt).toLocaleDateString()}`, 14, currentY)
    currentY += 6
    doc.text(
      `Work completed: ${
        project.completedAt ? new Date(project.completedAt).toLocaleDateString() : "Pending"
      }`,
      14,
      currentY
    )
    currentY += 10

    if (currentY > 230) {
      doc.addPage()
      currentY = 20
    }

    doc.setFont("helvetica", "bold")
    doc.setFontSize(14)
    doc.setTextColor(30, 58, 138)
    doc.text("4. Work Completed & Submitted Quotes", 14, currentY)
    currentY += 4

    autoTable(doc, {
      startY: currentY,
      head: [["Vendor", "Amount", "Revised", "Status"]],
      body:
        project.quotes?.map((q: any) => [
          q.vendorName,
          q.amount.toLocaleString("en-IN", { style: "currency", currency: "INR" }),
          q.isRevised ? "Yes" : "No",
          q.isFinalized ? "Selected" : "Rejected",
        ]) || [],
      headStyles: { fillColor: [30, 58, 138] },
      margin: { left: 14 },
    })
    currentY = (doc as any).lastAutoTable.finalY + 15

    if (currentY > 200) {
      doc.addPage()
      currentY = 20
    }

    doc.setFont("helvetica", "bold")
    doc.setFontSize(14)
    doc.setTextColor(30, 58, 138)
    doc.text("5. Remarks / Pending Items", 14, currentY)
    currentY += 12

    doc.setDrawColor(200, 200, 200)
    doc.line(14, currentY, 196, currentY)
    currentY += 10
    doc.line(14, currentY, 196, currentY)
    currentY += 10
    doc.line(14, currentY, 196, currentY)
    currentY += 20

    doc.setFont("helvetica", "bold")
    doc.setFontSize(14)
    doc.setTextColor(30, 58, 138)
    doc.text("6. Sign-Off", 14, currentY)
    currentY += 15

    doc.setFontSize(11)
    doc.setTextColor(40, 40, 40)

    doc.text("Date: ____________________", 14, currentY)
    currentY += 25

    doc.text("_________________________", 14, currentY)
    doc.text("_________________________", 80, currentY)
    doc.text("_________________________", 146, currentY)
    currentY += 6

    doc.setFont("helvetica", "bold")
    doc.text("IT Manager", 25, currentY)
    doc.text("General Manager", 90, currentY)
    doc.text("Corp. IT Manager", 155, currentY)

    doc.save(`Project_${project.projectNum}_Report.pdf`)
  }

  // --- Component Permission Checks ---
  const canAddQuote = isAdmin || !!myPermissions.add_quotes
  const canEditQuote = isAdmin || !!myPermissions.edit_quotes
  const canDeleteQuote = isAdmin || !!myPermissions.delete_quotes

  if (loading) {
    return (
      <AppLayout>
        <div className="max-w-6xl mx-auto py-16 text-center text-sm text-slate-400">
          Loading project details...
        </div>
      </AppLayout>
    )
  }

  if (!project) {
    return (
      <AppLayout>
        <div className="max-w-6xl mx-auto py-16 text-center text-sm text-slate-500">
          Project not found or access denied.
        </div>
      </AppLayout>
    )
  }

  const finalizedQuote = project.quotes?.find((q: any) => q.isFinalized)
  const budgetDelta =
    project.budget && finalizedQuote ? project.budget - finalizedQuote.amount : null
  const isCompleted = project.status === "Completed"
  const isOverdue =
    project.targetDate && new Date(project.targetDate) < new Date() && !isCompleted

  const pipeline = ["Scoping", "Quoting", "Approved", "Execution", "Completed"]
  const currentStageIndex = Math.max(pipeline.indexOf(project.status), 0)

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto space-y-6 pb-8">
        {/* TOP NAVIGATION & ACTIONS ROW */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Project Portfolio
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportProjectReport}
              className="h-9 bg-white text-slate-700 border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5 mr-1.5" />
              <span className="hidden sm:inline">Export Report</span>
              <span className="sm:hidden">Export</span>
            </Button>

            {isAdmin && !isCompleted && (
              <Button
                size="sm"
                onClick={() => handleStatusChange("Completed")}
                className="h-9 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm shadow-emerald-600/20"
              >
                <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                <span className="hidden sm:inline">Mark Completed</span>
                <span className="sm:hidden">Complete</span>
              </Button>
            )}

            {userRole === "Super_Admin" && isCompleted && (
              <Button
                size="sm"
                onClick={() => handleStatusChange("Execution")}
                className="h-9 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold shadow-sm"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                <span className="hidden sm:inline">Reopen Project</span>
                <span className="sm:hidden">Reopen</span>
              </Button>
            )}

            {isAdmin && (
              <>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={openEditModal}
                  className="h-9 w-9 bg-white text-slate-600 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50/50 border-slate-200 rounded-xl"
                  title="Edit project"
                >
                  <Edit className="w-4 h-4" />
                </Button>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 bg-white text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 rounded-xl"
                      title="Delete project"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="w-[90vw] max-w-[400px] bg-white rounded-2xl border-none shadow-2xl p-6">
                    <AlertDialogHeader>
                      <AlertDialogTitle className="text-lg font-bold text-slate-900">
                        Delete Project?
                      </AlertDialogTitle>
                      <AlertDialogDescription className="text-sm text-slate-500">
                        This action cannot be undone. All quotes and discussion updates for{" "}
                        <span className="font-semibold text-slate-700">{project.title}</span> will
                        be permanently deleted.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-4 gap-2">
                      <AlertDialogCancel className="rounded-xl border-slate-200">
                        Cancel
                      </AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-red-600 text-white hover:bg-red-700 rounded-xl"
                        onClick={handleDelete}
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
          </div>
        </div>

        {/* HERO PROJECT SUMMARY BANNER */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-5 md:p-6 text-white shadow-lg shadow-slate-900/10 border border-slate-800 relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-indigo-500/10 blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold uppercase tracking-wider bg-white/10 text-indigo-200 border border-white/10">
                  {project.projectNum}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-white/5 text-slate-200 border border-white/10">
                  <Building2 className="w-3 h-3 text-slate-400" />
                  {project.property?.name || "Global HQ"}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    project.priority === "High"
                      ? "bg-red-500/20 text-red-200 border-red-400/30"
                      : project.priority === "Medium"
                      ? "bg-amber-500/20 text-amber-200 border-amber-400/30"
                      : "bg-emerald-500/20 text-emerald-200 border-emerald-400/30"
                  }`}
                >
                  {project.priority} Priority
                </span>
              </div>

              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white leading-snug">
                {project.title}
              </h1>

              <div className="text-xs text-slate-300 flex items-center gap-1.5 flex-wrap">
                <span>Drafted by {getDisplayName(project.user)}</span>
                {renderUserStatusBadge(project.user, true)}
                <span className="text-slate-500">•</span>
                <span>Started {new Date(project.createdAt).toLocaleDateString()}</span>
              </div>
            </div>

            <div className="shrink-0">
              <span
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide border ${
                  isCompleted
                    ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/30"
                    : "bg-indigo-500/20 text-indigo-200 border-indigo-400/30"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isCompleted ? "bg-emerald-400" : "bg-indigo-400 animate-pulse"
                  }`}
                />
                {project.status}
              </span>
            </div>
          </div>
        </div>

        {/* STAGE PIPELINE CARD */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 p-5 md:p-6 overflow-x-auto [&::-webkit-scrollbar]:hidden">
          <div className="min-w-[520px] relative px-4">
            <div className="absolute left-4 right-4 top-3 h-1 bg-slate-200 rounded-full z-0" />
            <div
              className="absolute left-4 top-3 h-1 bg-indigo-600 rounded-full z-0 transition-all duration-500"
              style={{
                width: `calc((100% - 2rem) * ${currentStageIndex / (pipeline.length - 1)})`,
              }}
            />

            <div className="flex items-center justify-between relative z-10">
              {pipeline.map((stage, idx) => {
                const isPassed = idx <= currentStageIndex
                const isCurrent = idx === currentStageIndex
                return (
                  <div key={stage} className="flex flex-col items-center gap-2 bg-white px-2">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        isPassed
                          ? "bg-indigo-600 text-white ring-4 ring-indigo-100"
                          : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {isPassed ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                    </div>
                    <span
                      className={`text-[10px] md:text-[11px] uppercase tracking-wider font-bold ${
                        isCurrent
                          ? "text-indigo-700"
                          : isPassed
                          ? "text-slate-700"
                          : "text-slate-400"
                      }`}
                    >
                      {stage}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* 3-COLUMN COMMERCIAL & TIMELINE KPI CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          <Card className="border border-slate-200/70 shadow-sm rounded-2xl bg-white">
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Estimated Budget
                </p>
                <p className="text-xl md:text-2xl font-bold text-slate-900">
                  {project.budget
                    ? Number(project.budget).toLocaleString("en-IN", {
                        style: "currency",
                        currency: "INR",
                        maximumFractionDigits: 0,
                      })
                    : "TBD"}
                </p>
                <p className="text-xs text-slate-500 mt-1">Initial CapEx allocation</p>
              </div>
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                <Wallet className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card
            className={`border shadow-sm rounded-2xl bg-white ${
              isOverdue ? "border-red-200 bg-red-50/20" : "border-slate-200/70"
            }`}
          >
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Target Date
                </p>
                <p
                  className={`text-xl md:text-2xl font-bold ${
                    isOverdue ? "text-red-600" : "text-slate-900"
                  }`}
                >
                  {project.targetDate
                    ? new Date(project.targetDate).toLocaleDateString()
                    : "Unscheduled"}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {isOverdue
                    ? "Past target milestone"
                    : isCompleted && project.completedAt
                    ? `Completed ${new Date(project.completedAt).toLocaleDateString()}`
                    : "Planned delivery date"}
                </p>
              </div>
              <div
                className={`p-2.5 rounded-xl ${
                  isOverdue ? "bg-red-100 text-red-600" : "bg-blue-50 text-blue-600"
                }`}
              >
                <Calendar className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-slate-200/70 shadow-sm rounded-2xl bg-white">
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Budget Variance
                </p>
                {budgetDelta !== null ? (
                  <>
                    <div
                      className={`flex items-center gap-1.5 text-xl md:text-2xl font-bold ${
                        budgetDelta >= 0 ? "text-emerald-600" : "text-red-600"
                      }`}
                    >
                      {Math.abs(budgetDelta).toLocaleString("en-IN", {
                        style: "currency",
                        currency: "INR",
                        maximumFractionDigits: 0,
                      })}
                    </div>
                    <p
                      className={`text-xs font-semibold mt-1 ${
                        budgetDelta >= 0 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {budgetDelta >= 0 ? "Under budget (Savings)" : "Over budget (Overrun)"}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-lg md:text-xl font-semibold text-slate-400">
                      Pending Final Quote
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Finalize a quote to calculate delta
                    </p>
                  </>
                )}
              </div>
              <div
                className={`p-2.5 rounded-xl ${
                  budgetDelta === null
                    ? "bg-slate-100 text-slate-400"
                    : budgetDelta >= 0
                    ? "bg-emerald-50 text-emerald-600"
                    : "bg-red-50 text-red-600"
                }`}
              >
                {budgetDelta !== null && budgetDelta < 0 ? (
                  <TrendingUp className="w-5 h-5" />
                ) : (
                  <TrendingDown className="w-5 h-5" />
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* MAIN WORKSPACE CARD (TABS + CONTENT) */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
          {/* PILL TAB SWITCHER */}
          <div className="p-3 md:p-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl w-full sm:w-fit">
              <button
                onClick={() => setActiveTab("discussion")}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeTab === "discussion"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                Scope & Discussion
              </button>

              <button
                onClick={() => setActiveTab("quotes")}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeTab === "quotes"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileText className="w-4 h-4" />
                Quotes & Vendors ({project.quotes?.length || 0})
              </button>
            </div>
          </div>

          {/* TAB 1: SCOPE & DISCUSSION */}
          {activeTab === "discussion" && (
            <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
              <div className="flex-1 p-5 md:p-6 bg-white space-y-6">
                <div>
                  <h3 className="text-[11px] font-bold text-slate-400 mb-2.5 uppercase tracking-wider">
                    Project Scope
                  </h3>
                  <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50/70 p-4 rounded-xl border border-slate-100">
                    {project.description || "No scope details provided."}
                  </div>
                </div>

                {project.taggedUsers && project.taggedUsers.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <h3 className="text-[11px] font-bold text-slate-400 mb-3 uppercase tracking-wider flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-indigo-500" /> Stakeholders
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {project.taggedUsers.map((tu: any) => (
                        <span
                          key={tu.id}
                          className="bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1.5"
                        >
                          <User className="w-3 h-3" /> @{getTagHandle(tu)}
                          {renderUserStatusBadge(tu)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* DISCUSSION THREAD */}
              <div className="w-full lg:w-[440px] shrink-0 flex flex-col h-[500px] lg:h-[580px] bg-slate-50/40">
                <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/80 shrink-0 flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-2 text-slate-800">
                    <MessageSquare className="w-4 h-4 text-indigo-600" />
                    Discussion Thread
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {project.comments?.length || 0} updates
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {!project.comments || project.comments.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-2">
                      <MessageSquare className="w-8 h-8 opacity-20" />
                      <p className="text-xs">No updates yet. Start the thread below.</p>
                    </div>
                  ) : (
                    project.comments.map((comment: any) => {
                      const isMe =
                        comment.user?.email === localStorage.getItem("email") ||
                        comment.user?.id?.toString() === localStorage.getItem("userId")
                      return (
                        <div
                          key={comment.id}
                          className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                        >
                          <div className="text-[10px] font-semibold text-slate-400 mb-1 px-1 flex items-center gap-1.5 flex-wrap">
                            <span>{getDisplayName(comment.user)}</span>
                            {renderUserStatusBadge(comment.user)}
                            <span>
                              •{" "}
                              {new Date(comment.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>

                          <div
                            className={`px-3.5 py-2.5 rounded-2xl max-w-[85%] text-xs md:text-sm shadow-xs flex flex-col gap-2 ${
                              isMe
                                ? "bg-indigo-600 text-white rounded-tr-none"
                                : "bg-white border border-slate-200/80 text-slate-700 rounded-tl-none"
                            }`}
                          >
                            {comment.message && (
                              <span className="whitespace-pre-wrap leading-relaxed">
                                {comment.message}
                              </span>
                            )}

                            {comment.fileUrl && (
                              <a
                                href={`${comment.fileUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                                  isMe
                                    ? "bg-indigo-700 hover:bg-indigo-800 text-white"
                                    : "bg-slate-100 hover:bg-slate-200 text-indigo-700"
                                }`}
                              >
                                <FileText className="w-4 h-4 shrink-0" />
                                <span className="truncate max-w-[160px]">{comment.fileName}</span>
                              </a>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                  <div ref={commentsEndRef} />
                </div>

                <div className="p-3.5 bg-white border-t border-slate-100 shrink-0">
                  {selectedFile && (
                    <div className="flex items-center gap-2 mb-3 p-2 bg-indigo-50 border border-indigo-100 rounded-xl text-xs font-semibold text-indigo-700 w-full">
                      <FileText className="w-4 h-4 shrink-0" />
                      <span className="truncate flex-1">{selectedFile.name}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedFile(null)}
                        className="hover:bg-indigo-100 p-1 rounded-lg transition-colors shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <form onSubmit={handlePostComment} className="flex gap-2 relative">
                    <input
                      type="file"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={(e) =>
                        setSelectedFile(e.target.files ? e.target.files[0] : null)
                      }
                    />

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-[44px] w-[44px] shrink-0 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 border-slate-200 p-0 rounded-xl"
                      title="Attach file"
                    >
                      <Paperclip className="w-4 h-4" />
                    </Button>

                    <Textarea
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Type an update..."
                      className="min-h-[44px] h-[44px] max-h-[120px] resize-none text-sm py-3 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 pr-12"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault()
                          handlePostComment(e)
                        }
                      }}
                    />

                    <Button
                      type="submit"
                      disabled={!newMessage.trim() && !selectedFile}
                      className="absolute right-1 bottom-1 h-[36px] w-[36px] bg-indigo-600 hover:bg-indigo-700 text-white p-0 flex items-center justify-center rounded-lg transition-all disabled:opacity-50 disabled:bg-slate-300"
                    >
                      <Send className="w-4 h-4 ml-0.5" />
                    </Button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: QUOTES & VENDORS */}
          {activeTab === "quotes" && (
            <div className="p-4 md:p-6 bg-slate-50/40 min-h-[420px] space-y-6">
              {/* AI COMPARISON CONTROL PANEL */}
              <div className="bg-white p-4 md:p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      AI Quotation Comparison & PDF Reader
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Extracts line items, pricing, and business terms across all vendor PDF quotes.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canAddQuote && !isCompleted && (
                      <Button
                        onClick={openAddQuoteModal}
                        variant="outline"
                        className="border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs h-9 px-3.5 rounded-xl font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Quote
                      </Button>
                    )}

                    <Button
                      onClick={handleCompareQuotes}
                      disabled={isComparing || !project.quotes || project.quotes.length < 2}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-9 px-4 rounded-xl font-semibold shadow-sm shadow-indigo-600/20 shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                      {isComparing ? "Analyzing Quotations..." : "Run AI Comparison"}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
                  <div className="space-y-1.5">
                    <Label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                      Comparison Depth
                    </Label>
                    <Select
                      value={compareDepth}
                      onValueChange={(val: any) => setCompareDepth(val)}
                    >
                      <SelectTrigger className="h-9 bg-slate-50 border-slate-200 rounded-xl text-xs font-medium focus:ring-indigo-500">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                        <SelectItem value="summary">Commercial Summary (High-Level)</SelectItem>
                        <SelectItem value="full">Full Line-Item Matrix (All Items)</SelectItem>
                        <SelectItem value="audit">Deep Technical & Risk Audit</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-2 space-y-1.5">
                    <Label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                      Custom Audit Prompt / Instructions (Optional)
                    </Label>
                    <Input
                      placeholder="e.g., Verify if GST is extra, compare switch port capacity, highlight warranty differences..."
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      className="h-9 text-xs bg-slate-50 border-slate-200 rounded-xl focus-visible:ring-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* QUOTES GRID */}
              {!project.quotes || project.quotes.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 py-12 text-center">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-500">No vendor quotes submitted yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {project.quotes.map((quote: any) => (
                    <div
                      key={quote.id}
                      className={`p-5 rounded-2xl border transition-all flex flex-col ${
                        quote.isFinalized
                          ? "border-emerald-400 bg-emerald-50/60 shadow-md ring-2 ring-emerald-500/20"
                          : "border-slate-200/80 bg-white shadow-xs hover:shadow-md hover:border-indigo-200"
                      }`}
                    >
                      <div className="flex justify-between items-start gap-4 mb-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h4 className="text-base md:text-lg font-bold text-slate-900 truncate">
                              {quote.vendorName}
                            </h4>
                            {quote.isRevised && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 uppercase tracking-wider shrink-0">
                                Revised
                              </span>
                            )}
                          </div>
                          <p className="text-xs md:text-sm text-slate-500 line-clamp-2">
                            {quote.description || "No additional notes provided."}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <p
                            className={`text-xl md:text-2xl font-bold ${
                              quote.isFinalized ? "text-emerald-700" : "text-slate-900"
                            }`}
                          >
                            {Number(quote.amount).toLocaleString("en-IN", {
                              style: "currency",
                              currency: "INR",
                              maximumFractionDigits: 0,
                            })}
                          </p>
                          <div className="text-[10px] md:text-xs text-slate-400 mt-1 flex items-center justify-end gap-1.5 flex-wrap">
                            <span>By {getDisplayName(quote.uploadedBy)}</span>
                            {renderUserStatusBadge(quote.uploadedBy)}
                          </div>
                        </div>
                      </div>

                      {quote.isFinalized && (
                        <div className="mb-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white uppercase tracking-wider w-fit shadow-xs">
                          <CheckCircle className="w-3.5 h-3.5" /> Finalized Winner
                        </div>
                      )}

                      <div className="mt-auto pt-4 border-t border-slate-200/60 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                        {quote.fileUrl ? (
                          <a
                            href={`${quote.fileUrl}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center sm:justify-start gap-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors bg-indigo-50/70 sm:bg-transparent px-3 py-2 sm:p-0 rounded-xl"
                          >
                            <FileText className="w-4 h-4" /> View Quote PDF
                          </a>
                        ) : (
                          <div className="hidden sm:block" />
                        )}

                        <div className="flex flex-wrap items-center gap-2 justify-end">
                          {canEditQuote && !quote.isFinalized && !isCompleted && (
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => openEditQuoteModal(quote)}
                              className="h-8 w-8 text-indigo-600 hover:text-indigo-800 border-indigo-200 hover:bg-indigo-50 rounded-lg"
                              title="Edit quote"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </Button>
                          )}

                          {canDeleteQuote && !quote.isFinalized && !isCompleted && (
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => handleDeleteQuote(quote.id)}
                              className="h-8 w-8 text-red-600 hover:text-red-800 border-red-200 hover:bg-red-50 rounded-lg"
                              title="Delete quote"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}

                          {isAdmin && !quote.isFinalized && !isCompleted && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => finalizeQuote(quote.id)}
                              className="h-8 border-emerald-200 text-emerald-700 hover:bg-emerald-50 rounded-lg text-xs font-semibold"
                            >
                              Mark Final
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ADD / EDIT QUOTE MODAL */}
      <Dialog open={isQuoteOpen} onOpenChange={setIsQuoteOpen}>
        <DialogContent className="w-[90vw] max-w-[450px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-1">
            <DialogTitle className="text-xl font-bold text-slate-900">
              {editQuoteId ? "Edit Vendor Quote" : "Add Vendor Quote"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Upload vendor pricing and attach the quotation PDF for AI line-item comparison.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddQuote} className="space-y-4 mt-2 max-h-[70vh] overflow-y-auto pr-1">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Vendor Name *
              </Label>
              <Input
                required
                value={quoteVendor}
                onChange={(e) => setQuoteVendor(e.target.value)}
                className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Total Amount (₹) *
              </Label>
              <Input
                type="number"
                required
                value={quoteAmount}
                onChange={(e) => setQuoteAmount(e.target.value)}
                className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Details / Notes
              </Label>
              <Textarea
                value={quoteDesc}
                onChange={(e) => setQuoteDesc(e.target.value)}
                className="h-20 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Revised Quote?
                </Label>
                <Select value={isRevised} onValueChange={setIsRevised}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="false">No (Initial)</SelectItem>
                    <SelectItem value="true">Yes (Revised)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Attach PDF {editQuoteId && "(Optional)"}
                </Label>
                <input
                  type="file"
                  ref={quoteFileRef}
                  className="text-xs file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 w-full pt-1"
                  onChange={(e) => setQuoteFile(e.target.files ? e.target.files[0] : null)}
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full bg-indigo-600 text-white hover:bg-indigo-700 mt-2 h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              {editQuoteId ? "Update Quote" : "Upload Quote"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT PROJECT MODAL */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="w-[90vw] max-w-[460px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-1">
            <DialogTitle className="text-xl font-bold text-slate-900">Edit Project Scope</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Update the metadata, budget, stakeholders, or timeframe of this project.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-4 mt-2 max-h-[72vh] overflow-y-auto pr-1">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Title *
              </Label>
              <Input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Scope / Description *
              </Label>
              <Textarea
                required
                className="h-24 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Property / Hotel
                </Label>
                <Select value={editPropertyId} onValueChange={setEditPropertyId}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="Global">Global / Corporate</SelectItem>
                    {properties.map((p) => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Priority *
                </Label>
                <Select required value={editPriority} onValueChange={setEditPriority}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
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
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Est. Budget (₹)
                </Label>
                <Input
                  type="number"
                  value={editBudget}
                  onChange={(e) => setEditBudget(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Target Date
                </Label>
                <Input
                  type="date"
                  value={editTargetDate}
                  onChange={(e) => setEditTargetDate(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Modify Stakeholders
              </Label>
              <Select
                onValueChange={(val) => {
                  if (!editTaggedUserIds.includes(val)) {
                    setEditTaggedUserIds([...editTaggedUserIds, val])
                  }
                }}
              >
                <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                  <SelectValue placeholder="Add stakeholders..." />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id.toString()}>
                      {getDisplayName(u)} {u.username ? `(@${u.username})` : ""}{" "}
                      {u.property ? `(${u.property.code})` : "(Global)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {editTaggedUserIds.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {editTaggedUserIds.map((tagId) => {
                    const u =
                      users.find((x) => x.id.toString() === tagId) ||
                      project.taggedUsers?.find((x: any) => x.id.toString() === tagId)
                    return (
                      <span
                        key={tagId}
                        className="bg-indigo-50 text-indigo-700 text-xs px-2.5 py-1 rounded-lg flex items-center gap-1 border border-indigo-100 font-semibold"
                      >
                        @{getTagHandle(u)}
                        {u && renderUserStatusBadge(u)}
                        <X
                          className="w-3 h-3 ml-1 cursor-pointer hover:text-red-500"
                          onClick={() =>
                            setEditTaggedUserIds(editTaggedUserIds.filter((x) => x !== tagId))
                          }
                        />
                      </span>
                    )
                  })}
                </div>
              )}
            </div>

            <Button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white mt-2 h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              Save Changes
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* FULL AI QUOTATION COMPARISON & DOWNLOAD MODAL */}
      <Dialog open={isCompareModalOpen} onOpenChange={setIsCompareModalOpen}>
        <DialogContent className="w-[95vw] max-w-[1250px] bg-white p-5 md:p-6 rounded-2xl border-none shadow-2xl max-h-[92vh] flex flex-col">
          <DialogHeader className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4 pr-6">
            <div>
              <DialogTitle className="text-xl font-bold flex items-center gap-2 text-slate-900">
                <Sparkles className="w-5 h-5 text-amber-500" /> Quotation Comparison Matrix
              </DialogTitle>
              <DialogDescription className="text-xs md:text-sm mt-0.5 text-slate-500">
                AI extracted all line-items and contract terms from the uploaded vendor PDFs.
              </DialogDescription>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={exportComparisonToExcel}
                className="h-9 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-semibold rounded-xl"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" /> Download Excel (.xlsx)
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportComparisonToPdf}
                className="h-9 text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-semibold rounded-xl"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" /> Download PDF (.pdf)
              </Button>
            </div>
          </DialogHeader>

          {comparisonData && (
            <div className="flex-1 overflow-y-auto space-y-6 mt-4 pr-1">
              {comparisonData.recommendedVendor && (
                <div className="p-4 bg-indigo-50/80 border border-indigo-200 rounded-2xl text-xs md:text-sm text-indigo-950 flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-bold">Recommendation:</span>{" "}
                    {comparisonData.recommendedVendor}
                  </div>
                </div>
              )}

              <div className="border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs bg-white">
                <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 font-bold text-xs uppercase tracking-wider text-slate-700">
                  1. Commercial & Operational Terms
                </div>
                <div className="overflow-x-auto">
                  <Table className="min-w-[700px]">
                    <TableHeader className="bg-slate-50/50">
                      <TableRow>
                        <TableHead className="w-[180px] font-bold text-slate-700">
                          Terms / Parameter
                        </TableHead>
                        {comparisonData.vendors?.map((v: any, idx: number) => (
                          <TableHead
                            key={idx}
                            className="border-l border-slate-200 font-bold text-slate-900 min-w-[200px]"
                          >
                            <div>{v.vendorName}</div>
                            <div className="text-indigo-600 text-sm font-black mt-0.5">
                              {v.totalQuoted}
                            </div>
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody className="text-xs">
                      <TableRow>
                        <TableCell className="font-semibold text-slate-600 bg-slate-50/30">
                          Taxes / GST
                        </TableCell>
                        {comparisonData.vendors?.map((v: any, idx: number) => (
                          <TableCell key={idx} className="border-l border-slate-200">
                            {v.taxes || "-"}
                          </TableCell>
                        ))}
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold text-slate-600 bg-slate-50/30">
                          Delivery Lead Time
                        </TableCell>
                        {comparisonData.vendors?.map((v: any, idx: number) => (
                          <TableCell key={idx} className="border-l border-slate-200">
                            {v.deliveryTimeline || "-"}
                          </TableCell>
                        ))}
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold text-slate-600 bg-slate-50/30">
                          Payment Terms
                        </TableCell>
                        {comparisonData.vendors?.map((v: any, idx: number) => (
                          <TableCell key={idx} className="border-l border-slate-200">
                            {v.paymentTerms || "-"}
                          </TableCell>
                        ))}
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold text-slate-600 bg-slate-50/30">
                          Warranty & SLA
                        </TableCell>
                        {comparisonData.vendors?.map((v: any, idx: number) => (
                          <TableCell key={idx} className="border-l border-slate-200">
                            {v.warranty || "-"}
                          </TableCell>
                        ))}
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold text-emerald-700 bg-emerald-50/30 align-top">
                          Key Advantages
                        </TableCell>
                        {comparisonData.vendors?.map((v: any, idx: number) => (
                          <TableCell key={idx} className="border-l border-slate-200 align-top">
                            <ul className="list-disc list-inside space-y-1 text-slate-700">
                              {v.keyPros?.map((pro: string, i: number) => (
                                <li key={i}>{pro}</li>
                              ))}
                            </ul>
                          </TableCell>
                        ))}
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold text-red-700 bg-red-50/30 align-top">
                          Risks / Exclusions
                        </TableCell>
                        {comparisonData.vendors?.map((v: any, idx: number) => (
                          <TableCell key={idx} className="border-l border-slate-200 align-top">
                            <ul className="list-disc list-inside space-y-1 text-slate-700">
                              {v.keyCons?.map((con: string, i: number) => (
                                <li key={i}>{con}</li>
                              ))}
                            </ul>
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>

              {comparisonData.itemizedMatrix && comparisonData.itemizedMatrix.length > 0 && (
                <div className="border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs bg-white">
                  <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 font-bold text-xs uppercase tracking-wider text-slate-700">
                    2. Itemized Line-by-Line Breakdown
                  </div>
                  <div className="overflow-x-auto">
                    <Table className="min-w-[850px]">
                      <TableHeader className="bg-slate-50/50">
                        <TableRow>
                          <TableHead className="w-[280px] font-bold text-slate-700">
                            Item / Scope Description
                          </TableHead>
                          <TableHead className="w-[90px] font-bold text-slate-700">Qty</TableHead>
                          {comparisonData.vendors?.map((v: any, idx: number) => (
                            <TableHead
                              key={idx}
                              className="border-l border-slate-200 font-bold text-slate-900 min-w-[220px]"
                            >
                              {v.vendorName}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody className="text-xs">
                        {comparisonData.itemizedMatrix.map((item: any, rowIdx: number) => (
                          <TableRow key={rowIdx}>
                            <TableCell className="font-medium text-slate-800">
                              {item.itemDescription}
                            </TableCell>
                            <TableCell className="text-slate-500 font-semibold">
                              {item.quantity}
                            </TableCell>
                            {comparisonData.vendors?.map((v: any, vIdx: number) => {
                              const quoteDetail = item.vendorPrices?.find(
                                (vp: any) =>
                                  vp.vendorName.toLowerCase() === v.vendorName.toLowerCase()
                              )
                              return (
                                <TableCell key={vIdx} className="border-l border-slate-200">
                                  {quoteDetail ? (
                                    <div>
                                      <div className="font-bold text-slate-900">
                                        {quoteDetail.totalPrice}
                                      </div>
                                      <div className="text-[10px] text-slate-500">
                                        Unit: {quoteDetail.unitPrice}
                                      </div>
                                      {quoteDetail.brandModel && (
                                        <div className="text-[10px] text-indigo-600 font-medium truncate max-w-[200px]">
                                          Model: {quoteDetail.brandModel}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-slate-400 italic">Item Not Specified</span>
                                  )}
                                </TableCell>
                              )
                            })}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {comparisonData.observations && comparisonData.observations.length > 0 && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                  <h4 className="font-bold text-xs text-slate-700 uppercase tracking-wider mb-2">
                    Key Observations & Deviations
                  </h4>
                  <ul className="list-disc list-inside text-xs text-slate-600 space-y-1">
                    {comparisonData.observations.map((obs: string, idx: number) => (
                      <li key={idx}>{obs}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}