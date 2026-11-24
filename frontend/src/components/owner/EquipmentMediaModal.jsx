import { useState, useEffect, useRef } from 'react'
import {
  X,
  Upload,
  Image as ImageIcon,
  Video as VideoIcon,
  Trash2,
  AlertCircle,
  Loader2,
  Eye,
} from 'lucide-react'
import toast from 'react-hot-toast'
import equipmentService from '../../services/equipmentService'

export default function EquipmentMediaModal({ equipment, isOpen, onClose, onMediaChanged }) {
  const equipmentId = equipment?.id

  const [mediaList, setMediaList] = useState([])
  const [loading, setLoading] = useState(Boolean(isOpen && equipmentId))
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [isUploading, setIsUploading] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [error, setError] = useState(null)
  const fileInputRef = useRef(null)

  // Load existing media
  const loadMedia = async () => {
    if (!equipmentId) return
    try {
      setLoading(true)
      setError(null)
      const res = await equipmentService.getEquipmentMedia(equipmentId)
      if (res?.success && Array.isArray(res.data)) {
        setMediaList(res.data)
      } else {
        setMediaList([])
      }
    } catch (err) {
      console.error('Failed to load media:', err)
      setError(err.message || 'Unable to load existing media')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true
    if (!isOpen || !equipmentId) {
      return
    }

    equipmentService
      .getEquipmentMedia(equipmentId)
      .then((res) => {
        if (isMounted) {
          if (res?.success && Array.isArray(res.data)) {
            setMediaList(res.data)
          } else {
            setMediaList([])
          }
          setLoading(false)
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Failed to load media:', err)
          setError(err.message || 'Unable to load existing media')
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [isOpen, equipmentId])

  // Handle file select
  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const isImage = file.type.startsWith('image/')
    const isVideo = file.type.startsWith('video/')

    if (!isImage && !isVideo) {
      toast.error('Only image (JPG, PNG, WEBP) or video (MP4, WEBM) files are permitted')
      return
    }

    // Max 25MB for video, 10MB for image
    const maxSize = isVideo ? 25 * 1024 * 1024 : 10 * 1024 * 1024
    if (file.size > maxSize) {
      toast.error(`File size exceeds limit (${isVideo ? '25MB' : '10MB'})`)
      return
    }

    setSelectedFile(file)
    const localUrl = URL.createObjectURL(file)
    setPreviewUrl(localUrl)
  }

  const handleClearSelected = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setSelectedFile(null)
    setPreviewUrl(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // Upload file
  const handleUploadSubmit = async () => {
    if (!selectedFile || !equipmentId) return

    try {
      setIsUploading(true)
      setError(null)
      const res = await equipmentService.uploadEquipmentMedia(equipmentId, selectedFile)
      if (res?.success) {
        toast.success('Media uploaded successfully')
        handleClearSelected()
        await loadMedia()
        if (onMediaChanged) onMediaChanged()
      } else {
        toast.error(res?.message || 'Failed to upload media')
      }
    } catch (err) {
      console.error('Upload error:', err)
      const msg = err.response?.data?.message || err.message || 'Failed to upload media'
      toast.error(msg)
      setError(msg)
    } finally {
      setIsUploading(false)
    }
  }

  // Delete media item
  const handleDeleteMedia = async (mediaId) => {
    if (!window.confirm('Are you sure you want to delete this media item?')) return

    try {
      setDeletingId(mediaId)
      const res = await equipmentService.deleteEquipmentMedia(equipmentId, mediaId)
      if (res?.success) {
        toast.success('Media deleted successfully')
        setMediaList((prev) => prev.filter((m) => m.id !== mediaId))
        if (onMediaChanged) onMediaChanged()
      } else {
        toast.error(res?.message || 'Failed to delete media')
      }
    } catch (err) {
      console.error('Delete error:', err)
      toast.error(err.response?.data?.message || err.message || 'Failed to delete media')
    } finally {
      setDeletingId(null)
    }
  }

  if (!isOpen || !equipment) return null

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 relative my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                #{equipment.id}
              </span>
              <h3 className="text-base font-bold text-slate-900">
                Manage Media & Photos
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {equipment.name} &bull; {equipment.equipment_type || 'Machinery'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Upload Section */}
        <div className="space-y-4">
          <div className="p-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 text-center space-y-3">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              className="hidden"
              id="equipment-media-input"
            />

            {!selectedFile ? (
              <label
                htmlFor="equipment-media-input"
                className="cursor-pointer block space-y-2 py-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto shadow-2xs">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="text-xs font-bold text-slate-800">
                  Click to select photo or video
                </div>
                <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                  Supports JPG, PNG, WEBP (max 10MB) or MP4, WEBM (max 25MB). Uploaded directly to secure cloud storage.
                </p>
              </label>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-200 text-left">
                  <div className="flex items-center space-x-3 min-w-0">
                    {selectedFile.type.startsWith('video/') ? (
                      <VideoIcon className="w-6 h-6 text-purple-600 shrink-0" />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-emerald-600 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {selectedFile.name}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB &bull; {selectedFile.type}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleClearSelected}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                    title="Remove file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Preview Box */}
                {previewUrl && (
                  <div className="relative rounded-xl overflow-hidden bg-black/5 max-h-48 flex items-center justify-center border border-slate-200">
                    {selectedFile.type.startsWith('video/') ? (
                      <video src={previewUrl} controls className="max-h-48 w-full object-contain" />
                    ) : (
                      <img src={previewUrl} alt="Preview" className="max-h-48 w-full object-contain" />
                    )}
                  </div>
                )}

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={handleClearSelected}
                    disabled={isUploading}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleUploadSubmit}
                    disabled={isUploading}
                    className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-xs"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Uploading to Cloud...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Now</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Existing Media Gallery */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center justify-between">
              <span>Existing Media ({mediaList.length})</span>
              <span className="text-[11px] font-normal text-slate-500">First image is used as catalog thumbnail</span>
            </h4>

            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-28 bg-slate-100 rounded-2xl animate-pulse" />
                ))}
              </div>
            ) : mediaList.length === 0 ? (
              <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-100 text-xs text-slate-500">
                No photos or videos uploaded yet. Upload high quality machinery photos to attract farmers!
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-64 overflow-y-auto pr-1">
                {mediaList.map((m, idx) => {
                  const isVid = m.media_type === 'VIDEO'
                  return (
                    <div
                      key={m.id}
                      className="group relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-video flex items-center justify-center shadow-2xs"
                    >
                      {isVid ? (
                        <video src={m.file_url} className="w-full h-full object-cover" />
                      ) : (
                        <img src={m.file_url} alt={`Media ${idx + 1}`} className="w-full h-full object-cover" />
                      )}

                      {/* Badge for Thumbnail */}
                      {idx === 0 && (
                        <span className="absolute top-1.5 left-1.5 bg-emerald-700 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded shadow-xs">
                          Primary
                        </span>
                      )}

                      {/* Media Type Icon */}
                      <span className="absolute bottom-1.5 left-1.5 bg-black/60 text-white p-1 rounded-md">
                        {isVid ? <VideoIcon className="w-3 h-3" /> : <ImageIcon className="w-3 h-3" />}
                      </span>

                      {/* Hover Overlay with Delete & Preview */}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-2">
                        <a
                          href={m.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 bg-white text-slate-700 rounded-lg hover:bg-slate-100 shadow-xs"
                          title="Open Original"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          disabled={deletingId === m.id}
                          onClick={() => handleDeleteMedia(m.id)}
                          className="p-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 shadow-xs"
                          title="Delete Media"
                        >
                          {deletingId === m.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
