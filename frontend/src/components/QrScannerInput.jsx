import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { AlertCircle, Camera, CameraOff, Upload, X } from 'lucide-react'
import { Button } from './ui/Button'
import { useLanguage } from '../i18n/LanguageContext'

export function QrScannerInput({
  qrFile,
  qrPreviewUrl,
  expectingToReceive,
  onChangeExpectingToReceive,
  onSelectFile,
  onClearFile,
  onWebcamDecoded,
  onError,
}) {
  const { t } = useLanguage()
  const [mode, setMode] = useState('upload') // 'upload' | 'webcam'
  const [dragActive, setDragActive] = useState(false)
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const rafRef = useRef(0)

  const stopCamera = () => {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
  }

  useEffect(() => {
    return () => stopCamera()
  }, [])

  const startCamera = async () => {
    setCameraError('')
    onError?.('')

    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraError(t.qr.cameraUnsupported)
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      })
      streamRef.current = stream
      setCameraActive(true)

      requestAnimationFrame(() => {
        if (!videoRef.current) return
        videoRef.current.srcObject = stream
        videoRef.current.setAttribute('playsinline', 'true')
        videoRef.current.play().catch(() => {})
        scanLoop()
      })
    } catch {
      setCameraError(t.qr.cameraDenied)
      stopCamera()
    }
  }

  const scanLoop = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !streamRef.current) return

    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth',
      })

      if (decoded?.data) {
        stopCamera()
        onWebcamDecoded(decoded.data)
        return
      }
    }

    rafRef.current = requestAnimationFrame(scanLoop)
  }

  const handleModeSwitch = (nextMode) => {
    if (nextMode !== 'webcam') {
      stopCamera()
    }
    setCameraError('')
    setMode(nextMode)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragActive(false)
    const dropped = e.dataTransfer.files?.[0]
    if (dropped) onSelectFile(dropped)
  }

  return (
    <div className="space-y-4">
      {/* Sub-mode switcher: Upload vs Webcam */}
      <div className="inline-flex gap-1 p-1 rounded-[10px] bg-[#07080d] border hairline">
        <button
          type="button"
          onClick={() => handleModeSwitch('upload')}
          className={`inline-flex items-center gap-2 h-9 px-3 rounded-[7px] text-[13px] font-medium cursor-pointer transition-colors duration-150 ${
            mode === 'upload'
              ? 'bg-[#1a1e28] text-[#eef0f5] border hairline-strong'
              : 'text-[#a3a9b8] border border-transparent hover:text-[#eef0f5]'
          }`}
        >
          <Upload size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>{t.qr.uploadTab}</span>
        </button>

        <button
          type="button"
          onClick={() => handleModeSwitch('webcam')}
          className={`inline-flex items-center gap-2 h-9 px-3 rounded-[7px] text-[13px] font-medium cursor-pointer transition-colors duration-150 ${
            mode === 'webcam'
              ? 'bg-[#1a1e28] text-[#eef0f5] border hairline-strong'
              : 'text-[#a3a9b8] border border-transparent hover:text-[#eef0f5]'
          }`}
        >
          <Camera size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>{t.qr.webcamTab}</span>
        </button>
      </div>

      {mode === 'upload' && (
        <>
          {!qrPreviewUrl ? (
            <label
              htmlFor="qr-upload"
              onDragOver={(e) => {
                e.preventDefault()
                setDragActive(true)
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-[12px] border border-dashed px-6 py-10 text-center cursor-pointer transition-colors duration-150 ${
                dragActive
                  ? 'border-[#38bdf8] bg-[#38bdf8]/5'
                  : 'border-[#eef0f5]/15 bg-[#07080d] hover:border-[#eef0f5]/25'
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-[#1a1e28] border hairline mb-3">
                <Upload size={18} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
              </div>
              <p className="text-[14px] font-medium text-[#eef0f5]">
                {t.qr.dropQr}
              </p>
              <p className="mt-1 text-[13px] text-[#7a8296]">
                {t.qr.qrHint}
              </p>
              <input
                id="qr-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => onSelectFile(e.target.files?.[0])}
                className="sr-only"
              />
            </label>
          ) : (
            <div className="rounded-[12px] bg-[#07080d] border hairline p-3">
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b hairline">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-[#eef0f5]">
                    {qrFile?.name}
                  </p>
                  <p className="font-mono text-[12px] tabular-nums text-[#7a8296]">
                    {Math.round((qrFile?.size || 0) / 1024)} KB
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onClearFile}
                  aria-label="Remove uploaded QR image"
                >
                  <X size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>{t.analyze.remove}</span>
                </Button>
              </div>
              <img
                src={qrPreviewUrl}
                alt="Uploaded QR code preview"
                className="max-h-56 w-full rounded-[8px] object-contain bg-[#11141c]"
              />
            </div>
          )}
        </>
      )}

      {mode === 'webcam' && (
        <div className="rounded-[12px] bg-[#07080d] border hairline p-4 space-y-3">
          {cameraActive ? (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-[10px] bg-black border hairline aspect-video">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
                {/* Quiet alignment frame */}
                <div
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  aria-hidden="true"
                >
                  <div className="h-44 w-44 rounded-[12px] border-2 border-[#34d399]/75" />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-mono text-[12px] text-[#34d399]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
                  {t.qr.scanningFrames}
                </span>
                <Button type="button" size="sm" variant="secondary" onClick={stopCamera}>
                  <CameraOff size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>{t.qr.stopCamera}</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="py-6 text-center space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[8px] bg-[#1a1e28] border hairline">
                <Camera size={18} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[14px] font-medium text-[#eef0f5]">
                  {t.qr.pointCamera}
                </p>
                <p className="mt-1 text-[13px] text-[#7a8296]">
                  {t.qr.cameraHint}
                </p>
              </div>
              <Button type="button" size="sm" variant="primary" onClick={startCamera}>
                <Camera size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>{t.qr.startCamera}</span>
              </Button>
            </div>
          )}

          {cameraError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-[8px] bg-[#e5484d]/10 border border-[#e5484d]/25 px-3 py-2 text-[12px] text-[#f87171]"
            >
              <AlertCircle size={15} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
              <span>{cameraError}</span>
            </div>
          )}

          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}

      {/* Crucial UPI receive-lure context toggle */}
      <label className="flex items-start gap-2.5 rounded-[10px] bg-[#07080d] border hairline p-3 cursor-pointer">
        <input
          type="checkbox"
          checked={expectingToReceive}
          onChange={(e) => onChangeExpectingToReceive(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded-[4px] accent-[#38bdf8]"
        />
        <span className="text-[13px] leading-5 text-[#a3a9b8]">
          {t.qr.expectingReceive}
        </span>
      </label>
    </div>
  )
}
