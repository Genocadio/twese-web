'use client'

import { useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Inbox, KeyRound, Loader2, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth'
import { useWorkspace } from '@/lib/store'
import {
  ACCEPTOR_LABEL,
  RULE_TONE,
  statusClass,
  statusLabel,
  TRANSFER_RULE_LABEL,
  TRANSFER_STATUS_LABEL,
} from '@/lib/status'
import { timeAgo } from '@/lib/format'
import type { DeliveryPackage, PackageItem, Transfer } from '@/lib/types'
import { cn } from '@/lib/utils'
import { toPackageItem } from '@/lib/api'
import { isOfficeClaimable, packageOfficeDirections } from '@/lib/office-claim-policy.mjs'
import { officePageRange } from '@/lib/office-queue-policy.mjs'
import { AcceptTransferDialog, ConfirmDialog } from './dialogs'
import type { TagCredentialValue } from './tag-credential-input'
import { PackageDetail } from './package-detail'

type Tab = 'transfers' | 'offers' | 'incoming' | 'outgoing'

function OfficePager({
  page,
  totalPages,
  totalCount,
  onNavigate,
}: {
  page: number
  totalPages: number
  totalCount: number
  onNavigate: (page: number) => Promise<void>
}) {
  if (totalPages <= 1) return null
  const range = officePageRange(page, totalCount, 25)
  const navButton =
    'grid size-7 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer'
  return (
    <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
      <button
        type="button"
        className={navButton}
        disabled={!range.hasPrevious}
        aria-label="Previous office page"
        onClick={() => void onNavigate(page - 1)}
      >
        <ChevronLeft className="size-3.5" />
      </button>
      <span className="font-mono">
        {range.from}–{range.to} of {range.total}
      </span>
      <button
        type="button"
        className={navButton}
        disabled={!range.hasNext}
        aria-label="Next office page"
        onClick={() => void onNavigate(page + 1)}
      >
        <ChevronRight className="size-3.5" />
      </button>
    </div>
  )
}

/**
 * Minimal placeholder used to open the detail drawer for a package we only
 * know by id (e.g. a package inside an incoming transfer that is not in local
 * state). PackageDetail fetches the full package by id on open and replaces
 * this stub's data.
 */
export function stubPackageItem(packageId: string): PackageItem {
  return {
    id: packageId,
    trackingCode: '…',
    deliveryType: 'OPEN',
    status: 'CREATED',
    sender: '',
    receiver: '',
    senderPhone: null,
    receiverPhone: null,
    origin: '',
    destination: '',
    weight: null,
    category: null,
    description: null,
    fragile: false,
    photos: [],
    currentCustodian: null,
    assignedDriver: null,
    isMine: false,
    isCreator: false,
    openTransfer: null,
    events: [],
    custody: [],
    updatedAt: new Date(0).toISOString(),
  }
}

export function CustodyInbox({
  open,
  onClose,
}: {
  open?: boolean
  onClose?: () => void
} = {}) {
  const { user } = useAuth()
  const workspace = useWorkspace()
  const isPassengerOnly = workspace.isPassengerOnly
  const meId = user?.id ?? ''
  const [internalOpen, setInternalOpen] = useState(false)
  const isOpen = open !== undefined ? open : internalOpen
  const handleClose = onClose ?? (() => setInternalOpen(false))
  const [tab, setTab] = useState<Tab>('transfers')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ title: string; description?: string; label?: string; run: () => Promise<void> } | null>(null)
  const [codePrompt, setCodePrompt] = useState<{ transfer: Transfer; title: string; description?: string } | null>(null)
  const [viewOffer, setViewOffer] = useState<DeliveryPackage | null>(null)
  const [viewTransferPackages, setViewTransferPackages] = useState<Transfer | null>(null)
  const [viewTransferPackage, setViewTransferPackage] = useState<PackageItem | null>(null)
  const [selectedIncoming, setSelectedIncoming] = useState<string[]>([])

  // Only show transfers initiated by drivers (acceptorType=WORKER) —
  // worker→driver transfers show in the mobile app, not here.
  // Safety-net: also exclude DONE/CANCELED transfers in case local state is stale
  // (e.g. a driver accepted on mobile before the 60 s sync ran).
  const incoming = workspace.pendingTransfers.filter(
    (transfer) => transfer.creatorId !== meId && transfer.acceptorType === 'WORKER' &&
      transfer.status !== 'DONE' && transfer.status !== 'CANCELED'
  )
  const requestedByMe = workspace.requestedTransfers.filter(
    (transfer) => transfer.requestorId === meId &&
      transfer.status !== 'DONE' && transfer.status !== 'CANCELED'
  )
  // Only show offers that have an active transfer — client packages with no transfer
  // are not transfer offers and should not appear here.
  const transferOffers = workspace.offers.filter((offer) =>
    offer.transfers.some((t) => t.status === 'PENDING' || t.status === 'REQUESTED')
  )
  const offerCount = transferOffers.length
  const incomingOffice = workspace.officeIncoming
  const outgoingOffice = workspace.officeOutgoing
  const claimableIncoming = incomingOffice.filter(isOfficeClaimable)
  const badgeCount = incoming.length + requestedByMe.length + claimableIncoming.length

  // Look up PackageItem from a transfer's package links — checks my packages
  // first, then the available-offers list.
  function findPackageForTransfer(packageId?: string): PackageItem | undefined {
    if (!packageId) return undefined
    const mine = workspace.packages.find((p) => p.id === packageId)
    if (mine) return mine
    const offer = workspace.offers.find((o) => o.id === packageId)
    return offer ? toPackageItem(offer, meId) : undefined
  }

  // Open the detail drawer for a package by id even when it is not in local
  // state — the drawer fetches full data on open. The FAB stays open; the
  // drawer overlays it and closing it returns to the inbox.
  function openPackageById(packageId?: string) {
    if (!packageId) return
    setViewTransferPackage(findPackageForTransfer(packageId) ?? stubPackageItem(packageId))
  }

  async function acceptWithOptionalTag(
    transfer: Transfer,
    payload: { transferCode?: string; tagCredential: TagCredentialValue | null },
    packageIdOverride?: string,
  ) {
    setBusyId(transfer.id)
    try {
      const credential =
        payload.tagCredential && payload.tagCredential.credential.trim()
          ? {
              packageId: packageIdOverride ?? transfer.packages[0]?.packageId ?? null,
              credential: payload.tagCredential.credential.trim(),
              source: payload.tagCredential.source,
              idempotencyKey:
                typeof crypto !== 'undefined' && crypto.randomUUID
                  ? crypto.randomUUID()
                  : `${transfer.id}-${Date.now()}`,
            }
          : null
      await workspace.acceptTransfer(transfer.id, payload.transferCode, { credential })
      setCodePrompt(null)
    } catch {
      /* toasted */
    } finally {
      setBusyId(null)
    }
  }

  async function requestConfirm(transfer: Transfer) {
    setBusyId(transfer.id)
    try {
      await workspace.acceptTransfer(transfer.id, undefined, { successMessage: 'Transfer requested — waiting for the owner to confirm' })
    } catch {
      /* toasted */
    } finally {
      setBusyId(null)
    }
  }

  async function claim(offerId: string) {
    setBusyId(offerId)
    try {
      await workspace.claimPackage(offerId)
    } catch {
      /* toasted */
    } finally {
      setBusyId(null)
    }
  }

  async function claimIncoming(packageIds: string[]) {
    const claimableIds = packageIds.filter((id) =>
      incomingOffice.some((pkg) => pkg.id === id && isOfficeClaimable(toPackageItem(pkg, meId))))
    if (claimableIds.length === 0) return
    setBusyId(`claim-${claimableIds.join(',')}`)
    try {
      await workspace.claimOfficePackages(claimableIds)
      setSelectedIncoming((prev) => prev.filter((id) => !claimableIds.includes(id)))
    } catch {
      /* toasted */
    } finally {
      setBusyId(null)
    }
  }

  function toggleIncoming(packageId: string) {
    setSelectedIncoming((prev) =>
      prev.includes(packageId) ? prev.filter((id) => id !== packageId) : [...prev, packageId])
  }

  async function confirmRun() {
    if (!confirm) return
    setBusyId('confirm')
    try {
      await confirm.run()
      setConfirm(null)
    } catch {
      /* toasted */
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-[65] bg-foreground/20 backdrop-blur-xs"
            onClick={handleClose}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 right-0 z-[65] flex w-full max-w-md flex-col border-l border-border bg-card shadow-2xl animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div className="flex items-center gap-2.5">
                <div className="grid size-8 place-items-center rounded-lg bg-primary text-white">
                  <Inbox className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Custody Transfers & Offers</h2>
                  <p className="text-[11px] text-muted-foreground">{badgeCount} pending your attention</p>
                </div>
              </div>
              <button
                onClick={handleClose}
                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="border-b border-border p-3">
              <div className="flex gap-1 rounded-xl bg-muted p-1">
                <button
                  onClick={() => setTab('transfers')}
                  className={cn(
                    'flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                    tab === 'transfers' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Transfers ({incoming.length + requestedByMe.length})
                </button>
                <button
                  onClick={() => setTab('offers')}
                  className={cn(
                    'flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                    tab === 'offers' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  New offers ({offerCount})
                </button>
                <button
                  onClick={() => setTab('incoming')}
                  className={cn(
                    'flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                    tab === 'incoming' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Incoming ({claimableIncoming.length})
                </button>
                <button
                  onClick={() => setTab('outgoing')}
                  className={cn(
                    'flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                    tab === 'outgoing' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  From my office ({outgoingOffice.length})
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {tab === 'transfers' && (
                <div className="flex flex-col gap-2.5">
                  {incoming.length === 0 && requestedByMe.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="text-xs font-medium text-muted-foreground">No open transfers for your role right now.</p>
                      <p className="mt-1 text-[11px] text-muted-foreground/75">Incoming driver handovers will appear here.</p>
                    </div>
                  ) : (
                    <>
                      {requestedByMe.map((transfer) => (
                        <TransferRow key={transfer.id} transfer={transfer} note="You requested this transfer — waiting for the owner to confirm." />
                      ))}
                      {incoming.map((transfer) => (
                        <div key={transfer.id} className="rounded-xl border border-border bg-card p-3 shadow-2xs">
                          <TransferHeader transfer={transfer} />
                          <div className="mt-3 flex gap-2">
                            {transfer.packages.length === 1 ? (
                              <Button variant="outline" size="sm" className="flex-1 text-xs" onClick={() => openPackageById(transfer.packages[0]?.packageId)}>
                                View details
                              </Button>
                            ) : (
                              <Button variant="outline" size="sm" className="flex-1 text-xs" onClick={() => setViewTransferPackages(transfer)}>
                                View packages
                              </Button>
                            )}
                            {!isPassengerOnly && transfer.ruleType === 'AUTO' && (
                              <Button
                                size="sm"
                                className="flex-1 gap-1.5 bg-primary text-white hover:bg-primary/90"
                                disabled={busyId === transfer.id}
                                onClick={() =>
                                  setCodePrompt({
                                    transfer,
                                    title: 'Accept package transfer',
                                    description: 'Confirm acceptance and optionally scan or enter a physical sticker tag ID.',
                                  })
                                }
                              >
                                {busyId === transfer.id ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                                Accept
                              </Button>
                            )}
                            {!isPassengerOnly && transfer.ruleType === 'SECURE' && (
                              <Button
                                size="sm"
                                className="flex-1 gap-1.5 bg-primary text-white hover:bg-primary/90"
                                onClick={() => setCodePrompt({ transfer, title: `Accept ${transfer.ruleType} transfer`, description: `This transfer is code protected. Ask the sender for the 8-character code.` })}
                              >
                                <KeyRound className="size-3.5" /> Enter code
                              </Button>
                            )}
                            {!isPassengerOnly && transfer.ruleType === 'CONFIRM' && (
                              <Button size="sm" variant="outline" className="flex-1 gap-1.5" disabled={busyId === transfer.id} onClick={() => void requestConfirm(transfer)}>
                                {busyId === transfer.id && <Loader2 className="size-3.5 animate-spin" />}
                                Request
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}

              {tab === 'offers' && (
                <div className="flex flex-col gap-2.5">
                  {transferOffers.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="text-xs font-medium text-muted-foreground">No transfer offers right now.</p>
                      <p className="mt-1 text-[11px] text-muted-foreground/75">Transfers broadcast from customers or drivers will appear here.</p>
                    </div>
                  ) : (
                    transferOffers.map((offer) => {
                      const receiver = offer.people.find((person) => person.role === 'RECEIVER')
                      const destination = offer.locations.find((location) => location.type === 'DESTINATION')
                      const activeTransfer = offer.transfers.find((t) => t.status === 'PENDING' || t.status === 'REQUESTED')
                      return (
                        <div key={offer.id} className="rounded-xl border border-border bg-card p-3 shadow-2xs">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-mono text-xs font-semibold">{offer.trackingCode}</p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {receiver?.name ?? 'Receiver'} · {destination?.placeName ?? 'Destination'}
                              </p>
                              {offer.details?.category && (
                                <p className="mt-0.5 text-[10px] text-muted-foreground">
                                  Category: {offer.details.category}
                                </p>
                              )}
                            </div>
                            <Badge variant="outline" className={cn('text-[10px]', statusClass(offer.status))}>{statusLabel(offer.status)}</Badge>
                          </div>
                          <p className="mt-1.5 text-[10px] text-muted-foreground">
                            Created {timeAgo(offer.createdAt)} · {offer.deliveryType}
                          </p>
                          {activeTransfer && (
                            <p className="mt-0.5 text-[10px] text-muted-foreground">
                              Transfer: {TRANSFER_RULE_LABEL[activeTransfer.ruleType] ?? activeTransfer.ruleType} · {TRANSFER_STATUS_LABEL[activeTransfer.status] ?? activeTransfer.status}
                            </p>
                          )}
                          <div className="mt-3 flex gap-2">
                            <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => setViewOffer(offer)}>
                              View details
                            </Button>
                            {!isPassengerOnly && activeTransfer && activeTransfer.status === 'PENDING' && activeTransfer.ruleType === 'AUTO' && (
                              <Button
                                size="sm"
                                className="flex-1 bg-primary text-white hover:bg-primary/90"
                                disabled={busyId === offer.id || busyId === activeTransfer.id}
                                onClick={() =>
                                  setCodePrompt({
                                    transfer: activeTransfer,
                                    title: `Accept ${offer.trackingCode}`,
                                    description: 'Confirm acceptance and optionally scan or enter a physical sticker tag ID.',
                                  })
                                }
                              >
                                {busyId === activeTransfer.id ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                                Accept
                              </Button>
                            )}
                            {!isPassengerOnly && activeTransfer && activeTransfer.status === 'PENDING' && activeTransfer.ruleType === 'SECURE' && (
                              <Button
                                size="sm"
                                className="flex-1 bg-primary text-white hover:bg-primary/90"
                                onClick={() => setCodePrompt({ transfer: activeTransfer, title: 'Accept code-protected transfer', description: 'This transfer is code protected. Ask the sender for the 8-character code.' })}
                              >
                                <KeyRound className="size-3.5" /> Enter code
                              </Button>
                            )}
                            {!isPassengerOnly && activeTransfer && activeTransfer.status === 'PENDING' && activeTransfer.ruleType === 'CONFIRM' && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1 gap-1.5"
                                disabled={busyId === activeTransfer.id}
                                onClick={() => void requestConfirm(activeTransfer)}
                              >
                                {busyId === activeTransfer.id && <Loader2 className="size-3.5 animate-spin" />}
                                Request
                              </Button>
                            )}
                            {!isPassengerOnly && activeTransfer && activeTransfer.status === 'REQUESTED' && (
                              <Badge variant="outline" className="flex-1 items-center justify-center border-violet-200 bg-violet-50 text-[10px] text-violet-700">
                                Requested
                              </Badge>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              )}

              {tab === 'incoming' && (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] text-muted-foreground">
                      Everything addressed to your office. Driver-held packages can be claimed directly.
                    </p>
                    {!isPassengerOnly && selectedIncoming.length > 0 && (
                      <Button
                        size="sm"
                        className="shrink-0 bg-primary text-white hover:bg-primary/90"
                        disabled={Boolean(busyId?.startsWith('claim-'))}
                        onClick={() => void claimIncoming(selectedIncoming)}
                      >
                        {Boolean(busyId?.startsWith('claim-')) ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                        Claim {selectedIncoming.length}
                      </Button>
                    )}
                  </div>
                  {incomingOffice.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="text-xs font-medium text-muted-foreground">No packages are coming to your office.</p>
                      <p className="mt-1 text-[11px] text-muted-foreground/75">Packages addressed here will appear here.</p>
                    </div>
                  ) : (
                    incomingOffice.map((pkg) => {
                      const item = toPackageItem(pkg, meId)
                      const claimable = isOfficeClaimable(item)
                      const directions = packageOfficeDirections(item, workspace.office?.officeLocationId)
                      const receiver = pkg.people.find((person) => person.role === 'RECEIVER')
                      const destination = pkg.locations.find((location) => location.type === 'DESTINATION')
                      const selected = selectedIncoming.includes(pkg.id)
                      return (
                        <div key={pkg.id} className="rounded-xl border border-border bg-card p-3 shadow-2xs">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-start gap-2">
                              {!isPassengerOnly && claimable && (
                                <input
                                  type="checkbox"
                                  className="mt-0.5 size-4 shrink-0 accent-primary"
                                  checked={selected}
                                  onChange={() => toggleIncoming(pkg.id)}
                                  aria-label={`Select ${pkg.trackingCode}`}
                                />
                              )}
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-semibold">{pkg.trackingCode}</p>
                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                  {receiver?.name ?? 'Receiver'} · {destination?.placeName ?? 'Destination'}
                                </p>
                                {pkg.details?.category && (
                                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                                    Category: {pkg.details.category}
                                  </p>
                                )}
                                {directions.outgoing && (
                                  <p className="mt-0.5 text-[10px] text-muted-foreground">Also created from your office</p>
                                )}
                              </div>
                            </div>
                            <Badge variant="outline" className={cn('shrink-0 text-[10px]', statusClass(pkg.status))}>
                              {statusLabel(pkg.status)}
                            </Badge>
                          </div>
                          <div className="mt-3 flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 text-xs"
                              onClick={() => setViewTransferPackage(item)}
                            >
                              View details
                            </Button>
                            {!isPassengerOnly && claimable && (
                              <Button
                                size="sm"
                                className="flex-1 bg-primary text-white hover:bg-primary/90"
                                disabled={busyId === `claim-${pkg.id}`}
                                onClick={() => void claimIncoming([pkg.id])}
                              >
                                {busyId === `claim-${pkg.id}` ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                                Claim
                              </Button>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                  <OfficePager
                    page={workspace.officeIncomingPage}
                    totalPages={workspace.officeIncomingTotalPages}
                    totalCount={workspace.officeIncomingTotalCount}
                    onNavigate={(page) => workspace.goToOfficeQueuePage('incoming', page)}
                  />
                </div>
              )}

              {tab === 'outgoing' && (
                <div className="flex flex-col gap-2.5">
                  <p className="text-[11px] text-muted-foreground">
                    Everything created from your office, including packages already handed to drivers.
                  </p>
                  {outgoingOffice.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="text-xs font-medium text-muted-foreground">Nothing created from your office yet.</p>
                      <p className="mt-1 text-[11px] text-muted-foreground/75">Packages you create here will stay visible in this tab.</p>
                    </div>
                  ) : (
                    outgoingOffice.map((pkg) => {
                      const item = toPackageItem(pkg, meId)
                      const sender = pkg.people.find((person) => person.role === 'SENDER')
                      const destination = pkg.locations.find((location) => location.type === 'DESTINATION')
                      const directions = packageOfficeDirections(item, workspace.office?.officeLocationId)
                      return (
                        <div key={pkg.id} className="rounded-xl border border-border bg-card p-3 shadow-2xs">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-semibold">{pkg.trackingCode}</p>
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                {sender?.name ?? 'Sender'} → {destination?.placeName ?? 'Destination'}
                              </p>
                              {pkg.details?.category && (
                                <p className="mt-0.5 text-[10px] text-muted-foreground">
                                  Category: {pkg.details.category}
                                </p>
                              )}
                              {directions.incoming && (
                                <p className="mt-0.5 text-[10px] text-muted-foreground">Also coming to your office</p>
                              )}
                            </div>
                            <Badge variant="outline" className={cn('shrink-0 text-[10px]', statusClass(pkg.status))}>
                              {statusLabel(pkg.status)}
                            </Badge>
                          </div>
                          <div className="mt-3">
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full text-xs"
                              onClick={() => setViewTransferPackage(item)}
                            >
                              View details
                            </Button>
                          </div>
                        </div>
                      )
                    })
                  )}
                  <OfficePager
                    page={workspace.officeOutgoingPage}
                    totalPages={workspace.officeOutgoingTotalPages}
                    totalCount={workspace.officeOutgoingTotalCount}
                    onNavigate={(page) => workspace.goToOfficeQueuePage('outgoing', page)}
                  />
                </div>
              )}
            </div>
          </aside>
        </>
      )}

      <ConfirmDialog
        open={!isPassengerOnly && Boolean(confirm)}
        title={confirm?.title ?? ''}
        description={confirm?.description}
        confirmLabel={confirm?.label}
        busy={busyId === 'confirm'}
        onConfirm={() => void confirmRun()}
        onClose={() => setConfirm(null)}
      />
      <AcceptTransferDialog
        key={codePrompt ? `accept-${codePrompt.transfer.id}` : 'none'}
        open={!isPassengerOnly && Boolean(codePrompt)}
        title={codePrompt?.title ?? ''}
        description={codePrompt?.description}
        requireTransferCode={codePrompt?.transfer.ruleType === 'SECURE'}
        confirmLabel={codePrompt?.transfer.ruleType === 'SECURE' ? 'Verify & accept' : 'Accept transfer'}
        busy={busyId === codePrompt?.transfer.id}
        onConfirm={(payload) => {
          if (codePrompt) void acceptWithOptionalTag(codePrompt.transfer, payload)
        }}
        onClose={() => setCodePrompt(null)}
      />
      <PackageDetail item={viewOffer ? toPackageItem(viewOffer, meId) : null} onClose={() => setViewOffer(null)} />
      <PackageDetail item={viewTransferPackage} onClose={() => setViewTransferPackage(null)} />

      {/* Transfer packages list drawer */}
      {viewTransferPackages && (
        <>
          <div className="fixed inset-0 z-[70] bg-foreground/20" onClick={() => setViewTransferPackages(null)} aria-hidden="true" />
          <aside className="fixed inset-y-0 left-0 z-[70] flex w-full max-w-md flex-col border-r border-border bg-card shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-border p-5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Transfer packages</p>
                <h2 className="mt-1 text-lg font-semibold">{viewTransferPackages.packages.length} package{viewTransferPackages.packages.length !== 1 ? 's' : ''}</h2>
                <Badge variant="outline" className={cn('mt-1 text-[10px]', RULE_TONE[viewTransferPackages.ruleType])}>
                  {TRANSFER_RULE_LABEL[viewTransferPackages.ruleType]}
                </Badge>
              </div>
              <button onClick={() => setViewTransferPackages(null)} className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted" aria-label="Close">
                <X className="size-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <div className="flex flex-col gap-2">
                {viewTransferPackages.packages.map((link) => {
                  const pkg = findPackageForTransfer(link.packageId)
                  return (
                    <div key={link.id} className="rounded-xl border border-border p-3">
                      {pkg ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-mono text-xs font-semibold">{pkg.trackingCode}</p>
                            <Badge variant="outline" className={cn('text-[10px]', statusClass(pkg.status))}>
                              {statusLabel(pkg.status)}
                            </Badge>
                          </div>
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {pkg.receiver} · {pkg.origin} → {pkg.destination}
                          </p>
                          <Button
                            size="sm"
                            variant="outline"
                            className="mt-2 w-full"
                            onClick={() => { setViewTransferPackage(pkg); setViewTransferPackages(null) }}
                          >
                            View details
                          </Button>
                        </>
                      ) : (
                        <p className="font-mono text-[10px] text-muted-foreground">{link.packageId}</p>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </aside>
        </>
      )}
    </>
  )
}

function TransferRow({ transfer, note }: { transfer: Transfer; note?: string }) {
  return (
    <div className="rounded-xl border border-border p-3">
      <TransferHeader transfer={transfer} />
      {note && <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">{note}</p>}
    </div>
  )
}

function TransferHeader({ transfer }: { transfer: Transfer }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="flex flex-wrap items-center gap-2 font-mono text-xs font-semibold">
          Transfer · {transfer.packages.length} package{transfer.packages.length === 1 ? '' : 's'}
        </p>
        <p className="mt-1 text-[10px] text-muted-foreground">
          {ACCEPTOR_LABEL[transfer.acceptorType] ?? transfer.acceptorType} · created {timeAgo(transfer.createdAt)}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1">
        <Badge variant="outline" className={cn('text-[9px]', RULE_TONE[transfer.ruleType])}>{TRANSFER_RULE_LABEL[transfer.ruleType]}</Badge>
        <Badge variant="outline" className="font-mono text-[9px] text-muted-foreground">{TRANSFER_STATUS_LABEL[transfer.status]}</Badge>
      </div>
    </div>
  )
}
