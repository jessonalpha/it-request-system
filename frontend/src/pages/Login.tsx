import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { AlertCircle, Lock, User, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

function decodeJwtPayload(token: string): Record<string, any> {
  try {
    const parts = token.split(".")
    if (parts.length !== 3) return {}
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/")
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=")
    return JSON.parse(atob(padded)) || {}
  } catch {
    return {}
  }
}

export default function Login() {
  const navigate = useNavigate()

  const [identifier, setIdentifier] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    const trimmedIdentifier = identifier.trim()

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          identifier: trimmedIdentifier,
          email: trimmedIdentifier,
          password,
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (response.ok) {
        const rawToken = data.token || data.accessToken || data.jwt || ""

        if (!rawToken || rawToken === "undefined" || rawToken === "null") {
          setError("Login succeeded, but no authentication token was returned by the server.")
          return
        }

        const jwtPayload = decodeJwtPayload(rawToken)
        const userObj = data.user || data

        const role = data.role || userObj.role || jwtPayload.role || "User"
        const userId =
          data.userId ??
          userObj.userId ??
          userObj.id ??
          jwtPayload.id ??
          jwtPayload.userId
        const email = data.email || userObj.email || jwtPayload.email || ""
        const username = data.username || userObj.username || jwtPayload.username || ""

        const fullName = `${userObj.firstName || jwtPayload.firstName || ""} ${
          userObj.lastName || jwtPayload.lastName || ""
        }`.trim()

        const displayName =
          fullName ||
          username ||
          (email ? email.split("@")[0] : "") ||
          trimmedIdentifier

        // Clear any leftover session data from a previous account before saving
        localStorage.removeItem("activeProperty")
        localStorage.removeItem("displayName")
        localStorage.removeItem("username")
        localStorage.removeItem("email")
        localStorage.removeItem("userId")

        localStorage.setItem("token", rawToken)
        localStorage.setItem("role", role)
        if (displayName) localStorage.setItem("displayName", displayName)
        if (username) localStorage.setItem("username", username)
        if (email) localStorage.setItem("email", email)
        if (userId != null) localStorage.setItem("userId", userId.toString())

        navigate("/dashboard", { replace: true })
      } else {
        setError(
          data.message ||
            data.error ||
            `Login failed (${response.status}). Check your username/email and password.`
        )
      }
    } catch (err) {
      console.error("Login error:", err)
      setError("Network error: Could not reach /api/auth/login. Ensure the backend server is running.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-4">
      <div className="w-full max-w-md bg-white p-7 md:p-8 rounded-2xl shadow-2xl border border-slate-200/80">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              IT NextGen
            </h1>
            <p className="text-xs text-slate-500">Operations &amp; Helpdesk Portal</p>
          </div>
        </div>

        <p className="text-sm text-slate-600 mb-6">
          Sign in with your username or corporate email to manage requests and projects.
        </p>

        {error && (
          <div className="mb-5 p-3.5 bg-red-50 text-red-700 text-xs md:text-sm rounded-xl border border-red-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Username or Email
            </Label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                type="text"
                autoComplete="username"
                placeholder="e.g. jdoe or admin@corporate.com"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="pl-10 h-11 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Password
            </Label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 h-11 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white mt-2 h-11 rounded-xl shadow-lg shadow-indigo-600/20 font-bold tracking-wide"
          >
            {isLoading ? "Signing in..." : "Sign In"}
          </Button>
        </form>
      </div>
    </div>
  )
}