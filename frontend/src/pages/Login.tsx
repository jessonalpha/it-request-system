import { useState, useEffect, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { ShieldCheck, AlertCircle, Loader2, Eye, EyeOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function Login() {
  const navigate = useNavigate()

  const [identifier, setIdentifier] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const [appSettings, setAppSettings] = useState({
    companyName: "EaseMyTasks",
    logoUrl: "",
  })
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    let active = true

    const loadBranding = async () => {
      try {
        const res = await fetch("/api/settings")
        if (!res.ok) return
        const data = await res.json()
        if (active && data) {
          setAppSettings({
            companyName: data.companyName || "EaseMyTasks",
            logoUrl: data.logoUrl || "",
          })
          setLogoFailed(false)
        }
      } catch {
        // Keep default EaseMyTasks branding if offline
      }
    }

    loadBranding()
    return () => {
      active = false
    }
  }, [])

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      })

      const data = await response.json().catch(() => null)

      if (response.ok && data?.token) {
        localStorage.setItem("token", data.token)
        localStorage.setItem("role", data.role || data.user?.role || "User")

        const userObj = data.user || data
        const fullName = `${userObj.firstName || ""} ${userObj.lastName || ""}`.trim()
        const displayName =
          fullName ||
          userObj.username ||
          (userObj.email ? userObj.email.split("@")[0] : "")

        if (displayName) localStorage.setItem("displayName", displayName)
        if (userObj.username) localStorage.setItem("username", userObj.username)
        if (userObj.email) localStorage.setItem("email", userObj.email)
        if (userObj.id) localStorage.setItem("userId", String(userObj.id))

        navigate("/dashboard", { replace: true })
      } else {
        setError(
          data?.error ||
            `Login failed (${response.status}). Check your username/email and password.`
        )
      }
    } catch {
      setError("Unable to reach the server. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#0F172A] p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/80 p-7 sm:p-8">
        {/* BRAND HEADER */}
        <div className="flex items-center gap-3.5 mb-5">
          {appSettings.logoUrl && !logoFailed ? (
            <img
              src={appSettings.logoUrl}
              alt={appSettings.companyName}
              onError={() => setLogoFailed(true)}
              className="h-12 w-12 rounded-xl object-contain bg-slate-900 p-1.5 shadow-sm shrink-0"
            />
          ) : (
            <div className="h-12 w-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/25 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
          )}

          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight truncate">
              {appSettings.companyName}
            </h1>
            <p className="text-xs text-slate-500">
              Operations &amp; Helpdesk Portal
            </p>
          </div>
        </div>

        <p className="text-sm text-slate-500 mb-6 leading-relaxed">
          Sign in with your username or corporate email to manage requests and projects.
        </p>

        {error && (
          <div className="mb-5 p-3.5 bg-red-50 text-red-700 text-xs sm:text-sm rounded-xl border border-red-200/80 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <Label
              htmlFor="identifier"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Username or Email
            </Label>
            <Input
              id="identifier"
              type="text"
              autoComplete="username"
              placeholder="e.g. jdoe or user@company.com"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="h-11 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="password"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Password
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 pr-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full h-11 mt-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md shadow-indigo-600/20"
          >
            {isLoading ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing in...
              </span>
            ) : (
              "Sign In"
            )}
          </Button>
        </form>
      </div>
    </div>
  )
}