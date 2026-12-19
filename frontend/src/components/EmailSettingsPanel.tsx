import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Mail,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Send,
  Copy,
  Check,
  Building2,
} from "lucide-react"

interface Property {
  id: number
  name: string
  code: string
}

interface EmailConfig {
  id: number
  propertyId: number | null
  property?: Property | null
  displayName: string
  email: string
  provider: string
  type: "IMAP" | "WEBHOOK"
  imapHost?: string
  imapPort: number
  imapTls: boolean
  imapUser?: string
  smtpHost?: string
  smtpPort: number
  smtpSecure: boolean
  smtpUser?: string
  sameAuthAsImap: boolean
  allowUnregistered: boolean
  autoAck: boolean
  isActive: boolean
  hasImapPassword?: boolean
  hasSmtpPassword?: boolean
  lastSyncAt?: string | null
  lastError?: string | null
}

interface Props {
  userRole: string
  userPropertyId?: number | null
  properties: Property[]
}

const emptyForm = {
  propertyId: "Global",
  displayName: "",
  email: "",
  provider: "Custom Domain",
  type: "IMAP" as "IMAP" | "WEBHOOK",
  imapHost: "",
  imapPort: "993",
  imapTls: true,
  imapUser: "",
  imapPassword: "",
  smtpHost: "",
  smtpPort: "587",
  smtpSecure: false,
  smtpUser: "",
  smtpPassword: "",
  sameAuthAsImap: true,
  allowUnregistered: true,
  autoAck: true,
  isActive: true,
}

export default function EmailSettingsPanel({ userRole, userPropertyId, properties }: Props) {
  const isSuperAdmin = userRole === "Super_Admin"

  const [configs, setConfigs] = useState<EmailConfig[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingConfig, setEditingConfig] = useState<EmailConfig | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<EmailConfig | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [testingId, setTestingId] = useState<number | null>(null)
  const [syncingId, setSyncingId] = useState<number | null>(null)
  const [copiedWebhook, setCopiedWebhook] = useState(false)
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null)

  const authHeaders = () => {
    const token = localStorage.getItem("token")
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
  }

  const fetchConfigs = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/email-settings", {
        credentials: "include",
        headers: authHeaders(),
      })
      if (res.ok) {
        const data = await res.json()
        setConfigs(Array.isArray(data) ? data : [])
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchConfigs()
  }, [])

  const runAutoDetect = (emailVal: string) => {
    const lower = emailVal.trim().toLowerCase()
    const next = {
      ...form,
      email: emailVal,
      imapUser: emailVal,
      smtpUser: emailVal,
    }

    if (
      lower.includes("@gmail.com") ||
      lower.includes("@googlemail.com") ||
      lower.includes("google")
    ) {
      Object.assign(next, {
        provider: "Gmail / Google Workspace",
        type: "IMAP" as const,
        imapHost: "imap.gmail.com",
        imapPort: "993",
        imapTls: true,
        smtpHost: "smtp.gmail.com",
        smtpPort: "587",
        smtpSecure: false,
      })
    } else if (
      lower.includes("@outlook.") ||
      lower.includes("@hotmail.") ||
      lower.includes("@live.") ||
      lower.includes("office365") ||
      lower.includes("microsoft")
    ) {
      Object.assign(next, {
        provider: "Microsoft 365 / Outlook",
        type: "IMAP" as const,
        imapHost: "outlook.office365.com",
        imapPort: "993",
        imapTls: true,
        smtpHost: "smtp.office365.com",
        smtpPort: "587",
        smtpSecure: false,
      })
    } else if (lower.includes("@zoho.") || lower.includes("zoho")) {
      const isIndia = lower.includes(".in")
      Object.assign(next, {
        provider: "Zoho Mail",
        type: "IMAP" as const,
        imapHost: isIndia ? "imap.zoho.in" : "imap.zoho.com",
        imapPort: "993",
        imapTls: true,
        smtpHost: isIndia ? "smtp.zoho.in" : "smtp.zoho.com",
        smtpPort: "465",
        smtpSecure: true,
      })
    } else if (lower.includes("@yahoo.")) {
      Object.assign(next, {
        provider: "Yahoo Mail",
        type: "IMAP" as const,
        imapHost: "imap.mail.yahoo.com",
        imapPort: "993",
        imapTls: true,
        smtpHost: "smtp.mail.yahoo.com",
        smtpPort: "465",
        smtpSecure: true,
      })
    } else if (
      lower.includes("sendgrid") ||
      lower.includes("mailgun") ||
      lower.includes("postmark")
    ) {
      const isMailgun = lower.includes("mailgun")
      const isPostmark = lower.includes("postmark")
      Object.assign(next, {
        provider: isMailgun ? "Mailgun" : isPostmark ? "Postmark" : "SendGrid",
        type: "WEBHOOK" as const,
        sameAuthAsImap: false,
        smtpHost: isMailgun
          ? "smtp.mailgun.org"
          : isPostmark
            ? "smtp.postmarkapp.com"
            : "smtp.sendgrid.net",
        smtpPort: "587",
        smtpSecure: false,
      })
    }
    setForm(next)
  }

  const handlePropertySelect = (val: string) => {
    const hotel = properties.find((p) => String(p.id) === val)
    const suggestedName = hotel ? `${hotel.name} – IT Desk` : "Corporate IT Desk"
    const isDefaultOrBlank =
      !form.displayName ||
      form.displayName === "Corporate IT Desk" ||
      form.displayName.endsWith("– IT Desk")

    setForm({
      ...form,
      propertyId: val,
      ...(isDefaultOrBlank ? { displayName: suggestedName } : {}),
    })
  }

  const openCreate = () => {
    setEditingConfig(null)
    const configuredPropIds = new Set(configs.map((c) => c.propertyId).filter(Boolean))

    let defaultProp = "Global"
    if (!isSuperAdmin) {
      const nextUnconfigured = properties.find((p) => !configuredPropIds.has(p.id))
      if (nextUnconfigured) {
        defaultProp = String(nextUnconfigured.id)
      } else if (userPropertyId) {
        defaultProp = String(userPropertyId)
      } else if (properties[0]) {
        defaultProp = String(properties[0].id)
      }
    }

    const hotel = properties.find((p) => String(p.id) === defaultProp)
    setForm({
      ...emptyForm,
      propertyId: defaultProp,
      displayName: hotel ? `${hotel.name} – IT Desk` : "Corporate IT Desk",
    })
    setModalOpen(true)
  }

  const openEdit = (conf: EmailConfig) => {
    setEditingConfig(conf)
    setForm({
      propertyId: conf.propertyId ? String(conf.propertyId) : "Global",
      displayName: conf.displayName,
      email: conf.email,
      provider: conf.provider,
      type: conf.type,
      imapHost: conf.imapHost || "",
      imapPort: String(conf.imapPort || 993),
      imapTls: conf.imapTls,
      imapUser: conf.imapUser || conf.email,
      imapPassword: "",
      smtpHost: conf.smtpHost || "",
      smtpPort: String(conf.smtpPort || 587),
      smtpSecure: conf.smtpSecure,
      smtpUser: conf.smtpUser || conf.email,
      smtpPassword: "",
      sameAuthAsImap: conf.type === "WEBHOOK" ? false : conf.sameAuthAsImap,
      allowUnregistered: conf.allowUnregistered,
      autoAck: conf.autoAck,
      isActive: conf.isActive,
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setBanner(null)

    const payload = {
      ...form,
      sameAuthAsImap: form.type === "WEBHOOK" ? false : form.sameAuthAsImap,
    }

    try {
      const url = editingConfig
        ? `/api/email-settings/${editingConfig.id}`
        : "/api/email-settings"
      const method = editingConfig ? "PUT" : "POST"
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: authHeaders(),
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Save failed")
      setModalOpen(false)
      setBanner({
        type: "ok",
        text: `Mailbox ${data.email} saved. Click Test to verify incoming & outgoing mail.`,
      })
      fetchConfigs()
    } catch (err: any) {
      setBanner({ type: "err", text: err.message })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await fetch(`/api/email-settings/${deleteTarget.id}`, {
        method: "DELETE",
        credentials: "include",
        headers: authHeaders(),
      })
      if (res.ok) {
        setBanner({ type: "ok", text: `Removed mailbox ${deleteTarget.email}.` })
        fetchConfigs()
      } else {
        const err = await res.json().catch(() => ({}))
        setBanner({ type: "err", text: err.error || "Failed to delete mailbox." })
      }
    } finally {
      setDeleteTarget(null)
    }
  }

  const handleTest = async (id: number) => {
    setTestingId(id)
    setBanner(null)
    try {
      const res = await fetch(`/api/email-settings/${id}/test`, {
        method: "POST",
        credentials: "include",
        headers: authHeaders(),
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Connection test failed")
      setBanner({
        type: "ok",
        text: `IMAP: ${data.result.imap} | SMTP: ${data.result.smtp}`,
      })
      fetchConfigs()
    } catch (err: any) {
      setBanner({ type: "err", text: `Test failed: ${err.message}` })
      fetchConfigs()
    } finally {
      setTestingId(null)
    }
  }

  const handleSyncNow = async (id: number) => {
    setSyncingId(id)
    setBanner(null)
    try {
      const res = await fetch(`/api/email-settings/${id}/sync`, {
        method: "POST",
        credentials: "include",
        headers: authHeaders(),
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(data.error || "Sync failed")

      if (typeof data.skipped === "string") {
        setBanner({
          type: "ok",
          text: `Sync skipped (${data.skipped}). Please try again in a few seconds.`,
        })
      } else {
        const skippedText =
          Array.isArray(data.skipped) && data.skipped.length > 0
            ? ` | Skipped: ${data.skipped.join(", ")}`
            : ""
        setBanner({
          type: "ok",
          text: `Sync complete — ${data.created ?? 0} ticket(s) created, ${data.replies ?? 0} reply(ies) added (${data.synced ?? 0} unread email(s) scanned)${skippedText}.`,
        })
      }
      fetchConfigs()
    } catch (err: any) {
      setBanner({ type: "err", text: `Sync error: ${err.message}` })
      fetchConfigs()
    } finally {
      setSyncingId(null)
    }
  }

  const selectedProperty = properties.find((p) => String(p.id) === form.propertyId)
  const webhookBase = window.location.origin.includes("localhost")
    ? "https://easemytasks.in"
    : window.location.origin
  const webhookUrl = `${webhookBase}/api/webhooks/inbound-email/${selectedProperty?.code || "global"}`

  const handleCopyWebhook = () => {
    navigator.clipboard?.writeText(webhookUrl)
    setCopiedWebhook(true)
    setTimeout(() => setCopiedWebhook(false), 2000)
  }

  const canAddMore =
    isSuperAdmin || (properties.length > 0 && configs.length < properties.length)
  const showPropertyDropdown = isSuperAdmin || properties.length > 1
  const showSmtpAuthFields = form.type === "WEBHOOK" || !form.sameAuthAsImap

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
        <div className="p-4 md:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-indigo-600" />
              {isSuperAdmin ? "Multi-Hotel Email Mailboxes" : "Hotel IT Mailbox Setup"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure incoming (IMAP/Webhook) and outgoing (SMTP) mailboxes for two-way ticket conversations.
            </p>
          </div>
          {canAddMore && (
            <Button
              onClick={openCreate}
              className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-4 rounded-xl shadow-sm shadow-indigo-600/20 font-semibold w-full sm:w-auto shrink-0"
            >
              <Plus className="w-4 h-4 mr-2" /> Configure Mailbox
            </Button>
          )}
        </div>

        {banner && (
          <div className="px-4 md:px-5 pt-4">
            <div
              className={`p-3 rounded-xl text-xs md:text-sm flex items-center gap-2 border ${
                banner.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-red-50 border-red-200 text-red-800"
              }`}
            >
              {banner.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span className="break-words">{banner.text}</span>
            </div>
          </div>
        )}

        <div className="overflow-x-auto w-full mt-2">
          <Table className="min-w-[820px] w-full">
            <TableHeader>
              <TableRow className="border-b border-slate-100 bg-slate-50/50 hover:bg-slate-50/50">
                <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                  Property
                </TableHead>
                <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                  Mailbox
                </TableHead>
                <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                  Mode
                </TableHead>
                <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                  Incoming / Outgoing
                </TableHead>
                <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider">
                  Health
                </TableHead>
                <TableHead className="font-semibold text-slate-500 h-11 px-5 text-[11px] uppercase tracking-wider text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="text-center py-10 text-slate-400 text-sm">
                    Loading mailboxes...
                  </TableCell>
                </TableRow>
              ) : configs.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="text-center py-10 text-slate-500 text-sm">
                    No mailbox configured yet. Click <strong>Configure Mailbox</strong> to connect your hotel&apos;s IT email.
                  </TableCell>
                </TableRow>
              ) : (
                configs.map((conf) => (
                  <TableRow
                    key={conf.id}
                    className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors"
                  >
                    <TableCell className="px-5 py-3.5 font-semibold text-slate-900 text-sm">
                      {conf.property ? (
                        <div>
                          <span>{conf.property.name}</span>
                          <span className="ml-1.5 px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-slate-100 text-slate-600">
                            {conf.property.code}
                          </span>
                        </div>
                      ) : (
                        <span className="text-amber-700">Global / Corporate HQ</span>
                      )}
                    </TableCell>
                    <TableCell className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900 text-sm">{conf.email}</div>
                      <div className="text-xs text-slate-500">{conf.displayName}</div>
                    </TableCell>
                    <TableCell className="px-5 py-3.5">
                      <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                        {conf.type}
                      </span>
                    </TableCell>
                    <TableCell className="px-5 py-3.5 text-xs text-slate-600 space-y-0.5">
                      <div>
                        <span className="font-semibold text-slate-500">In:</span>{" "}
                        {conf.type === "IMAP" ? `${conf.imapHost}:${conf.imapPort}` : "Webhook Push"}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-500">Out:</span>{" "}
                        {conf.smtpHost ? `${conf.smtpHost}:${conf.smtpPort}` : "Not set"}
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-3.5">
                      {conf.lastError ? (
                        <div className="space-y-1 max-w-[200px]">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
                            Error
                          </span>
                          <p className="text-[11px] text-red-600 truncate" title={conf.lastError}>
                            {conf.lastError}
                          </p>
                        </div>
                      ) : conf.isActive ? (
                        <div>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Active
                          </span>
                          {conf.lastSyncAt && (
                            <div className="text-[11px] text-slate-400 mt-1">
                              Synced {new Date(conf.lastSyncAt).toLocaleTimeString()}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          Paused
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={testingId === conf.id}
                          onClick={() => handleTest(conf.id)}
                          className="h-8 rounded-lg text-xs border-slate-200"
                          title="Verify IMAP & SMTP and send test email to your account"
                        >
                          <Send className="w-3.5 h-3.5 mr-1" />
                          {testingId === conf.id ? "Testing..." : "Test"}
                        </Button>
                        {conf.type === "IMAP" && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={syncingId === conf.id}
                            onClick={() => handleSyncNow(conf.id)}
                            className="h-8 w-8 p-0 rounded-lg border-slate-200"
                            title="Sync Inbox Now"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${syncingId === conf.id ? "animate-spin" : ""}`}
                            />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(conf)}
                          className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                          title="Edit mailbox"
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(conf)}
                          className="h-8 w-8 p-0 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          title="Delete mailbox"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* CREATE / EDIT MAILBOX MODAL */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="w-[95vw] max-w-[580px] max-h-[90vh] overflow-y-auto bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-900">
              {editingConfig ? "Edit Mailbox Configuration" : "Configure Hotel Mailbox"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Enter your hotel IT support email—Gmail, Outlook/M365, Zoho, and Yahoo incoming & outgoing hosts auto-detect automatically.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 mt-2">
            {showPropertyDropdown ? (
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Hotel / Property
                </Label>
                <Select value={form.propertyId} onValueChange={handlePropertySelect}>
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    {isSuperAdmin && (
                      <SelectItem value="Global">Global / Corporate HQ (Fallback)</SelectItem>
                    )}
                    {properties.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.name} ({p.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              selectedProperty && (
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs font-semibold text-indigo-900">
                  <Building2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>
                    Property: {selectedProperty.name} ({selectedProperty.code})
                  </span>
                </div>
              )
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Support Email Address *
                </Label>
                <Input
                  type="email"
                  required
                  placeholder="it.hotel@gmail.com"
                  value={form.email}
                  onChange={(e) => runAutoDetect(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Sender Display Name *
                </Label>
                <Input
                  required
                  placeholder="Grand Hotel – IT Desk"
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Inbound Mode
                </Label>
                <Select
                  value={form.type}
                  onValueChange={(v: "IMAP" | "WEBHOOK") =>
                    setForm({
                      ...form,
                      type: v,
                      ...(v === "WEBHOOK" ? { sameAuthAsImap: false } : {}),
                    })
                  }
                >
                  <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                    <SelectItem value="IMAP">IMAP (Direct Mailbox Pull)</SelectItem>
                    <SelectItem value="WEBHOOK">Webhook (SendGrid / Mailgun)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Detected Provider
                </Label>
                <Input
                  value={form.provider}
                  onChange={(e) => setForm({ ...form, provider: e.target.value })}
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>
            </div>

            {/* INCOMING SECTION */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Incoming Mail (Ticket Creation & Replies)
              </div>
              {form.type === "IMAP" ? (
                <>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2 space-y-1">
                      <Label className="text-xs text-slate-600">IMAP Host *</Label>
                      <Input
                        required
                        value={form.imapHost}
                        onChange={(e) => setForm({ ...form, imapHost: e.target.value })}
                        placeholder="imap.gmail.com"
                        className="h-9 rounded-lg bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-600">Port</Label>
                      <Input
                        value={form.imapPort}
                        onChange={(e) => setForm({ ...form, imapPort: e.target.value })}
                        className="h-9 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-slate-600">
                        App Password / Mailbox Password {editingConfig ? "(optional)" : "*"}
                      </Label>
                      {editingConfig?.hasImapPassword && (
                        <span className="text-[11px] font-semibold text-emerald-600">
                          Saved (encrypted)
                        </span>
                      )}
                    </div>
                    <Input
                      type="password"
                      required={!editingConfig}
                      placeholder={
                        editingConfig?.hasImapPassword
                          ? "Leave blank to keep existing password"
                          : "16-character App Password"
                      }
                      value={form.imapPassword}
                      onChange={(e) => setForm({ ...form, imapPassword: e.target.value })}
                      className="h-9 rounded-lg bg-white"
                    />
                  </div>
                </>
              ) : (
                <div className="text-xs text-indigo-900 bg-indigo-50 p-3 rounded-xl border border-indigo-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="uppercase tracking-wider text-[10px] text-indigo-600">
                      Webhook Endpoint
                    </strong>
                    <button
                      type="button"
                      onClick={handleCopyWebhook}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900"
                    >
                      {copiedWebhook ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy URL
                        </>
                      )}
                    </button>
                  </div>
                  <code className="block bg-white px-2.5 py-1.5 rounded-lg border border-indigo-100 font-mono text-[11px] break-all">
                    {webhookUrl}
                  </code>
                </div>
              )}
            </div>

            {/* OUTGOING SECTION */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Outgoing Mail (Auto-Ack & Portal Replies)
                </span>
                <span className="text-[11px] text-slate-500">
                  {form.smtpSecure ? "SSL/TLS (465)" : "STARTTLS (587)"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs text-slate-600">SMTP Host *</Label>
                  <Input
                    required
                    value={form.smtpHost}
                    onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
                    placeholder="smtp.gmail.com"
                    className="h-9 rounded-lg bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Port</Label>
                  <Input
                    value={form.smtpPort}
                    onChange={(e) => {
                      const port = e.target.value
                      setForm({
                        ...form,
                        smtpPort: port,
                        smtpSecure: port.trim() === "465",
                      })
                    }}
                    className="h-9 rounded-lg bg-white"
                  />
                </div>
              </div>

              {form.type === "IMAP" && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.sameAuthAsImap}
                    onChange={(e) => setForm({ ...form, sameAuthAsImap: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500"
                  />
                  Use same email & App Password as Incoming Mail
                </label>
              )}

              {showSmtpAuthFields && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-600">SMTP Username</Label>
                    <Input
                      placeholder="SMTP Username / Email"
                      value={form.smtpUser}
                      onChange={(e) => setForm({ ...form, smtpUser: e.target.value })}
                      className="h-9 rounded-lg bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-600">
                      SMTP Password / API Key{" "}
                      {editingConfig?.hasSmtpPassword ? "(saved)" : "*"}
                    </Label>
                    <Input
                      type="password"
                      required={!editingConfig?.hasSmtpPassword}
                      placeholder={
                        editingConfig?.hasSmtpPassword
                          ? "Leave blank to keep current"
                          : "SMTP Password or API Key"
                      }
                      value={form.smtpPassword}
                      onChange={(e) => setForm({ ...form, smtpPassword: e.target.value })}
                      className="h-9 rounded-lg bg-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* POLICY TOGGLES */}
            <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.autoAck}
                  onChange={(e) => setForm({ ...form, autoAck: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500"
                />
                Send Auto-Acknowledgment
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.allowUnregistered}
                  onChange={(e) => setForm({ ...form, allowUnregistered: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500"
                />
                Allow Unregistered Staff Emails
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500"
                />
                Active
              </label>
            </div>

            <Button
              type="submit"
              disabled={saving}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
            >
              {saving
                ? "Encrypting & Saving..."
                : editingConfig
                  ? "Update Mailbox"
                  : "Save Mailbox Configuration"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* DELETE CONFIRMATION DIALOG */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent className="w-[90vw] max-w-[400px] bg-white rounded-2xl border-none shadow-2xl p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">
              Remove Mailbox?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-500">
              Are you sure you want to disconnect{" "}
              <span className="font-semibold text-slate-700">{deleteTarget?.email}</span>?
              Existing ticket history will remain intact, but new emails to this address will no longer sync.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel className="rounded-xl border-slate-200">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl"
              onClick={confirmDelete}
            >
              Remove Mailbox
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}