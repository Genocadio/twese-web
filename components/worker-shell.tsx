'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, Loader2, LogOut, RefreshCcw, Settings, Trash2, AlertTriangle, WifiOff, X } from 'lucide-react'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DENIED_PORTAL_ROLES, useAuth } from '@/lib/auth'
import { packageIdFromNotice } from '@/lib/notice-link-policy.mjs'
import { useWorkspace } from '@/lib/store'
import { LoginScreen } from '@/components/login-screen'
import { OnboardingGate } from '@/components/onboarding'
import { displayName, initials, timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'

export function WorkerShell({ children }: { children: React.ReactNode }) {
  const { status, user, logout, deleteAccount, error: authError, retryBootstrap } = useAuth()
  const workspace = useWorkspace()
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const noticeRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!noticeOpen && !profileOpen && !accountSettingsOpen) return

    function handleClickOutside(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null
      if (!target) return

      if (noticeOpen && noticeRef.current && !noticeRef.current.contains(target)) {
        setNoticeOpen(false)
      }
      if (profileOpen && profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setNoticeOpen(false)
        setProfileOpen(false)
        setAccountSettingsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [noticeOpen, profileOpen, accountSettingsOpen])

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
          <p className="text-xs">Connecting to Twese…</p>
        </div>
      </div>
    )
  }

  if (status === 'signedOut') {
    return (
      <>
        <LoginScreen />
        <ToastContainer position="top-right" autoClose={3200} newestOnTop theme="light" />
      </>
    )
  }

  if (status === 'unreachable') {
    return (
      <div className="grid min-h-screen place-items-center bg-background p-4">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
          <Image src="/logo.png" width={48} height={48} alt="Twese" className="mx-auto size-12 object-contain" />
          <h1 className="mt-4 text-base font-semibold">We can&apos;t reach Twese right now</h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {authError ??
              "The Twese service isn't responding. This is usually temporary — please try again in a moment. Your session has been saved."}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Button
              className="h-9 w-full gap-2 bg-primary text-white hover:bg-primary/90"
              onClick={() => void retryBootstrap()}
            >
              <RefreshCcw className="size-3.5" /> Try again
            </Button>
            <Button variant="outline" className="h-9 w-full gap-2" onClick={logout}>
              <LogOut className="size-3.5" /> Log out
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center bg-background p-4">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
          <h1 className="mt-4 text-base font-semibold">We can&apos;t reach Twese right now</h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {authError ??
              "The Twese service isn't responding. This is usually temporary — please try again in a moment."}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Button
              className="h-9 w-full gap-2 bg-primary text-white hover:bg-primary/90"
              onClick={() => void retryBootstrap()}
            >
              <RefreshCcw className="size-3.5" /> Try again
            </Button>
            <Button variant="outline" className="h-9 w-full gap-2" onClick={logout}>
              <LogOut className="size-3.5" /> Log out
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (DENIED_PORTAL_ROLES.includes(user.role)) {
    return (
      <div className="grid min-h-screen place-items-center bg-background p-4">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
          <span className="mx-auto grid size-12 place-items-center rounded-xl bg-muted text-lg font-bold text-muted-foreground">
            {initials(user.firstName)}
          </span>
          <h1 className="mt-4 text-base font-semibold">Worker access required</h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {user.email ?? 'This account'} is signed in with role{' '}
            <span className="font-mono font-semibold">{user.role}</span>. The worker console is for{' '}
            <span className="font-mono">WORKER</span> and <span className="font-mono">DRIVER</span> accounts — use the
            Twese admin console instead.
          </p>
          <Button className="mt-5 h-9 w-full gap-2 bg-primary text-white hover:bg-primary/90" onClick={logout}>
            <LogOut className="size-3.5" /> Log out
          </Button>
        </div>
      </div>
    )
  }

  const name = displayName(user)
  const unread = workspace.unread
  return (
    <OnboardingGate>
      <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <ToastContainer position="top-right" autoClose={3200} newestOnTop theme="light" toastClassName="font-sans text-sm" />
      <header className="z-20 flex h-14 shrink-0 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6">
        <Link href="/" className="group flex shrink-0 items-center gap-2.5 transition-transform duration-150 hover:scale-[1.02]" aria-label="Twese packages">
          <Image src="/logo.png" width={32} height={32} alt="Twese" className="size-8 object-contain" priority />
          <span className="flex items-baseline gap-2">
            <span className="font-mono text-sm font-bold tracking-tight">TWESE</span>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground sm:inline-block">Console</span>
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div ref={noticeRef} className="relative">
            <button
              className="relative grid size-11 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-all duration-150 hover:-translate-y-0.5 hover:bg-muted hover:text-foreground hover:shadow-xs active:translate-y-0 active:scale-95 cursor-pointer"
              aria-label="Notifications"
              aria-expanded={noticeOpen}
              onClick={() => {
                setNoticeOpen((value) => !value)
                setProfileOpen(false)
              }}
            >
              <Bell className="size-4" />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-[#ef8d54] text-[10px] font-bold text-white shadow-xs">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>
            {noticeOpen && (
              <div className="absolute right-0 top-11 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-border bg-card p-2 shadow-2xl">
                <div className="flex items-center justify-between px-3 py-2">
                  <p className="text-sm font-semibold">Notifications</p>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      {unread} unread
                    </Badge>
                    {unread > 0 && (
                      <button
                        onClick={() => void workspace.markAllRead()}
                        className="flex min-h-8 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <CheckCheck className="size-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-[22rem] overflow-y-auto">
                  {workspace.notices.length === 0 ? (
                    <p className="px-3 py-8 text-center text-xs text-muted-foreground">No notifications yet.</p>
                  ) : (
                    workspace.notices.slice(0, 10).map((notice) => (
                      <button
                        key={notice.id}
                        onClick={() => {
                          if (!notice.viewer.readAt) void workspace.markRead(notice.viewer.id)
                          const packageId = packageIdFromNotice(notice)
                          if (packageId) workspace.openPackageFromNotice(packageId)
                          setNoticeOpen(false)
                        }}
                        className="flex w-full gap-3 rounded-xl p-3 text-left transition-colors hover:bg-muted cursor-pointer active:bg-muted/70"
                      >
                        <span className={cn('mt-2 size-2 shrink-0 rounded-full', notice.viewer.readAt ? 'bg-muted-foreground/40' : 'bg-[#ef8d54]')} />
                        <span>
                          <span className={cn('block text-sm', !notice.viewer.readAt && 'font-semibold')}>{notice.title}</span>
                          <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{notice.message}</span>
                          <span className="mt-1 block font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                            {notice.eventType} · {timeAgo(notice.createdAt)}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div ref={profileRef} className="relative">
            <button
              className="grid size-11 place-items-center rounded-full border border-border bg-card p-1 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs active:translate-y-0 active:scale-95 cursor-pointer"
              aria-label="Open profile menu"
              aria-expanded={profileOpen}
              onClick={() => {
                setProfileOpen((value) => !value)
                setNoticeOpen(false)
              }}
            >
              <span className="grid size-full place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
                {initials(name)}
              </span>
            </button>
            {profileOpen && (
              <div className="absolute right-0 top-12 z-50 w-56 rounded-2xl border border-border bg-card p-2 shadow-2xl">
                <div className="border-b border-border px-3 py-2">
                  <p className="text-xs font-semibold">{name}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{user.email}</p>
                  <Badge variant="outline" className="mt-2 font-mono text-[9px] uppercase tracking-wider">
                    {user.role}
                  </Badge>
                </div>
                <div className="mt-1 space-y-0.5">
                  <button
                    onClick={() => {
                      setProfileOpen(false)
                      setAccountSettingsOpen(true)
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-muted cursor-pointer"
                  >
                    <Settings className="size-4 text-muted-foreground" /> Account settings
                  </button>
                  <button
                    onClick={() => {
                      setProfileOpen(false)
                      logout()
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-destructive transition-colors hover:bg-muted cursor-pointer"
                  >
                    <LogOut className="size-4" /> Log out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Account Settings Dialog */}
      {accountSettingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setAccountSettingsOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-foreground">Account settings</h3>
              <button
                type="button"
                aria-label="Close account settings"
                onClick={() => setAccountSettingsOpen(false)}
                className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-3 rounded-xl border border-border bg-muted/35 p-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
                {initials(name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{name}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
              <Badge variant="outline" className="shrink-0 font-mono text-[10px] uppercase tracking-wider">
                {user.role}
              </Badge>
            </div>

            <div className="mt-5 rounded-xl border border-red-200/80 bg-red-50/40 p-4 dark:border-red-900/50 dark:bg-red-950/20">
              <p className="text-xs font-semibold uppercase tracking-wider text-red-700 dark:text-red-400">
                Danger zone
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Deactivate your account immediately and schedule all profile records for permanent deletion in 30 days.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setAccountSettingsOpen(false)
                  setDeleteError(null)
                  setConfirmDelete(true)
                }}
                className="mt-3 h-9 gap-2 border-red-200 bg-background text-xs font-semibold text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/60 dark:hover:bg-red-950/40"
              >
                <Trash2 className="size-3.5" /> Delete account
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account Confirmation Dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 text-red-600">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-100 dark:bg-red-900/30">
                <AlertTriangle className="size-5" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Delete Account?</h3>
                <p className="text-xs text-muted-foreground">This action will schedule your account for permanent removal.</p>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Your account will be deactivated immediately and you will not be able to log back in. In compliance with data protection policies, all your profile records and associated data will be permanently purged in 30 days.
            </p>

            {deleteError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
                {deleteError}
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <Button
                variant="outline"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="h-11 px-4 text-sm"
              >
                Cancel
              </Button>
              <Button
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true)
                  setDeleteError(null)
                  try {
                    await deleteAccount()
                    setConfirmDelete(false)
                  } catch (err: any) {
                    setDeleteError(err.message || 'Failed to delete account')
                  } finally {
                    setDeleting(false)
                  }
                }}
                className="h-11 gap-1.5 bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-700 text-sm font-semibold"
              >
                {deleting && <Loader2 className="size-3.5 animate-spin" />}
                {deleting ? 'Deleting…' : 'Permanently Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}


      {workspace.error && (
        <div className="flex items-center justify-center gap-2 border-b border-red-200 bg-red-50 px-4 py-1.5 text-xs text-red-700">
          <WifiOff className="size-3.5 shrink-0" />
          <span className="truncate">{workspace.error}</span>
          <button onClick={() => void workspace.refresh()} className="shrink-0 font-semibold underline underline-offset-2 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      <main className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </OnboardingGate>
  )
}
