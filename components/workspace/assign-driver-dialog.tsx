'use client'

import { useMemo, useState } from 'react'
import { Loader2, Search, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useWorkspace } from '@/lib/store'
import { displayName } from '@/lib/format'
import { cn } from '@/lib/utils'

/**
 * Direct office -> driver assignment. Works for one package or a bulk batch:
 * the assignment is accepted immediately and the driver can flag "not received"
 * for ten minutes. No transfer offer is created.
 */
export function AssignDriverDialog({
  open,
  packageIds,
  packageCodes = [],
  title = 'Assign driver',
  description,
  tripId,
  onClose,
}: {
  open: boolean
  packageIds: string[]
  packageCodes?: string[]
  title?: string
  description?: string
  tripId?: string | null
  onClose: () => void
}) {
  const { drivers, assignPackagesToDriver } = useWorkspace()
  const [query, setQuery] = useState('')
  const [driverId, setDriverId] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  const ids = useMemo(
    () => Array.from(new Set(packageIds.map((id) => id.trim()).filter(Boolean))),
    [packageIds],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return drivers
    return drivers.filter((driver) => `${driver.firstName ?? ''} ${driver.lastName ?? ''} ${driver.email}`.toLowerCase().includes(q))
  }, [drivers, query])

  function handleClose() {
    if (busy) return
    setDriverId(null)
    setQuery('')
    setNotes('')
    onClose()
  }

  async function submit() {
    if (!driverId || ids.length === 0) return
    setBusy(true)
    try {
      await assignPackagesToDriver(ids, driverId, {
        tripId: tripId ?? null,
        notes: notes.trim() || null,
      })
      handleClose()
    } catch {
      /* error toasted by the store */
    } finally {
      setBusy(false)
    }
  }

  const summary =
    ids.length === 1 && packageCodes.length === 1
      ? `Package ${packageCodes[0]}`
      : `${ids.length} packages selected`

  return (
    <Dialog open={open} onOpenChange={(next) => !next && handleClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description ?? `${summary} — assigned directly. The driver can report “not received” within 10 minutes.`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Drivers</p>
            <div className="relative mb-2">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search drivers…" className="h-11 pl-10 sm:h-9 sm:pl-9" />
            </div>
            <div className="max-h-48 overflow-y-auto rounded-xl border border-border">
              {filtered.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                  No drivers found.
                </p>
              ) : (
                filtered.map((driver) => (
                  <button
                    key={driver.id}
                    onClick={() => setDriverId(driver.id)}
                    className={cn(
                      'flex w-full items-center gap-3 border-b border-border px-3 py-2.5 text-left last:border-b-0 hover:bg-muted/60',
                      driverId === driver.id && 'bg-muted',
                    )}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted">
                      <UserRound className="size-3.5 text-muted-foreground" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium">{displayName(driver)}</span>
                      <span className="block truncate text-[10px] text-muted-foreground">{driver.email}</span>
                    </span>
                    {driver.driverStatus && (
                      <span className={`ml-auto text-[10px] font-medium ${driver.driverStatus === 'ONLINE' ? 'text-emerald-600' : 'text-muted-foreground'}`}>
                        {driver.driverStatus === 'ONLINE' ? 'Online' : 'Offline'}
                      </span>
                    )}
                    {driverId === driver.id && <span className="ml-auto size-2 rounded-full bg-emerald-500" />}
                  </button>
                ))
              )}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Notes (optional)</p>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="e.g. morning batch"
              rows={2}
              className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
            />
          </div>

          <p className="text-[10px] leading-relaxed text-muted-foreground">
            Assignment is accepted immediately — no transfer offer is sent. Online/offline status is shown as a reference.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            className="gap-2 bg-[#1f2523] text-white hover:bg-[#343b37]"
            disabled={!driverId || ids.length === 0 || busy}
            onClick={() => void submit()}
          >
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            {ids.length > 1 ? `Assign ${ids.length} packages` : 'Assign driver'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
