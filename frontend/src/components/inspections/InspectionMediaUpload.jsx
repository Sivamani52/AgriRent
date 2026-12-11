import { useState, useEffect, useMemo, useRef } from 'react'
import { UploadCloud, X, Film, Image as ImageIcon, AlertCircle, ShieldCheck } from 'lucide-react'

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/jpg',
  'image/webp',
  'video/mp4',
  'video/webm',
]
const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024 // 50 MB (matches backend Multer limit)
const MAX_FILES_PER_SUBMISSION = 5 // matches upload.array("media", 5)

export default function InspectionMediaUpload({
  files = [],
  onFilesChange,
  uploadProgress = 0,
  isUploading = false,
  disabled = false,
}) {
  const inputRef = useRef(null)
  const [validationError, setValidationError] = useState('')

  const previews = useMemo(
    () =>
      files.map((file) => ({
        key: `${file.name}-${file.size}-${file.lastModified}`,
        name: file.name,
        sizeMB: (file.size / (1024 * 1024)).toFixed(2),
        isVideo: file.type.startsWith('video/'),
        url: URL.createObjectURL(file),
      })),
    [files]
  )

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url))
    }
  }, [previews])

  const handleFileSelect = (e) => {
    setValidationError('')
    const selected = Array.from(e.target.files || [])
    e.target.value = ''
    if (selected.length === 0) return

    const nextFiles = [...files]
    const rejectedMessages = []

    for (const file of selected) {
      if (nextFiles.length >= MAX_FILES_PER_SUBMISSION) {
        rejectedMessages.push(`Maximum ${MAX_FILES_PER_SUBMISSION} files can be uploaded per submission.`)
        break
      }
      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        rejectedMessages.push(`"${file.name}" skipped: only JPG, PNG, WEBP, MP4, or WEBM files are allowed.`)
        continue
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        rejectedMessages.push(`"${file.name}" exceeds the 50 MB size limit.`)
        continue
      }
      const isDuplicate = nextFiles.some(
        (existing) => existing.name === file.name && existing.size === file.size
      )
      if (isDuplicate) {
        rejectedMessages.push(`"${file.name}" is already selected.`)
        continue
      }
      nextFiles.push(file)
    }

    if (rejectedMessages.length > 0) {
      setValidationError(rejectedMessages.join(' '))
    }

    onFilesChange(nextFiles)
  }

  const handleRemoveFile = (idx) => {
    if (disabled || isUploading) return
    setValidationError('')
    const next = files.filter((_, i) => i !== idx)
    onFilesChange(next)
  }

  return (
    <div className="space-y-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold text-[#1e293b]">
          Inspection Photos & Videos (Optional, up to {MAX_FILES_PER_SUBMISSION} files)
        </label>
        <span className="text-[11px] text-[#64748b]">
          JPG, PNG, WEBP, MP4, WEBM &bull; Max 50 MB each
        </span>
      </div>

      {/* Picker Area */}
      <div
        onClick={() => !disabled && !isUploading && inputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-4 sm:p-5 text-center transition-colors ${
          disabled || isUploading
            ? 'border-slate-200 bg-slate-50 cursor-not-allowed opacity-60'
            : 'border-emerald-200 bg-[#f0fdf4]/50 hover:bg-[#f0fdf4] hover:border-[#22c55e] cursor-pointer'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
          onChange={handleFileSelect}
          disabled={disabled || isUploading}
          className="hidden"
        />
        <UploadCloud className="w-7 h-7 text-[#166534] mx-auto mb-1.5" />
        <p className="text-xs font-bold text-[#1e293b]">
          Click to select inspection photos or walkaround videos
        </p>
        <p className="text-[11px] text-[#64748b] mt-0.5">
          Files upload directly to AgriRent Cloudinary secure evidence storage ({files.length}/
          {MAX_FILES_PER_SUBMISSION} queued)
        </p>
      </div>

      {/* Error Message */}
      {validationError && (
        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Upload Progress */}
      {isUploading && uploadProgress > 0 && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
          <div className="flex justify-between text-[11px] font-bold text-[#166534]">
            <span>Uploading evidence to Cloudinary...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-emerald-100">
            <div
              className="h-full bg-[#166534] transition-all duration-200"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Selected File Previews */}
      {previews.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {previews.map((item, index) => (
            <div
              key={item.key}
              className="relative group rounded-xl border border-[#e2e8f0] bg-white overflow-hidden shadow-2xs"
            >
              <div className="aspect-square bg-slate-100 flex items-center justify-center overflow-hidden">
                {item.isVideo ? (
                  <video src={item.url} className="w-full h-full object-cover" muted />
                ) : (
                  <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                )}
              </div>

              <div className="p-1.5 bg-white border-t border-[#e2e8f0]">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-[#1e293b] truncate">
                  {item.isVideo ? (
                    <Film className="w-3 h-3 text-sky-600 shrink-0" />
                  ) : (
                    <ImageIcon className="w-3 h-3 text-[#166534] shrink-0" />
                  )}
                  <span className="truncate">{item.name}</span>
                </div>
                <span className="text-[10px] text-[#64748b] block">{item.sizeMB} MB</span>
              </div>

              {!disabled && !isUploading && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleRemoveFile(index)
                  }}
                  aria-label={`Remove ${item.name}`}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/75 hover:bg-red-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Evidence Retention Notice */}
      <div className="p-2.5 rounded-xl bg-slate-50 border border-[#e2e8f0] text-[11px] text-[#64748b] flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
        <span>
          <strong>48-Hour Evidence Retention:</strong> Uploaded inspection photos and videos are automatically retained for 48 hours after booking completion and are preserved indefinitely if any damage or refund dispute is open.
        </span>
      </div>
    </div>
  )
}
