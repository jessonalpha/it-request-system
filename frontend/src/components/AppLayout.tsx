import { useState, useEffect, useRef, type ReactNode, type MouseEvent, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  KeyRound,
  LogOut,
  Menu,
  Settings,
  Shield,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface PropertyOption {
  id: number | string
  name: string
  code: string
}

interface AppLayoutProps {
  children: ReactNode
  /** Optional: Pass these from pages that support the Property Context Switcher */
  activeProperty?: string
  allowedProperties?: PropertyOption[]
  onPropertyChange?: (value: string) => void
  /** Optional: Override main area background class (defaults to bg-[#F8FAFC]) */
  mainClassName?: string
}

function getUserMetaFromStorage(): { displayName: string; email: string } {
  const storedName =
    localStorage.getItem('displayName') ||
    localStorage.getItem('username') ||
    ''
  const storedEmail = localStorage.getItem('email') || ''

  let jwtName = ''
  let jwtEmail = ''

  try {
    const token = localStorage.getItem('token')
    if (token) {
      const payload = JSON.parse(atob(token.split('.')[1]))
      const fullName = `${payload.firstName || ''} ${payload.lastName || ''}`.trim()
      jwtName = fullName || payload.username || (payload.email ? payload.email.split('@')[0] : '')
      jwtEmail = payload.email || ''
    }
  } catch {
    // Ignore malformed tokens
  }

  return {
    displayName: storedName || jwtName || (storedEmail ? storedEmail.split('@')[0] : 'Account'),
    email: storedEmail || jwtEmail,
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return name.slice(0, 2).toUpperCase() || 'U'
}

function formatRoleLabel(role: string): string {
  if (role === 'Super_Admin') return 'Super Admin'
  return role || 'User'
}

function resolveNotificationLink(n: any): string | null {
  if (typeof n?.link === 'string' && n.link.trim()) {
    return n.link.trim()
  }

  // Fallback for older notifications created before the link field existed
  const text = `${n?.title || ''} ${n?.description || ''}`.toLowerCase()
  if (text.includes('project') || text.includes('prj-')) return '/projects'
  if (text.includes('ticket') || text.includes('tkt-')) return '/tickets'
  if (text.includes('amc') || text.includes('license')) return '/amc'
  if (text.includes('checklist')) return '/checklists'
  if (text.includes('resource')) return '/resources'
  return null
}

export default function AppLayout({
  children,
  activeProperty,
  allowedProperties = [],
  onPropertyChange,
  mainClassName = 'bg-[#F8FAFC]',
}: AppLayoutProps) {
  const navigate = useNavigate()
  const location = useLocation()

  const userRole = localStorage.getItem('role') || 'User'
  const isAdmin = userRole === 'Admin' || userRole === 'Super_Admin'
  const roleLabel = formatRoleLabel(userRole)

  const initialMeta = getUserMetaFromStorage()
  const [displayName, setDisplayName] = useState(initialMeta.displayName)
  const [userEmail, setUserEmail] = useState(initialMeta.email)

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isNotifOpen, setIsNotifOpen] = useState(false)
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)

  // --- Basic User Settings Modal State ---
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<'profile' | 'security'>('profile')
  const [soundEnabled, setSoundEnabled] = useState(
    localStorage.getItem('notifSoundEnabled') !== 'false'
  )

  // Profile Form State
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [usernameLabel, setUsernameLabel] = useState('')
  const [profileStatus, setProfileStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [isSavingProfile, setIsSavingProfile] = useState(false)

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordStatus, setPasswordStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [isSavingPassword, setIsSavingPassword] = useState(false)

  const [notifications, setNotifications] = useState<any[]>([])
  const [appSettings, setAppSettings] = useState<{ companyName: string; logoUrl: string }>({
    companyName: 'IT NextGen',
    logoUrl: '',
  })
  const [logoFailed, setLogoFailed] = useState(false)

  const notifRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const prevUnreadCount = useRef<number | null>(null)

  const unreadCount = notifications.filter((n: any) => !n.isRead).length

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: globalThis.MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) return

    const headers = { Authorization: `Bearer ${token}` }

    const fetchSettings = async () => {
      try {
        const res = await fetch('/api/settings', { headers })
        if (res.ok) {
          const data = await res.json()
          setAppSettings({
            companyName: data.companyName || 'IT NextGen',
            logoUrl: data.logoUrl || '',
          })
          setLogoFailed(false)
        }
      } catch (err) {
        console.error('Failed to load settings', err)
      }
    }

    const fetchNotifications = async () => {
      try {
        const res = await fetch('/api/notifications', { headers })
        if (res.ok) {
          const data = await res.json()
          const list = Array.isArray(data) ? data : []
          const currentUnread = list.filter((n: any) => !n.isRead).length

          if (
            prevUnreadCount.current !== null &&
            currentUnread > prevUnreadCount.current &&
            localStorage.getItem('notifSoundEnabled') !== 'false'
          ) {
            new Audio('/notification.mp3').play().catch(() => {})
          }

          prevUnreadCount.current = currentUnread
          setNotifications(list)
        }
      } catch (err) {
        console.error('Failed to load notifications', err)
      }
    }

    fetchSettings()
    fetchNotifications()
    const interval = setInterval(fetchNotifications, 15000)
    return () => clearInterval(interval)
  }, [])

  const openUserSettings = async (tab: 'profile' | 'security' = 'profile') => {
    setIsUserMenuOpen(false)
    setIsMobileMenuOpen(false)
    setSettingsTab(tab)
    setProfileStatus(null)
    setPasswordStatus(null)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setIsSettingsOpen(true)

    const token = localStorage.getItem('token')
    if (!token) return

    try {
      const res = await fetch('/api/profile', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setFirstName(data.firstName || '')
        setLastName(data.lastName || '')
        setPhone(data.phone || '')
        setUsernameLabel(data.username || '')
        if (data.email) setUserEmail(data.email)
      }
    } catch {
      // Gracefully ignore if /api/profile route isn't added yet
    }
  }

  const handleToggleSound = () => {
    const next = !soundEnabled
    setSoundEnabled(next)
    localStorage.setItem('notifSoundEnabled', String(next))
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setProfileStatus(null)
    setIsSavingProfile(true)

    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ firstName, lastName, phone }),
      })

      if (res.ok) {
        const updated = await res.json()
        const fullName = `${updated.firstName || ''} ${updated.lastName || ''}`.trim()
        const nextDisplay = fullName || updated.username || displayName
        setDisplayName(nextDisplay)
        localStorage.setItem('displayName', nextDisplay)
        setProfileStatus({ type: 'success', text: 'Profile details updated successfully.' })
      } else {
        const err = await res.json().catch(() => ({}))
        setProfileStatus({ type: 'error', text: err.error || 'Could not update profile.' })
      }
    } catch {
      setProfileStatus({ type: 'error', text: 'Network error while saving profile.' })
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    setPasswordStatus(null)

    if (newPassword.length < 6) {
      setPasswordStatus({ type: 'error', text: 'New password must be at least 6 characters.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ type: 'error', text: 'New password and confirmation do not match.' })
      return
    }

    setIsSavingPassword(true)
    try {
      const res = await fetch('/api/profile/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      })

      if (res.ok) {
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
        setPasswordStatus({ type: 'success', text: 'Password changed successfully.' })
      } else {
        const err = await res.json().catch(() => ({}))
        setPasswordStatus({ type: 'error', text: err.error || 'Failed to update password.' })
      }
    } catch {
      setPasswordStatus({ type: 'error', text: 'Network error while updating password.' })
    } finally {
      setIsSavingPassword(false)
    }
  }

  const handleLogout = () => {
    localStorage.clear()
    navigate('/login')
  }

  const handleNotificationClick = (n: any) => {
    // 1. Optimistically mark as read and persist in the background
    if (!n.isRead) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item))
      )
      if (prevUnreadCount.current !== null && prevUnreadCount.current > 0) {
        prevUnreadCount.current -= 1
      }

      fetch(`/api/notifications/${n.id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        keepalive: true,
      }).catch((err) => console.error('Failed to mark notification as read', err))
    }

    // 2. Close dropdown
    setIsNotifOpen(false)

    // 3. Navigate simultaneously to the target page
    const targetPath = resolveNotificationLink(n)
    if (!targetPath) return

    if (/^https?:\/\//i.test(targetPath)) {
      window.open(targetPath, '_blank', 'noopener,noreferrer')
    } else {
      navigate(targetPath)
    }
  }

  const clearNotification = async (e: MouseEvent, id: number) => {
    e.stopPropagation()
    try {
      await fetch(`/api/notifications/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      })
      setNotifications((prev) => {
        const next = prev.filter((n) => n.id !== id)
        prevUnreadCount.current = next.filter((n) => !n.isRead).length
        return next
      })
    } catch (err) {
      console.error('Failed to clear notification', err)
    }
  }

  const clearAllNotifications = async () => {
    try {
      await fetch('/api/notifications', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      })
      prevUnreadCount.current = 0
      setNotifications([])
    } catch (err) {
      console.error('Failed to clear notifications', err)
    }
  }

  const navLinkClass = (path: string) => {
    const isActive = location.pathname.startsWith(path)
    return `block transition-colors ${
      isActive ? 'text-white font-semibold' : 'text-slate-400 hover:text-slate-200'
    }`
  }

  const coreLinks = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/tickets', label: 'Tickets' },
    { to: '/projects', label: 'Projects' },
    { to: '/checklists', label: 'Routine Checklists' },
    { to: '/resources', label: 'Resource Hub' },
    { to: '/hotels', label: 'Hotel Details' },
    { to: '/contacts', label: 'Directory' },
  ]

  const adminLinks = [
    { to: '/users', label: 'User Management' },
    { to: '/amc', label: 'AMC & Licenses' },
    { to: '/reports', label: 'Reports & Exports' },
  ]

  const roleMenuBadgeClass =
    userRole === 'Super_Admin'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : userRole === 'Admin'
      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
      : 'bg-slate-100 text-slate-600 border-slate-200'

  const showPropertySwitcher =
    isAdmin && onPropertyChange && typeof activeProperty === 'string'

  const initials = getInitials(displayName)

  return (
    <div className="flex flex-col h-screen bg-[#F8FAFC]">
      {/* TOP RIBBON */}
      <header className="h-16 bg-slate-900 text-white flex items-center justify-between px-4 md:px-6 shrink-0 shadow-md relative z-30 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="md:hidden p-2 -ml-2 text-slate-300 hover:text-white focus:outline-none"
            aria-label="Open navigation menu"
          >
            <Menu className="w-6 h-6" />
          </button>

          {appSettings.logoUrl && !logoFailed && (
            <img
              src={appSettings.logoUrl}
              alt={appSettings.companyName}
              onError={() => setLogoFailed(true)}
              className="h-8 md:h-9 w-auto rounded p-0.5 object-contain hidden sm:block"
            />
          )}
          <h1 className="text-lg md:text-xl font-bold tracking-tight truncate max-w-[140px] md:max-w-none">
            {appSettings.companyName}
          </h1>
        </div>

        {/* RIGHT CONTROLS: Property Switcher + Notifications + Interactive User Account Dropdown */}
        <div className="flex items-center gap-2 md:gap-3">
          {showPropertySwitcher && (
            <div className="hidden lg:block mr-1">
              <Select value={activeProperty} onValueChange={onPropertyChange}>
                <SelectTrigger className="w-[180px] xl:w-[210px] h-9 bg-slate-800 border-slate-700 text-slate-200 focus:ring-indigo-500 rounded-lg">
                  <SelectValue placeholder="Select Property" />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl shadow-xl border-slate-100">
                  {userRole === 'Super_Admin' && (
                    <SelectItem
                      value="All"
                      className="font-bold text-slate-800 border-b border-slate-100"
                    >
                      Globally (All Properties)
                    </SelectItem>
                  )}
                  {allowedProperties.map((p) => (
                    <SelectItem key={p.id} value={p.id.toString()}>
                      {p.name}{' '}
                      <span className="text-slate-400 text-xs ml-1">({p.code})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* NOTIFICATIONS */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => {
                setIsNotifOpen((prev) => !prev)
                setIsUserMenuOpen(false)
              }}
              className={`relative p-2 rounded-xl transition-colors focus:outline-none ${
                isNotifOpen ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-red-500 text-white text-[10px] font-bold h-4 min-w-[16px] px-1 rounded-full flex items-center justify-center border-2 border-slate-900">
                  {unreadCount}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <div className="absolute right-[-48px] sm:right-0 mt-2.5 w-[310px] sm:w-80 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden text-slate-800 z-50">
                <div className="p-4 bg-slate-50 border-b border-slate-100 font-semibold flex justify-between items-center">
                  <span className="text-sm">
                    Notifications{' '}
                    <span className="text-xs font-normal text-slate-500 ml-1">
                      ({unreadCount} Unread)
                    </span>
                  </span>
                  {notifications.length > 0 && (
                    <button
                      onClick={clearAllNotifications}
                      className="text-[10px] text-red-600 hover:text-red-800 font-bold uppercase tracking-wider"
                    >
                      Clear All
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="p-8 text-sm text-slate-500 text-center">
                      You have no notifications.
                    </div>
                  ) : (
                    notifications.map((n: any) => {
                      const hasTarget = Boolean(resolveNotificationLink(n))
                      return (
                        <div
                          key={n.id}
                          onClick={() => handleNotificationClick(n)}
                          className={`p-4 border-b border-slate-50 cursor-pointer hover:bg-slate-50 transition-colors ${
                            !n.isRead ? 'bg-blue-50/30' : ''
                          }`}
                        >
                          <div className="flex justify-between items-start mb-1">
                            <h4
                              className={`text-sm pr-2 ${
                                !n.isRead
                                  ? 'font-bold text-blue-900'
                                  : 'font-medium text-slate-700'
                              }`}
                            >
                              {n.title}
                            </h4>
                            <div className="flex items-center gap-2 shrink-0">
                              {!n.isRead ? (
                                <span className="h-2 w-2 bg-blue-600 rounded-full mt-0.5" />
                              ) : (
                                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                              )}
                              <button
                                onClick={(e) => clearNotification(e, n.id)}
                                className="p-1 hover:bg-red-100 text-slate-400 hover:text-red-600 rounded transition-colors"
                                aria-label="Clear notification"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          {n.description && (
                            <p
                              className={`text-xs ${
                                !n.isRead ? 'text-slate-700' : 'text-slate-500'
                              } mb-2`}
                            >
                              {n.description}
                            </p>
                          )}
                          {(n.dueDate || hasTarget) && (
                            <div className="flex items-center justify-between gap-2 mt-1">
                              {n.dueDate ? (
                                <div className="text-[10px] font-semibold text-amber-700 bg-amber-100 inline-block px-2 py-1 rounded">
                                  Due: {new Date(n.dueDate).toLocaleString()}
                                </div>
                              ) : (
                                <span />
                              )}
                              {hasTarget && (
                                <span className="text-[10px] font-semibold text-indigo-600">
                                  Open →
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="h-6 w-px bg-slate-800 hidden sm:block" />

          {/* USER PROFILE DROPDOWN TRIGGER */}
          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => {
                setIsUserMenuOpen((prev) => !prev)
                setIsNotifOpen(false)
              }}
              aria-expanded={isUserMenuOpen}
              aria-haspopup="menu"
              className={`flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-xl border transition-all focus:outline-none ${
                isUserMenuOpen
                  ? 'bg-slate-800 border-indigo-500/60 ring-2 ring-indigo-500/20'
                  : 'bg-slate-800/70 border-slate-700/80 hover:bg-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white text-xs font-bold flex items-center justify-center shadow-sm shrink-0">
                {initials}
              </div>

              <span className="hidden sm:inline-block text-sm font-medium text-slate-100 max-w-[130px] truncate">
                {displayName}
              </span>

              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                  isUserMenuOpen ? 'rotate-180 text-white' : ''
                }`}
              />
            </button>

            {/* USER DROPDOWN MENU */}
            {isUserMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2.5 w-64 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden text-slate-800 z-50"
              >
                {/* Account Header */}
                <div className="p-4 bg-slate-50/90 border-b border-slate-100 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 truncate">{displayName}</p>
                    {userEmail && (
                      <p className="text-[11px] text-slate-500 truncate">{userEmail}</p>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${roleMenuBadgeClass}`}
                    >
                      <Shield className="w-2.5 h-2.5" />
                      {roleLabel}
                    </span>
                  </div>
                </div>

                {/* Settings Actions */}
                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openUserSettings('profile')}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors text-left"
                  >
                    <Settings className="w-4 h-4 text-slate-400" />
                    <span>User Settings</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openUserSettings('security')}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors text-left"
                  >
                    <KeyRound className="w-4 h-4 text-slate-400" />
                    <span>Change Password</span>
                  </button>
                </div>

                {/* Sign Out */}
                <div className="p-1.5 border-t border-slate-100">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* APP BODY */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* MOBILE OVERLAY */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-30 md:hidden backdrop-blur-xs"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* UNIFIED SIDEBAR */}
        <aside
          className={`fixed md:static inset-y-0 left-0 z-40 w-64 bg-[#0F172A] text-white p-6 flex flex-col shrink-0 transition-transform duration-200 ease-in-out ${
            isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          }`}
        >
          {/* Mobile Drawer Header */}
          <div className="flex items-center justify-between md:hidden mb-6 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{displayName}</p>
                <p className="text-xs text-slate-400">{roleLabel}</p>
              </div>
            </div>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-1 text-slate-400 hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mobile Property Switcher */}
          {showPropertySwitcher && (
            <div className="lg:hidden mb-6">
              <Select value={activeProperty} onValueChange={onPropertyChange}>
                <SelectTrigger className="w-full h-9 bg-slate-800 border-slate-700 text-slate-200">
                  <SelectValue placeholder="Select Property" />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  {userRole === 'Super_Admin' && (
                    <SelectItem value="All" className="font-bold">
                      Globally (All Properties)
                    </SelectItem>
                  )}
                  {allowedProperties.map((p) => (
                    <SelectItem key={p.id} value={p.id.toString()}>
                      {p.name} ({p.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <nav className="space-y-4 flex-1 overflow-y-auto">
            {coreLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setIsMobileMenuOpen(false)}
                className={navLinkClass(item.to)}
              >
                {item.label}
              </Link>
            ))}

            {isAdmin && (
              <div className="pt-4 mt-4 border-t border-slate-800 space-y-4">
                {adminLinks.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={navLinkClass(item.to)}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}

            {userRole === 'Admin' && (
              <Link
                to="/settings"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block mt-6 pt-4 border-t border-slate-800 ${
                  location.pathname.startsWith('/settings')
                    ? 'text-indigo-400 font-bold'
                    : 'text-indigo-300 font-medium hover:text-indigo-200'
                }`}
              >
                Email Settings
              </Link>
            )}

            {userRole === 'Super_Admin' && (
              <Link
                to="/settings"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block mt-6 pt-4 border-t border-slate-800 ${
                  location.pathname.startsWith('/settings')
                    ? 'text-amber-400 font-bold'
                    : 'text-amber-500 font-medium hover:text-amber-400'
                }`}
              >
                Super Admin Console
              </Link>
            )}
          </nav>

          {/* Mobile Footer Quick Actions */}
          <div className="md:hidden mt-6 pt-4 border-t border-slate-800 space-y-2">
            <button
              onClick={() => openUserSettings('profile')}
              className="flex items-center text-slate-300 hover:text-white w-full text-left text-sm font-medium py-1"
            >
              <Settings className="w-4 h-4 mr-2.5 text-slate-400" /> User Settings
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center text-red-400 hover:text-red-300 w-full text-left text-sm font-medium py-1"
            >
              <LogOut className="w-4 h-4 mr-2.5" /> Sign Out
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className={`flex-1 p-4 md:p-8 overflow-y-auto overflow-x-hidden w-full ${mainClassName}`}>
          {children}
        </main>
      </div>

      {/* BASIC USER SETTINGS MODAL */}
      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent className="w-[92vw] max-w-[460px] bg-white p-6 rounded-2xl border-none shadow-2xl">
          <DialogHeader className="mb-1">
            <DialogTitle className="text-xl font-bold text-slate-900">User Settings</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Manage your basic profile details, alert preferences, and password.
            </DialogDescription>
          </DialogHeader>

          {/* Tab Switcher */}
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl mb-4">
            <button
              type="button"
              onClick={() => setSettingsTab('profile')}
              className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                settingsTab === 'profile'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Profile & Preferences
            </button>
            <button
              type="button"
              onClick={() => setSettingsTab('security')}
              className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                settingsTab === 'security'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Security & Password
            </button>
          </div>

          {settingsTab === 'profile' ? (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Account Summary */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">Signed in as</p>
                  <p className="text-sm font-bold text-slate-900">
                    {usernameLabel ? `@${usernameLabel}` : displayName}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${roleMenuBadgeClass}`}
                >
                  {roleLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    First Name
                  </Label>
                  <Input
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Last Name
                  </Label>
                  <Input
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Phone Number
                </Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>

              {/* Instant Local Preference: Notification Sound */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="flex items-center gap-2.5">
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-indigo-600" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Notification Sound</p>
                    <p className="text-[11px] text-slate-500">Play a chime on new alerts</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundEnabled}
                  onClick={handleToggleSound}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    soundEnabled ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      soundEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {profileStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium ${
                    profileStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {profileStatus.text}
                </div>
              )}

              <Button
                type="submit"
                disabled={isSavingProfile}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white h-10 rounded-xl font-semibold shadow-sm"
              >
                {isSavingProfile ? 'Saving...' : 'Save Changes'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Current Password
                </Label>
                <Input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  New Password
                </Label>
                <Input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Confirm New Password
                </Label>
                <Input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-indigo-500"
                />
              </div>

              {passwordStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium ${
                    passwordStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {passwordStatus.text}
                </div>
              )}

              <Button
                type="submit"
                disabled={isSavingPassword}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white h-10 rounded-xl font-semibold shadow-sm"
              >
                {isSavingPassword ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}