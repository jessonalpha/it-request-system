import type { ReactNode } from "react"
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import Login from "./pages/Login"
import Dashboard from "./pages/Dashboard"
import Tickets from "./pages/Tickets"
import TicketDetail from "./pages/TicketDetail"
import Projects from "./pages/Projects"
import ProjectDetail from "./pages/ProjectDetail"
import Checklists from "./pages/Checklists"
import ResourceHub from "./pages/ResourceHub"
import HotelDetails from "./pages/HotelDetails"
import Contacts from "./pages/Contacts"
import Users from "./pages/Users"
import AMC from "./pages/AMC"
import AMCDetail from "./pages/AMCDetail"
import Reports from "./pages/Reports"
import Settings from "./pages/Settings"

function decodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const parts = token.split(".")
    if (parts.length !== 3) return null

    // Convert Base64URL -> standard Base64 with proper padding
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/")
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=")
    return JSON.parse(atob(padded))
  } catch {
    return null
  }
}

function clearSession() {
  localStorage.removeItem("token")
  localStorage.removeItem("role")
  localStorage.removeItem("displayName")
  localStorage.removeItem("username")
  localStorage.removeItem("email")
  localStorage.removeItem("userId")
  localStorage.removeItem("activeProperty")
}

function hasValidSession(): boolean {
  const token = localStorage.getItem("token")
  if (!token || token === "undefined" || token === "null" || token.trim() === "") {
    return false
  }

  const payload = decodeJwtPayload(token)
  if (!payload) {
    clearSession()
    return false
  }

  if (payload.exp && Date.now() >= payload.exp * 1000) {
    clearSession()
    return false
  }

  return true
}

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: ReactNode
  allowedRoles?: string[]
}) {
  if (!hasValidSession()) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const role = localStorage.getItem("role") || "User"
    if (!allowedRoles.includes(role)) {
      return <Navigate to="/dashboard" replace />
    }
  }

  return <>{children}</>
}

function PublicLoginRoute({ children }: { children: ReactNode }) {
  if (hasValidSession()) {
    return <Navigate to="/dashboard" replace />
  }
  return <>{children}</>
}

function CatchAllRedirect() {
  return <Navigate to={hasValidSession() ? "/dashboard" : "/login"} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicLoginRoute>
              <Login />
            </PublicLoginRoute>
          }
        />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tickets"
          element={
            <ProtectedRoute>
              <Tickets />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tickets/:id"
          element={
            <ProtectedRoute>
              <TicketDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects"
          element={
            <ProtectedRoute>
              <Projects />
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:id"
          element={
            <ProtectedRoute>
              <ProjectDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checklists"
          element={
            <ProtectedRoute>
              <Checklists />
            </ProtectedRoute>
          }
        />
        <Route
          path="/resources"
          element={
            <ProtectedRoute>
              <ResourceHub />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hotels"
          element={
            <ProtectedRoute>
              <HotelDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/contacts"
          element={
            <ProtectedRoute>
              <Contacts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/directory"
          element={
            <ProtectedRoute>
              <Contacts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/amc"
          element={
            <ProtectedRoute>
              <AMC />
            </ProtectedRoute>
          }
        />
        <Route
          path="/amc/:id"
          element={
            <ProtectedRoute>
              <AMCDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Super_Admin"]}>
              <Users />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reports"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Super_Admin"]}>
              <Reports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Super_Admin"]}>
              <Settings />
            </ProtectedRoute>
          }
        />

        <Route path="/" element={<CatchAllRedirect />} />
        <Route path="*" element={<CatchAllRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}