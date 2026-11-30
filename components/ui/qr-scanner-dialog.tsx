'use client'

import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { Camera, CameraOff, QrCode, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

interface QrScannerDialogProps {
  open: boolean
  onClose: () => void
  onScan: (rawValue: string) => void
  title?: string
  description?: string
  placeholder?: string
}

export function QrScannerDialog({
  open,
  onClose,
  onScan,
  title = 'Scan QR code',
  description = 'Point your camera at a package sticker or Twese QR code, or use a USB scanner below.',
  placeholder = 'Paste or scan code / 6-char tag ID…',
}: QrScannerDialogProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const scannedRef = useRef(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [cameraReady, setCameraReady] = useState(false)
  const [manualValue, setManualValue] = useState('')

  useEffect(() => {
    if (!open) {
      scannedRef.current = false
      setCameraReady(false)
      setCameraError(null)
      setManualValue('')
      return
    }

    let cancelled = false
    let rafId = 0
    let stream: MediaStream | null = null

    const finishScan = (raw: string) => {
      const trimmed = raw.trim()
      if (!trimmed || scannedRef.current) return
      scannedRef.current = true
      onScan(trimmed)
      onClose()
    }

    async function startCamera() {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is not available in this browser. Use a USB scanner or enter the code below.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play()
        setCameraReady(true)

        const NativeDetector = (window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>
          }
        }).BarcodeDetector
        const detector = NativeDetector ? new NativeDetector({ formats: ['qr_code'] }) : null

        const tick = async () => {
          if (cancelled || scannedRef.current) return
          const v = videoRef.current
          if (v && v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            if (detector) {
              try {
                const hits = await detector.detect(v)
                const raw = hits[0]?.rawValue
                if (raw) {
                  finishScan(raw)
                  return
                }
              } catch {
                // Fall back to jsQR below
              }
            }
            const canvas = canvasRef.current
            if (canvas) {
              canvas.width = v.videoWidth
              canvas.height = v.videoHeight
              const ctx = canvas.getContext('2d', { willReadFrequently: true })
              if (ctx) {
                ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
                const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: 'dontInvert',
                })
                if (decoded?.data) {
                  finishScan(decoded.data)
                  return
                }
              }
            }
          }
          rafId = requestAnimationFrame(() => {
            void tick()
          })
        }

        rafId = requestAnimationFrame(() => {
          void tick()
        })
      } catch {
        if (!cancelled) {
          setCameraError('Could not access camera. Check browser permissions or use the input below.')
        }
      }
    }

    void startCamera()

    return () => {
      cancelled = true
      if (rafId) cancelAnimationFrame(rafId)
      if (stream) {
        stream.getTracks().forEach((t) => t.stop())
      }
    }
  }, [open, onClose, onScan])

  function submitManual() {
    const trimmed = manualValue.trim()
    if (!trimmed) return
    onScan(trimmed)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="size-4 text-primary" />
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-xl border border-border bg-black/95 aspect-square max-h-72 w-full flex items-center justify-center">
            {cameraError ? (
              <div className="flex flex-col items-center gap-2 px-6 text-center text-xs text-muted-foreground">
                <CameraOff className="size-8 text-muted-foreground/70" />
                <p>{cameraError}</p>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
                {!cameraReady && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-xs text-white/80">
                    <Camera className="size-6 animate-pulse" />
                    <span>Starting camera…</span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="size-48 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                </div>
              </>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              submitManual()
            }}
            className="flex gap-2"
          >
            <Input
              value={manualValue}
              onChange={(e) => setManualValue(e.target.value)}
              placeholder={placeholder}
              className="font-mono text-sm"
              autoFocus
            />
            <Button type="submit" disabled={!manualValue.trim()} className="shrink-0">
              Use
            </Button>
          </form>

          <div className="flex justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} className="gap-1.5">
              <X className="size-3.5" />
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
