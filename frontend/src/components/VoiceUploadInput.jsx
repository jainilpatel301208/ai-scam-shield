import { useState } from 'react'
import { FileAudio, Upload, X } from 'lucide-react'
import { Button } from './ui/Button'
import { useLanguage } from '../i18n/LanguageContext'

const AUDIO_LANGUAGE_HINTS = [
  { id: 'auto', en: 'Auto-detect (EN / HI / MR)', hi: 'स्वतः पहचानें (EN / HI / MR)' },
  { id: 'hi', en: 'Hindi (हिंदी)', hi: 'हिंदी' },
  { id: 'mr', en: 'Marathi (मराठी)', hi: 'मराठी' },
  { id: 'en', en: 'English', hi: 'अंग्रेज़ी (English)' },
]

export function VoiceUploadInput({
  audioFile,
  audioPreviewUrl,
  languageHint,
  onChangeLanguageHint,
  onSelectFile,
  onClearFile,
}) {
  const { lang, t } = useLanguage()
  const [dragActive, setDragActive] = useState(false)

  const handleDrop = (e) => {
    e.preventDefault()
    setDragActive(false)
    const dropped = e.dataTransfer.files?.[0]
    if (dropped) onSelectFile(dropped)
  }

  return (
    <div className="space-y-4">
      {!audioPreviewUrl ? (
        <label
          htmlFor="voice-upload"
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
          <p className="text-[14px] font-medium text-[#eef0f5]">{t.voice.dropAudio}</p>
          <p className="mt-1 text-[13px] text-[#7a8296]">{t.voice.audioHint}</p>
          <input
            id="voice-upload"
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.opus,.webm,.aac,.flac"
            onChange={(e) => onSelectFile(e.target.files?.[0])}
            className="sr-only"
          />
        </label>
      ) : (
        <div className="rounded-[12px] bg-[#07080d] border hairline p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-3 border-b hairline">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#1a1e28] border hairline">
                <FileAudio size={16} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-[#eef0f5]">
                  {audioFile?.name}
                </p>
                <p className="font-mono text-[12px] tabular-nums text-[#7a8296]">
                  {Math.max(1, Math.round((audioFile?.size || 0) / 1024))} KB
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onClearFile}
              aria-label="Remove uploaded audio"
            >
              <X size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>{t.analyze.remove}</span>
            </Button>
          </div>

          <audio controls src={audioPreviewUrl} className="w-full h-10" />
        </div>
      )}

      <div>
        <span className="block text-[13px] font-medium text-[#a3a9b8] mb-2">
          {t.voice.languageHintLabel}
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {AUDIO_LANGUAGE_HINTS.map((item) => {
            const selected = languageHint === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeLanguageHint(item.id)}
                className={`h-10 px-3.5 rounded-[8px] text-[13px] text-left cursor-pointer border transition-colors duration-150 ${
                  selected
                    ? 'bg-[#1a1e28] text-[#eef0f5] border-[#38bdf8]/50'
                    : 'bg-[#07080d] text-[#a3a9b8] hairline hover:bg-[#1a1e28]/60 hover:text-[#eef0f5]'
                }`}
              >
                {lang === 'hi' ? item.hi : item.en}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
