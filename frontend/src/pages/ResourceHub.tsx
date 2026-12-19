import React, { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import {
  Search,
  FileText,
  Download,
  Trash2,
  Upload,
  Eye,
  LayoutGrid,
  List,
  File,
  FileCode,
  FileSpreadsheet,
  FileArchive,
  Image as ImageIcon,
  Copy,
  Check,
  Plus,
  FolderOpen,
  ExternalLink,
  Building2,
  Globe,
  Pencil,
} from "lucide-react"
import AppLayout from "@/components/AppLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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
} from "@/components/ui/alert-dialog"

export default function ResourceHub() {
  const navigate = useNavigate()

  const [resources, setResources] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [activeCategory, setActiveCategory] = useState("All")
  const [scopeFilter, setScopeFilter] = useState<"All" | "Global" | "Property">("All")
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")

  const userRole = localStorage.getItem("role") || "User"
  const isAdmin = userRole === "Admin" || userRole === "Super_Admin"

  // --- Property Context Switcher State ---
  const [allowedProperties, setAllowedProperties] = useState<any[]>([])
  const [activeProperty, setActiveProperty] = useState(
    localStorage.getItem("activeProperty") || "All"
  )

  // --- Upload Modal State ---
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [category, setCategory] = useState("SOPs")
  const [propertyId, setPropertyId] = useState("Global")
  const [description, setDescription] = useState("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)

  // --- Edit Modal State ---
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [editTitle, setEditTitle] = useState("")
  const [editCategory, setEditCategory] = useState("SOPs")
  const [editPropertyId, setEditPropertyId] = useState("Global")
  const [editDescription, setEditDescription] = useState("")
  const [editFile, setEditFile] = useState<File | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)

  // --- Delete Confirmation State ---
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null)

  // --- Preview Modal State ---
  const [previewResource, setPreviewResource] = useState<any | null>(null)
  const [copiedId, setCopiedId] = useState<number | null>(null)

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

    const loadResources = async () => {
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

        const response = await fetch(`/api/resources?propertyFilter=${activeProperty}`, { headers })
        if (response.status === 401 || response.status === 403) return handleLogout()
        if (response.ok) {
          const data = await response.json()
          setResources(Array.isArray(data) ? data : [])
        }
      } catch (error) {
        console.error("Failed to fetch resources:", error)
      } finally {
        setLoading(false)
      }
    }

    loadResources()
  }, [navigate, activeProperty])

  const handleContextSwitch = (val: string) => {
    setActiveProperty(val)
    localStorage.setItem("activeProperty", val)
    window.location.reload()
  }

  const openUploadModal = () => {
    setTitle("")
    setDescription("")
    setCategory("SOPs")
    setSelectedFile(null)
    setPropertyId(
      userRole === "Super_Admin" && activeProperty === "All"
        ? "Global"
        : activeProperty && activeProperty !== "All"
        ? activeProperty
        : allowedProperties.length > 0
        ? allowedProperties[0].id.toString()
        : "Global"
    )
    setIsUploadOpen(true)
  }

  const openEditModal = (res: any) => {
    setEditId(res.id)
    setEditTitle(res.title || "")
    setEditCategory(res.category || "SOPs")
    setEditPropertyId(res.propertyId ? res.propertyId.toString() : "Global")
    setEditDescription(res.description || "")
    setEditFile(null)
    setIsEditOpen(true)
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title || !selectedFile) return alert("Please provide a title and select a file!")

    const formData = new FormData()
    formData.append("title", title)
    formData.append("category", category)
    formData.append("propertyId", propertyId)
    formData.append("description", description)
    formData.append("file", selectedFile)

    setUploading(true)
    try {
      const response = await fetch("/api/resources", {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData,
      })

      if (response.ok) {
        const newRes = await response.json()
        setResources([newRes, ...resources])
        setIsUploadOpen(false)
        setTitle("")
        setDescription("")
        setSelectedFile(null)
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`Failed to upload resource: ${err.message || err.error || response.statusText}`)
      }
    } catch {
      alert("Network Error: Could not connect to the server.")
    } finally {
      setUploading(false)
    }
  }

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editId || !editTitle) return alert("Title is required!")

    const formData = new FormData()
    formData.append("title", editTitle)
    formData.append("category", editCategory)
    formData.append("propertyId", editPropertyId)
    formData.append("description", editDescription)
    if (editFile) {
      formData.append("file", editFile)
    }

    setSavingEdit(true)
    try {
      const response = await fetch(`/api/resources/${editId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData,
      })

      if (response.ok) {
        const updatedRes = await response.json()
        setResources(resources.map((r: any) => (r.id === editId ? updatedRes : r)))
        if (previewResource?.id === editId) {
          setPreviewResource(updatedRes)
        }
        setIsEditOpen(false)
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`Failed to update resource: ${err.message || err.error || response.statusText}`)
      }
    } catch {
      alert("Network Error: Could not connect to the server.")
    } finally {
      setSavingEdit(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const targetId = deleteTarget.id

    try {
      const response = await fetch(`/api/resources/${targetId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      if (response.ok) {
        setResources(resources.filter((r: any) => r.id !== targetId))
        if (previewResource?.id === targetId) setPreviewResource(null)
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`Failed to delete resource: ${err.message || err.error || response.statusText}`)
      }
    } catch {
      alert("Failed to delete resource.")
    } finally {
      setDeleteTarget(null)
    }
  }

  const handleDownload = async (fileUrl: string, fileName: string) => {
    try {
      const response = await fetch(fileUrl)
      if (!response.ok) throw new Error("Download failed")
      const blob = await response.blob()
      const blobUrl = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = blobUrl
      link.download = fileName || "download"
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(blobUrl)
    } catch (error) {
      console.error("Download error:", error)
      const link = document.createElement("a")
      link.href = fileUrl
      link.download = fileName || "download"
      document.body.appendChild(link)
      link.click()
      link.remove()
    }
  }

  const copyToClipboard = (url: string, id: number) => {
    const fullUrl = `${window.location.origin}${url}`
    navigator.clipboard.writeText(fullUrl)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const getPreviewType = (fileUrl: string): "image" | "pdf" | "other" => {
    if (!fileUrl) return "other"
    const ext = fileUrl.split(".").pop()?.toLowerCase() || ""
    if (["jpg", "jpeg", "png", "webp", "gif", "svg"].includes(ext)) return "image"
    if (ext === "pdf") return "pdf"
    return "other"
  }

  const getFileIcon = (fileUrl: string) => {
    if (!fileUrl) return { icon: File, color: "bg-slate-100 text-slate-600 border-slate-200" }
    const ext = fileUrl.split(".").pop()?.toLowerCase()
    if (["pdf"].includes(ext || "")) {
      return { icon: FileText, color: "bg-red-50 text-red-600 border-red-100" }
    }
    if (["jpg", "jpeg", "png", "webp", "gif", "svg"].includes(ext || "")) {
      return { icon: ImageIcon, color: "bg-indigo-50 text-indigo-600 border-indigo-100" }
    }
    if (["zip", "rar", "7z", "tar"].includes(ext || "")) {
      return { icon: FileArchive, color: "bg-amber-50 text-amber-600 border-amber-100" }
    }
    if (["xls", "xlsx", "csv"].includes(ext || "")) {
      return { icon: FileSpreadsheet, color: "bg-emerald-50 text-emerald-600 border-emerald-100" }
    }
    if (["js", "ts", "json", "html", "css"].includes(ext || "")) {
      return { icon: FileCode, color: "bg-blue-50 text-blue-600 border-blue-100" }
    }
    return { icon: File, color: "bg-slate-100 text-slate-600 border-slate-200" }
  }

  const categories = ["All", "SOPs", "Brand_Assets", "Manual", "Guide", "Software", "Forms"]

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return resources.filter((r: any) => {
      const isGlobal = !r.property && !r.propertyId
      const matchesScope =
        scopeFilter === "All" ||
        (scopeFilter === "Global" && isGlobal) ||
        (scopeFilter === "Property" && !isGlobal)
      const matchesCategory = activeCategory === "All" || r.category === activeCategory
      const matchesSearch =
        !q ||
        (r.title && r.title.toLowerCase().includes(q)) ||
        (r.fileName && r.fileName.toLowerCase().includes(q)) ||
        (r.description && r.description.toLowerCase().includes(q))
      return matchesScope && matchesCategory && matchesSearch
    })
  }, [resources, scopeFilter, activeCategory, searchQuery])

  const canUpload = isAdmin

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
              Resource Hub
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Access global corporate assets, brand kits, technical manuals, and property-specific SOPs.
            </p>
          </div>

          {canUpload && (
            <Button
              onClick={openUploadModal}
              className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-4 rounded-xl shadow-md shadow-indigo-600/20 font-semibold w-full sm:w-auto"
            >
              <Upload className="w-4 h-4 mr-2" /> Upload Resource
            </Button>
          )}
        </header>

        {/* SEARCH, SCOPE, CATEGORY PILLS & VIEW TOGGLE TOOLBAR */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative w-full md:max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search title, filename, or description..."
                className="pl-10 h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 w-full"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
              <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                {(["All", "Global", "Property"] as const).map((scope) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => setScopeFilter(scope)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      scopeFilter === scope
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {scope}
                  </button>
                ))}
              </div>

              <span className="text-xs font-semibold text-slate-500">
                {filteredResources.length} {filteredResources.length === 1 ? "file" : "files"}
              </span>

              <div className="flex bg-slate-100 p-1 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`p-2 rounded-lg transition-all ${
                    viewMode === "grid"
                      ? "bg-white text-indigo-600 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                  title="Grid View"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`p-2 rounded-lg transition-all ${
                    viewMode === "list"
                      ? "bg-white text-indigo-600 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                  title="List View"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex overflow-x-auto whitespace-nowrap gap-2 pt-2 border-t border-slate-100 [&::-webkit-scrollbar]:hidden">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  activeCategory === cat
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/20"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/70"
                }`}
              >
                {cat === "All" ? "All Categories" : cat.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>

        {/* CONTENT AREA: GRID OR LIST */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/70 py-16 text-center text-slate-400 text-sm">
            Loading media library...
          </div>
        ) : filteredResources.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
            <FolderOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-800">No resources found</h3>
            <p className="text-sm text-slate-500 mt-1">
              Try adjusting your search or filter criteria
              {canUpload ? ", or upload a new file." : "."}
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredResources.map((res: any) => {
              const { icon: FileTypeIcon, color } = getFileIcon(res.fileUrl)
              const previewType = getPreviewType(res.fileUrl)
              const categoryLabel = (res.category || "Other").replace(/_/g, " ")

              return (
                <Card
                  key={res.id}
                  onClick={() => setPreviewResource(res)}
                  className="cursor-pointer border border-slate-200/70 hover:border-indigo-300 transition-all rounded-2xl bg-white shadow-sm hover:shadow-lg group relative overflow-hidden flex flex-col justify-between"
                >
                  {/* THUMBNAIL AREA */}
                  <div className="h-36 w-full bg-slate-100/80 border-b border-slate-100 flex items-center justify-center overflow-hidden relative">
                    {previewType === "image" ? (
                      <img
                        src={res.fileUrl}
                        alt={res.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div
                        className={`p-4 rounded-2xl border ${color} shadow-xs group-hover:scale-110 transition-transform duration-300`}
                      >
                        <FileTypeIcon className="w-8 h-8" />
                      </div>
                    )}

                    {/* SCOPE BADGE */}
                    <span
                      className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase backdrop-blur-sm shadow-sm flex items-center gap-1 ${
                        res.property ? "bg-indigo-600/90 text-white" : "bg-slate-900/80 text-white"
                      }`}
                    >
                      {res.property ? (
                        <Building2 className="w-3 h-3" />
                      ) : (
                        <Globe className="w-3 h-3" />
                      )}
                      {res.property ? res.property.code : "Global"}
                    </span>

                    {/* CATEGORY BADGE */}
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase bg-white/90 backdrop-blur-sm text-slate-700 shadow-sm">
                      {categoryLabel}
                    </span>
                  </div>

                  <CardContent className="p-4 flex flex-col justify-between flex-1">
                    <div>
                      <h3 className="font-bold text-slate-900 text-base mb-1 group-hover:text-indigo-600 transition-colors line-clamp-1">
                        {res.title}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2 mb-4">
                        {res.description || res.fileName}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex justify-between items-center text-[11px] text-slate-400">
                      <span>{new Date(res.createdAt).toLocaleDateString()}</span>
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleDownload(res.fileUrl, res.fileName)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Download"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewResource(res)}
                          className="font-semibold text-indigo-600 hover:underline inline-flex items-center"
                        >
                          Preview <Eye className="w-3 h-3 ml-1" />
                        </button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
            <div className="overflow-x-auto w-full">
              <Table className="min-w-[780px] w-full">
                <TableHeader>
                  <TableRow className="border-b border-slate-100 bg-slate-50/50 hover:bg-slate-50/50">
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Title
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Scope
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Category
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      File Name
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                      Date Added
                    </TableHead>
                    <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredResources.map((res: any) => {
                    const { icon: FileTypeIcon, color } = getFileIcon(res.fileUrl)
                    const categoryLabel = (res.category || "Other").replace(/_/g, " ")

                    return (
                      <TableRow
                        key={res.id}
                        onClick={() => setPreviewResource(res)}
                        className="border-b border-slate-50 hover:bg-slate-50/85 transition-colors cursor-pointer group"
                      >
                        <TableCell className="px-5 py-3.5 font-semibold text-slate-900 text-sm">
                          <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-xl border ${color} shrink-0`}>
                              <FileTypeIcon className="w-4 h-4" />
                            </div>
                            <span className="group-hover:text-indigo-600 transition-colors truncate max-w-[220px]">
                              {res.title}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="px-5 py-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 border ${
                              res.property
                                ? "bg-indigo-50 text-indigo-700 border-indigo-100"
                                : "bg-slate-100 text-slate-700 border-slate-200/80"
                            }`}
                          >
                            {res.property ? res.property.code : "Global"}
                          </span>
                        </TableCell>
                        <TableCell className="px-5 py-3.5">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-600">
                            {categoryLabel}
                          </span>
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-xs text-slate-500 truncate max-w-[200px]">
                          {res.fileName}
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {new Date(res.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-right">
                          <div
                            className="flex justify-end gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleDownload(res.fileUrl, res.fileName)}
                              className="p-2 hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors"
                              title="Download Resource"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(res)}
                                  className="p-2 hover:bg-amber-50 text-slate-400 hover:text-amber-600 rounded-lg transition-colors"
                                  title="Edit Resource"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(res)}
                                  className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                                  title="Delete Resource"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* LIVE MEDIA PREVIEW & DETAIL MODAL */}
      <Dialog open={!!previewResource} onOpenChange={(open) => !open && setPreviewResource(null)}>
        <DialogContent className="w-[95vw] max-w-[760px] max-h-[90vh] overflow-y-auto bg-white p-6 md:p-7 rounded-2xl border-none shadow-2xl">
          {previewResource && (
            <div className="space-y-5">
              <div className="flex justify-between items-start pr-6">
                <div className="flex items-center gap-3.5">
                  <div
                    className={`p-3 rounded-2xl border ${
                      getFileIcon(previewResource.fileUrl).color
                    }`}
                  >
                    {React.createElement(getFileIcon(previewResource.fileUrl).icon, {
                      className: "w-6 h-6",
                    })}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                        {(previewResource.category || "Other").replace(/_/g, " ")}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                        {previewResource.property
                          ? `${previewResource.property.name} (${previewResource.property.code})`
                          : "Global / All Properties"}
                      </span>
                    </div>
                    <DialogHeader>
                      <DialogTitle className="text-xl font-bold text-slate-900 mt-1 text-left">
                        {previewResource.title}
                      </DialogTitle>
                    </DialogHeader>
                  </div>
                </div>
              </div>

              {/* LIVE EMBEDDED MEDIA VIEWER */}
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-900/5 flex items-center justify-center">
                {getPreviewType(previewResource.fileUrl) === "image" ? (
                  <img
                    src={previewResource.fileUrl}
                    alt={previewResource.title}
                    className="max-h-[55vh] w-auto object-contain mx-auto p-2"
                  />
                ) : getPreviewType(previewResource.fileUrl) === "pdf" ? (
                  <iframe
                    src={previewResource.fileUrl}
                    title={previewResource.title}
                    className="w-full h-[58vh] bg-white border-0"
                  />
                ) : (
                  <div className="py-12 px-6 text-center">
                    {React.createElement(getFileIcon(previewResource.fileUrl).icon, {
                      className: "w-12 h-12 text-slate-400 mx-auto mb-3",
                    })}
                    <p className="text-sm font-semibold text-slate-700">
                      {previewResource.fileName}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Live browser preview is not available for this file format. Click Download
                      below to open it locally.
                    </p>
                  </div>
                )}
              </div>

              {previewResource.description && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-slate-600 text-sm">
                  {previewResource.description}
                </div>
              )}

              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                <div>
                  <span className="text-slate-400 font-medium mr-2">File Name:</span>
                  <span className="font-semibold text-slate-800 break-all">
                    {previewResource.fileName}
                  </span>
                </div>
                <div className="sm:text-right">
                  <span className="text-slate-400 font-medium mr-2">Added On:</span>
                  <span className="font-semibold text-slate-800">
                    {new Date(previewResource.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-2.5 pt-1">
                <Button
                  type="button"
                  onClick={() =>
                    handleDownload(previewResource.fileUrl, previewResource.fileName)
                  }
                  className="flex-1 min-w-[140px] bg-indigo-600 hover:bg-indigo-700 text-white h-10 rounded-xl font-semibold shadow-sm shadow-indigo-600/20"
                >
                  <Download className="w-4 h-4 mr-2" /> Download
                </Button>

                <a href={previewResource.fileUrl} target="_blank" rel="noopener noreferrer">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-xl border-slate-200 text-slate-700 font-semibold"
                  >
                    <ExternalLink className="w-4 h-4 mr-2" /> Open Tab
                  </Button>
                </a>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => copyToClipboard(previewResource.fileUrl, previewResource.id)}
                  className="h-10 rounded-xl border-slate-200 text-slate-700 font-semibold"
                >
                  {copiedId === previewResource.id ? (
                    <Check className="w-4 h-4 mr-2 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4 mr-2" />
                  )}
                  {copiedId === previewResource.id ? "Copied!" : "Copy Link"}
                </Button>

                {isAdmin && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openEditModal(previewResource)}
                      className="h-10 w-10 p-0 rounded-xl border-slate-200 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50"
                      title="Edit Resource"
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setDeleteTarget(previewResource)}
                      className="h-10 w-10 p-0 rounded-xl border-red-200 text-red-600 hover:bg-red-50"
                      title="Delete Resource"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* UPLOAD MODAL */}
      <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
        <DialogContent className="w-[90vw] max-w-[460px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-1">
            <DialogTitle className="text-xl font-bold text-slate-900">
              Upload New Resource
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Share SOPs, brand kits, forms, or manuals globally or with a specific hotel.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpload} className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Document Title *
              </Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                placeholder="e.g. WiFi Router Manual"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Category *
                </Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="w-full h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="SOPs">SOPs</SelectItem>
                    <SelectItem value="Brand_Assets">Brand Assets</SelectItem>
                    <SelectItem value="Manual">Manual</SelectItem>
                    <SelectItem value="Guide">Guide</SelectItem>
                    <SelectItem value="Software">Software</SelectItem>
                    <SelectItem value="Forms">Forms</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Property Scope
                </Label>
                <Select value={propertyId} onValueChange={setPropertyId}>
                  <SelectTrigger className="w-full h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    {userRole === "Super_Admin" && (
                      <SelectItem value="Global" className="font-bold text-indigo-700">
                        Global (All Hotels)
                      </SelectItem>
                    )}
                    {allowedProperties.map((p: any) => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.name} ({p.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Description (Optional)
              </Label>
              <Textarea
                placeholder="Brief summary of this resource..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full h-20 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Select File *
              </Label>
              <div className="border-2 border-dashed border-slate-200 hover:border-indigo-500 rounded-2xl p-6 text-center cursor-pointer bg-slate-50 transition-colors relative">
                <input
                  type="file"
                  required
                  onChange={(e) => e.target.files && setSelectedFile(e.target.files[0])}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <div className="flex flex-col items-center">
                  <Plus className="w-7 h-7 text-indigo-400 mb-2" />
                  <span className="text-sm font-semibold text-slate-700 break-all">
                    {selectedFile ? selectedFile.name : "Click to browse or drop file here"}
                  </span>
                  <span className="text-xs text-slate-400 mt-1">
                    Supports PDF, DOCX, ZIP, Images
                  </span>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              disabled={uploading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white mt-2 h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              {uploading ? "Uploading..." : "Upload Document"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT RESOURCE MODAL */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="w-[90vw] max-w-[460px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-1">
            <DialogTitle className="text-xl font-bold text-slate-900">
              Edit Resource Details
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Update metadata, change scope, or upload a replacement version of the file.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Document Title *
              </Label>
              <Input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Category *
                </Label>
                <Select value={editCategory} onValueChange={setEditCategory}>
                  <SelectTrigger className="w-full h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="SOPs">SOPs</SelectItem>
                    <SelectItem value="Brand_Assets">Brand Assets</SelectItem>
                    <SelectItem value="Manual">Manual</SelectItem>
                    <SelectItem value="Guide">Guide</SelectItem>
                    <SelectItem value="Software">Software</SelectItem>
                    <SelectItem value="Forms">Forms</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Property Scope
                </Label>
                <Select value={editPropertyId} onValueChange={setEditPropertyId}>
                  <SelectTrigger className="w-full h-10 rounded-xl bg-slate-50 border-slate-200 focus:ring-indigo-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    {userRole === "Super_Admin" && (
                      <SelectItem value="Global" className="font-bold text-indigo-700">
                        Global (All Hotels)
                      </SelectItem>
                    )}
                    {allowedProperties.map((p: any) => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.name} ({p.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Description (Optional)
              </Label>
              <Textarea
                placeholder="Brief summary of this resource..."
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full h-20 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Replace File (Optional)
              </Label>
              <div className="border-2 border-dashed border-slate-200 hover:border-indigo-500 rounded-2xl p-4 text-center cursor-pointer bg-slate-50 transition-colors relative">
                <input
                  type="file"
                  onChange={(e) => e.target.files && setEditFile(e.target.files[0])}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <div className="flex flex-col items-center">
                  <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
                  <span className="text-xs font-semibold text-slate-700 break-all">
                    {editFile ? editFile.name : "Keep existing file (or click to replace)"}
                  </span>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              disabled={savingEdit}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white mt-2 h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              {savingEdit ? "Saving Changes..." : "Save Changes"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* DELETE CONFIRMATION DIALOG */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="w-[90vw] max-w-[400px] bg-white rounded-2xl border-none shadow-2xl p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">
              Delete Resource?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-500">
              This will permanently remove{" "}
              <span className="font-semibold text-slate-700">{deleteTarget?.title}</span> from the
              Resource Hub. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel className="rounded-xl border-slate-200">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl"
              onClick={confirmDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  )
}