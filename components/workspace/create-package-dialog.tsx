'use client'

import { PhoneInputWithCountry, isValidPhoneNumber, areSamePhoneNumbers } from '@/components/common/PhoneInputWithCountry'
import { useState, useRef, useEffect, useCallback } from 'react'
import { Loader2, PackagePlus, X, MapPin, Building2, ImagePlus, Film, RotateCcw } from 'lucide-react'
import { toast } from 'react-toastify'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useWorkspace } from '@/lib/store'
import { useAuth } from '@/lib/auth'
import type { CompanyOffice, DeliveryType, TransferRuleType } from '@/lib/types'
import { cn } from '@/lib/utils'
import { fetchOffices, searchLocations, uploadFile } from '@/lib/api'
import type { TripLocation } from '@/lib/api'
import { CodeRevealDialog } from './dialogs'
import { TagCredentialInput, type TagCredentialValue } from './tag-credential-input'

const TRANSFER_RULES: Array<{ value: TransferRuleType | 'NONE'; label: string; hint: string }> = [
  { value: 'NONE', label: 'No transfer', hint: 'Package stays in your custody' },
  { value: 'AUTO', label: 'Auto', hint: 'Anyone can accept' },
  { value: 'SECURE', label: 'Code protected', hint: '8-char code required' },
  { value: 'CONFIRM', label: 'Two-step', hint: 'Request → owner confirms' },
]

// Mirrors the Android package form so workers see the same category choices.
const PACKAGE_CATEGORIES = [
  'Electronics',
  'Clothing',
  'Food & Perishables',
  'Documents',
  'Medical Supplies',
  'Sports Equipment',
  'Auto Parts',
  'Books & Stationery',
  'Fragile Items',
  'Other',
]

function num(value: string): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return `pkg-${crypto.randomUUID()}`
  return `pkg-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

// Location display name: prefer custom_name, fall back to google_place_name, then code
function locationDisplayName(loc: TripLocation): string {
  return loc.custom_name || loc.google_place_name || loc.code || `Location #${loc.id}`
}

// The origin is locked to the worker's assigned office — display its location name.
function officeLocationName(office: CompanyOffice | null): string {
  if (!office) return ''
  return office.customName || office.googlePlaceName || office.name || office.address || office.city || ''
}

function officeBaseName(office: CompanyOffice | null): string {
  return office?.name || office?.companyName || ''
}

// Mirrors the backend's accepted MIME list (POST /api/files/upload).
const ACCEPTED_MEDIA = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/heic',
  'video/mp4',
  'video/quicktime',
  'video/webm',
].join(',')

const MAX_MEDIA_BYTES = 100 * 1024 * 1024 // 100 MB — backend limit

interface MediaAttachment {
  id: string
  file: File
  previewUrl: string
  /** Set once the backend has stored the file and returned a mediaId. */
  mediaId: string | null
  uploading: boolean
  error: string | null
}

function newAttachmentId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `att-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function LocationSuggestionInput({
  value,
  onChange,
  onLocationSelect,
  placeholder,
  icon,
}: {
  value: string
  onChange: (v: string) => void
  onLocationSelect?: (loc: TripLocation) => void
  placeholder: string
  icon?: React.ReactNode
}) {
  const [showDropdown, setShowDropdown] = useState(false)
  const [results, setResults] = useState<TripLocation[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const requestRef = useRef(0)

  const doSearch = useCallback((q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    const request = ++requestRef.current
    if (!q.trim()) {
      setResults([])
      setSearchError(null)
      setSearching(false)
      return
    }
    setSearchError(null)
    setSearching(true)
    debounceRef.current = setTimeout(async () => {
      try {
        const locs = await searchLocations(q, 15)
        if (requestRef.current !== request) return
        setResults(locs)
      } catch (error) {
        if (requestRef.current !== request) return
        const aborted = error instanceof Error && error.name === 'AbortError'
        if (!aborted) {
          setResults([])
          setSearchError(error instanceof Error ? error.message : 'Location search failed')
        }
      } finally {
        if (requestRef.current === request) setSearching(false)
      }
    }, 250)
  }, [])

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      // Ignore any in-flight search response after unmount.
      requestRef.current += 1
    }
  }, [])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            {icon}
          </span>
        )}
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          className={`flex h-11 w-full rounded-xl border border-border bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:text-sm ${icon ? 'pl-10 sm:pl-9' : ''}`}
          onFocus={() => setShowDropdown(true)}
          onChange={(e) => {
            onChange(e.target.value)
            doSearch(e.target.value)
            setShowDropdown(true)
          }}
        />
      </div>
      {showDropdown && (results.length > 0 || searching || searchError) && (
        <div className="absolute inset-x-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl">
          <div className="max-h-52 overflow-y-auto py-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {searching && results.length === 0 && !searchError && (
              <div className="px-3 py-2 text-xs text-muted-foreground">Searching cavgotrips…</div>
            )}
            {searchError && (
              <div className="px-3 py-2 text-xs text-destructive">
                {searchError} — try again
              </div>
            )}
            {!searching && !searchError && results.length === 0 && value.trim() && (
              <div className="px-3 py-2 text-xs text-muted-foreground">No cavgotrips locations found</div>
            )}
            {results.map((loc) => {
              const name = locationDisplayName(loc)
              const sub = [loc.district, loc.province].filter(Boolean).join(', ')
              return (
                <button
                  key={loc.id}
                  type="button"
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs text-popover-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none cursor-pointer"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    onChange(name)
                    if (onLocationSelect) onLocationSelect(loc)
                    setShowDropdown(false)
                  }}
                >
                  <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 flex flex-col">
                    <span className="truncate font-medium text-popover-foreground">{name}</span>
                    {sub && <span className="truncate text-[11px] text-muted-foreground">{sub}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export function CreatePackageDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const workspace = useWorkspace()
  const { token } = useAuth()
  const { createPackage, bindPackageCredential } = workspace
  const [tagCredential, setTagCredential] = useState<TagCredentialValue | null>(null)
  const isPassengerOnly = workspace.isPassengerOnly
  const [busy, setBusy] = useState(false)
  // Web always creates FIXED_ROUTE packages (the Android app handles OPEN).
  const deliveryType: DeliveryType = 'FIXED_ROUTE'
  const [ruleType, setRuleType] = useState<TransferRuleType | 'NONE'>('AUTO')
  // Track whether transfer rules panel is expanded
  const activeRule = TRANSFER_RULES.find((r) => r.value === ruleType) ?? TRANSFER_RULES[0]

  const [senderName, setSenderName] = useState('')
  const [senderPhone, setSenderPhone] = useState('')
  const [receiverName, setReceiverName] = useState('')
  const [receiverPhone, setReceiverPhone] = useState('')
  // The origin is not pickable — it is always the worker's assigned office.
  const office = workspace.office
  const originName = officeLocationName(office)
  const originCoords: [number, number] =
    office?.latitude != null && office?.longitude != null ? [office.latitude, office.longitude] : [0, 0]
  const originPlaceId = office?.placeId ?? null
  const originOfficeLocationId = office?.officeLocationId ?? null
  const [destName, setDestName] = useState('')
  // Only a location picked from cavgotrips search counts — free text has no coordinates.
  const [destSelected, setDestSelected] = useState(false)
  const [destCoords, setDestCoords] = useState<[number, number]>([0, 0])
  const [destPlaceId, setDestPlaceId] = useState<string | null>(null)
  // When the destination is one of our offices, attach its stable location id so
  // that office's workers see the package in their incoming queue immediately.
  const [companyOffices, setCompanyOffices] = useState<CompanyOffice[]>([])
  const [destOfficeLocationId, setDestOfficeLocationId] = useState<string | null>(null)
  const companyId = workspace.companyId
  const [weight, setWeight] = useState('')
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [fragile, setFragile] = useState(false)

  const [reveal, setReveal] = useState<{ code: string | null } | null>(null)
  // One key per unchanged draft: retries after a timeout reuse it, but edits
  // start a new draft so the backend cannot replay a stale response.
  const idempotencyRef = useRef<string | null>(null)
  const idempotencySignatureRef = useRef<string | null>(null)

  // ── Media attachments ────────────────────────────────────────────────────
  // Uploads start as soon as a file is picked; submit waits for every upload
  // and only sends mediaIds that came back successfully.
  const [attachments, setAttachments] = useState<MediaAttachment[]>([])
  const attachmentsRef = useRef<MediaAttachment[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const isDemo = token === 'demo-token'
  const isUploading = attachments.some((a) => a.uploading)
  const hasFailedUploads = attachments.some((a) => !a.uploading && !a.mediaId)

  useEffect(() => {
    attachmentsRef.current = attachments
  }, [attachments])

  // Object URLs live as long as the dialog; revoke them on unmount so previews
  // never leak memory across package creations.
  useEffect(() => {
    return () => {
      attachmentsRef.current.forEach((a) => URL.revokeObjectURL(a.previewUrl))
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!companyId || !token || token === 'demo-token') {
      setCompanyOffices([])
      return
    }
    void fetchOffices(token, companyId)
      .then((offices) => {
        if (active) setCompanyOffices(offices)
      })
      .catch(() => {
        // Offices are only used to tag a searched location as a company office.
        if (active) setCompanyOffices([])
      })
    return () => {
      active = false
    }
  }, [companyId, token])

  const startUpload = useCallback(
    async (attachment: MediaAttachment) => {
      if (!token) {
        setAttachments((prev) =>
          prev.map((a) =>
            a.id === attachment.id ? { ...a, uploading: false, error: 'Session expired — sign in again' } : a,
          ),
        )
        return
      }
      try {
        const { mediaId } = await uploadFile(token, attachment.file, 'package-media')
        setAttachments((prev) =>
          prev.map((a) => (a.id === attachment.id ? { ...a, mediaId, uploading: false, error: null } : a)),
        )
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Upload failed'
        setAttachments((prev) =>
          prev.map((a) => (a.id === attachment.id ? { ...a, uploading: false, error: message } : a)),
        )
        toast.error(`${attachment.file.name}: ${message}`)
      }
    },
    [token],
  )

  function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    if (isDemo) {
      toast.info('Photo uploads are disabled in demo mode')
      return
    }
    const allowed = new Set(ACCEPTED_MEDIA.split(','))
    const additions: MediaAttachment[] = []
    Array.from(files).forEach((file) => {
      if (!allowed.has(file.type)) {
        toast.error(`${file.name}: unsupported file type`)
        return
      }
      if (file.size > MAX_MEDIA_BYTES) {
        toast.error(`${file.name} is larger than 100 MB`)
        return
      }
      additions.push({
        id: newAttachmentId(),
        file,
        previewUrl: URL.createObjectURL(file),
        mediaId: null,
        uploading: true,
        error: null,
      })
    })
    if (additions.length === 0) return
    setAttachments((prev) => [...prev, ...additions])
    additions.forEach((attachment) => void startUpload(attachment))
  }

  function retryUpload(attachment: MediaAttachment) {
    const next = { ...attachment, uploading: true, error: null }
    setAttachments((prev) => prev.map((a) => (a.id === attachment.id ? next : a)))
    void startUpload(next)
  }

  function removeAttachment(attachment: MediaAttachment) {
    URL.revokeObjectURL(attachment.previewUrl)
    setAttachments((prev) => prev.filter((a) => a.id !== attachment.id))
  }

  function clearAttachments() {
    attachmentsRef.current.forEach((a) => URL.revokeObjectURL(a.previewUrl))
    setAttachments([])
  }

  const sameSenderReceiverPhone = Boolean(
    senderPhone.trim() && receiverPhone.trim() && areSamePhoneNumbers(senderPhone, receiverPhone),
  )

  const valid = Boolean(
    office &&
    senderName.trim() &&
    isValidPhoneNumber(senderPhone) &&
    receiverName.trim() &&
    isValidPhoneNumber(receiverPhone) &&
    !sameSenderReceiverPhone &&
    destName.trim() &&
    destSelected &&
    tagCredential?.credential.trim()
  )

  async function submit() {
    if (isPassengerOnly) {
      toast.error('Passenger-only vehicles can review trips only and cannot create packages.')
      return
    }
    if (sameSenderReceiverPhone) {
      toast.error('Sender and receiver cannot have the same phone number.')
      return
    }
    if (!valid || busy || !office) return
    if (isUploading) {
      toast.info('Photos are still uploading — please wait a moment')
      return
    }
    if (hasFailedUploads) {
      toast.error('Remove or retry the failed uploads before creating the package')
      return
    }
    setBusy(true)
    try {
      const media = attachments
        .map((a) => a.mediaId)
        .filter((id): id is string => Boolean(id))
        .map((mediaId) => ({ mediaId }))
      const input = {
        deliveryType,
        sender: { role: 'SENDER' as const, name: senderName.trim(), phone: senderPhone.trim() },
        receiver: { role: 'RECEIVER' as const, name: receiverName.trim(), phone: receiverPhone.trim() },
        origin: { type: 'ORIGIN' as const, latitude: originCoords[0], longitude: originCoords[1], placeName: originName.trim(), placeId: originPlaceId, officeLocationId: originOfficeLocationId },
        destination: { type: 'DESTINATION' as const, latitude: destCoords[0], longitude: destCoords[1], placeName: destName.trim(), placeId: destPlaceId, officeLocationId: destOfficeLocationId },
        details: {
          weight: weight ? num(weight) : null,
          category: category.trim() || null,
          description: description.trim() || null,
          fragile,
          media: media.length > 0 ? media : null,
        },
        transferRuleType: ruleType === 'NONE' ? null : ruleType,
      }
      const trimmedTag = tagCredential?.credential.trim() ?? ''
      const signature = JSON.stringify({ ...input, tag: trimmedTag })
      if (!idempotencyRef.current || idempotencySignatureRef.current !== signature) {
        idempotencyRef.current = newIdempotencyKey()
        idempotencySignatureRef.current = signature
      }
      const idemKey = idempotencyRef.current
      const result = await createPackage({
        ...input,
        idempotencyKey: idemKey,
        credential: trimmedTag
          ? {
              credential: trimmedTag,
              source: tagCredential!.source,
              idempotencyKey: idemKey,
            }
          : null,
      })
      idempotencyRef.current = null
      idempotencySignatureRef.current = null
      setTagCredential(null)
      clearAttachments()
      // Only a SECURE transfer produces a code worth revealing — NONE/AUTO
      // have nothing to show, so keep the dialog closed for those.
      if (result.secureCode) {
        setReveal({ code: result.secureCode })
      } else {
        onClose()
      }
    } catch {
      /* error toasted by the store */
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
        <DialogContent className="max-h-[92vh] overflow-y-auto p-5 sm:max-w-xl">
          <DialogHeader className="pb-1">
            <DialogTitle className="text-base font-semibold">New package</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Sender</p>
                  <span className="text-[10px] font-medium text-rose-500">*</span>
                </div>
                <Input
                  placeholder="Name *"
                  value={senderName}
                  onChange={(event) => setSenderName(event.target.value)}
                  required
                />
                <PhoneInputWithCountry
                  value={senderPhone}
                  onChange={setSenderPhone}
                  defaultCountry="RW"
                  aria-label="Sender phone number"
                  required
                  disabled={busy}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Receiver</p>
                  <span className="text-[10px] font-medium text-rose-500">*</span>
                </div>
                <Input
                  placeholder="Name *"
                  value={receiverName}
                  onChange={(event) => setReceiverName(event.target.value)}
                  required
                />
                <PhoneInputWithCountry
                  value={receiverPhone}
                  onChange={setReceiverPhone}
                  defaultCountry="RW"
                  aria-label="Receiver phone number"
                  required
                  disabled={busy}
                />
                {sameSenderReceiverPhone && (
                  <p className="text-[11px] font-medium text-rose-500">
                    Sender and receiver cannot have the same phone number
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-medium text-muted-foreground">Origin</p>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                    <Building2 className="size-3.5" />
                  </span>
                  <Input
                    value={office ? officeLocationName(office) : 'Loading office…'}
                    readOnly
                    disabled={!office}
                    className="pl-9 text-base sm:text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Destination</p>
                  {destSelected && destOfficeLocationId && (
                    <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                      Company office
                    </span>
                  )}
                </div>
                <LocationSuggestionInput
                  value={destName}
                  onChange={(value) => {
                    setDestName(value)
                    setDestSelected(false)
                    setDestOfficeLocationId(null)
                    setDestCoords([0, 0])
                    setDestPlaceId(null)
                  }}
                  onLocationSelect={(loc) => {
                    setDestCoords([loc.latitude, loc.longitude])
                    setDestPlaceId(loc.place_id ?? null)
                    setDestSelected(true)
                    const matchingOffice = companyOffices.find(
                      (o) => o.locationId != null && String(o.locationId) === String(loc.id),
                    )
                    setDestOfficeLocationId(matchingOffice?.officeLocationId ?? null)
                  }}
                  placeholder="Search drop-off location"
                  icon={<MapPin className="size-3.5" />}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-medium text-muted-foreground">Details</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <Input placeholder="Weight (kg)" value={weight} onChange={(event) => setWeight(event.target.value)} />
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    aria-label="Category"
                  >
                    <option value="">Category</option>
                    {PACKAGE_CATEGORIES.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </div>
                <label className="mt-0.5 inline-flex w-fit items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                  <input type="checkbox" checked={fragile} onChange={(event) => setFragile(event.target.checked)} className="size-3.5 accent-primary" />
                  Fragile item
                </label>
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-medium text-muted-foreground">Description</p>
                <textarea
                  rows={2}
                  placeholder="Item notes (optional)"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="min-h-[62px] w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 sm:text-sm"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between rounded-lg border border-dashed border-border px-3 py-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Photos &amp; videos{' '}
                  {attachments.length > 0 && (
                    <span className="text-foreground">({attachments.length})</span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isDemo}
                  title={isDemo ? 'Photo uploads are disabled in demo mode' : undefined}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <ImagePlus className="size-3.5" />
                  Attach
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_MEDIA}
                multiple
                className="hidden"
                onChange={(event) => {
                  addFiles(event.target.files)
                  event.target.value = ''
                }}
              />
              {attachments.length > 0 && (
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {attachments.map((attachment) => (
                    <div
                      key={attachment.id}
                      className="relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
                    >
                      {attachment.file.type.startsWith('video/') ? (
                        <div className="flex size-full flex-col items-center justify-center gap-1 p-1 text-muted-foreground">
                          <Film className="size-4" />
                          <span className="line-clamp-2 text-center text-[9px] leading-tight">
                            {attachment.file.name}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={attachment.previewUrl}
                          alt={attachment.file.name}
                          className="size-full object-cover"
                        />
                      )}
                      {attachment.uploading && (
                        <div className="absolute inset-0 grid place-items-center bg-black/40">
                          <Loader2 className="size-4 animate-spin text-white" />
                        </div>
                      )}
                      {!attachment.uploading && attachment.error && (
                        <button
                          type="button"
                          onClick={() => retryUpload(attachment)}
                          title={attachment.error}
                          className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-rose-950/70 p-1 text-center text-[9px] font-medium text-white"
                        >
                          <RotateCcw className="size-3.5" />
                          Retry
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeAttachment(attachment)}
                        aria-label={`Remove ${attachment.file.name}`}
                        className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {isUploading && (
                <p className="text-[10px] text-muted-foreground">
                  Uploading {attachments.filter((a) => a.uploading).length} file(s)…
                </p>
              )}
              {hasFailedUploads && (
                <p className="text-[10px] text-rose-500">
                  Some uploads failed — tap thumbnail to retry or remove.
                </p>
              )}
            </div>

            <TagCredentialInput
              value={tagCredential}
              onChange={setTagCredential}
              disabled={busy}
              label="Physical sticker / NexID code *"
              helper=""
            />

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">Transfer rule</p>
                <span className="truncate text-[10px] text-muted-foreground">{activeRule.hint}</span>
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1 sm:grid-cols-4">
                {TRANSFER_RULES.map((rule) => {
                  const active = ruleType === rule.value
                  return (
                    <button
                      key={rule.value}
                      type="button"
                      disabled={busy}
                      onClick={() => setRuleType(rule.value)}
                      className={cn(
                        'rounded-lg px-2 py-1.5 text-center text-[11px] font-medium transition-all cursor-pointer',
                        active
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:bg-background/70 hover:text-foreground',
                      )}
                    >
                      {rule.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              className="gap-2 bg-primary text-white hover:bg-primary/90"
              disabled={!valid || busy || isUploading}
              onClick={() => void submit()}
            >
              {busy && <Loader2 className="size-3.5 animate-spin" />}
              <PackagePlus className="size-3.5" />
              Create package
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CodeRevealDialog
        open={Boolean(reveal)}
        title="Secure transfer code — save this once"
        description={reveal?.code ? 'Share this code with the worker or driver who will accept the transfer. It will not be shown again.' : ''}
        code={reveal?.code ?? null}
        onClose={() => {
          setReveal(null)
          onClose()
        }}
      />
    </>
  )
}
