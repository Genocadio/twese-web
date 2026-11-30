'use client'

import { useState } from 'react'
import { CheckCircle2, QrCode, Tag, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { QrScannerDialog } from '@/components/ui/qr-scanner-dialog'
import type { CredentialScanSource } from '@/lib/api'

export interface TagCredentialValue {
  credential: string
  source: CredentialScanSource
}

interface TagCredentialInputProps {
  value: TagCredentialValue | null
  onChange: (next: TagCredentialValue | null) => void
  disabled?: boolean
  label?: string
  helper?: string
}

function isQrToken(raw: string): boolean {
  const cleaned = raw.trim().replace(/^TWESE_CODE:/i, '').trim()
  return /^CRD1\./i.test(cleaned)
}

export function TagCredentialInput({
  value,
  onChange,
  disabled = false,
  label = 'Physical sticker / Tag ID (optional)',
  helper = 'Scan the NexID QR sticker or type its 6-character tag ID to bind it to this package.',
}: TagCredentialInputProps) {
  const [scannerOpen, setScannerOpen] = useState(false)

  const scannedQr = value != null && isQrToken(value.credential)

  function handleTextChange(raw: string) {
    const trimmed = raw.trim()
    if (!trimmed) {
      onChange(null)
      return
    }
    if (isQrToken(trimmed)) {
      onChange({ credential: trimmed, source: 'QR' })
    } else {
      onChange({ credential: raw.toUpperCase(), source: 'MANUAL' })
    }
  }

  function handleQrScan(raw: string) {
    const trimmed = raw.trim()
    if (!trimmed) return
    onChange({
      credential: isQrToken(trimmed) ? trimmed : trimmed.toUpperCase(),
      source: 'QR',
    })
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Tag className="size-3.5" />
          <span>{label}</span>
        </p>
        {value && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="size-3" />
            Clear
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        {scannedQr ? (
          <div className="flex h-10 flex-1 items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50/70 px-3 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
            <span className="truncate">NexID QR sticker captured</span>
          </div>
        ) : (
          <Input
            value={value?.credential ?? ''}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="e.g. 7K9P2M or scan QR sticker"
            disabled={disabled}
            className="font-mono text-sm uppercase tracking-wider"
          />
        )}
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={disabled}
          onClick={() => setScannerOpen(true)}
          title="Scan sticker QR code"
          aria-label="Scan sticker QR code"
          className="h-10 w-10 shrink-0"
        >
          <QrCode className="size-4" />
        </Button>
      </div>

      {helper && <p className="text-[10px] text-muted-foreground">{helper}</p>}

      <QrScannerDialog
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={handleQrScan}
        title="Scan package sticker QR"
        description="Scan the NexID QR code printed on the physical sticker, or enter its 6-character tag ID below."
      />
    </div>
  )
}
