import { useState } from 'react'
import { Film, Image as ImageIcon, ExternalLink, Clock, ShieldAlert } from 'lucide-react'
import Modal from '../common/Modal'
import Badge from '../common/Badge'

export default function InspectionMediaGallery({
  media = [],
  bookingStatus = '',
  title = 'Uploaded Inspection Evidence',
  emptyText = 'No photos or videos have been uploaded for this inspection yet.',
}) {
  const [previewItem, setPreviewItem] = useState(null)

  if (!Array.isArray(media) || media.length === 0) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-[#cbd5e1] text-center text-xs text-[#64748b]">
        {emptyText}
      </div>
    )
  }

  return (
    <div className="space-y-2.5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#1e293b]">
          {title} ({media.length})
        </span>
        {bookingStatus === 'DISPUTED' && (
          <Badge variant="danger" size="sm" icon={ShieldAlert}>
            Evidence Locked (Dispute Active)
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {media.map((item) => {
          const isPurged = item.is_deleted || item.status === 'PURGED_AFTER_RETENTION_PERIOD' || !item.file_url
          const isVideo = item.media_type === 'VIDEO'

          if (isPurged) {
            return (
              <div
                key={item.id}
                className="p-3 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-center gap-1.5 min-h-[120px]"
              >
                <Clock className="w-5 h-5 text-slate-400" />
                <span className="text-[11px] font-bold text-slate-700">Media Purged</span>
                <span className="text-[10px] text-slate-500 leading-tight">
                  Removed automatically after 48-hour post-completion retention window.
                </span>
                {item.deleted_at && (
                  <span className="text-[9px] text-slate-400">
                    {new Date(item.deleted_at).toLocaleDateString()}
                  </span>
                )}
              </div>
            )
          }

          return (
            <div
              key={item.id}
              className="rounded-2xl border border-[#e2e8f0] bg-white overflow-hidden shadow-2xs flex flex-col"
            >
              <button
                type="button"
                onClick={() => setPreviewItem(item)}
                className="relative aspect-video bg-slate-100 overflow-hidden group cursor-pointer w-full text-left"
              >
                {isVideo ? (
                  <video
                    src={item.file_url}
                    className="w-full h-full object-cover"
                    muted
                    playsInline
                  />
                ) : (
                  <img
                    src={item.file_url}
                    alt={`Inspection evidence #${item.id}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                )}
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-bold inline-flex items-center gap-1">
                  {isVideo ? <Film className="w-3 h-3" /> : <ImageIcon className="w-3 h-3" />}
                  <span>{isVideo ? 'Video' : 'Photo'}</span>
                </span>
              </button>

              <div className="px-2.5 py-2 flex items-center justify-between gap-2 text-[10px] text-[#64748b] bg-white border-t border-[#f1f5f9]">
                <span className="truncate">
                  {item.created_at ? new Date(item.created_at).toLocaleString() : `#${item.id}`}
                </span>
                <a
                  href={item.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#166534] font-bold inline-flex items-center gap-0.5 hover:underline shrink-0"
                >
                  <span>Open</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>
          )
        })}
      </div>

      {/* Preview Modal */}
      {previewItem && (
        <Modal
          isOpen={Boolean(previewItem)}
          onClose={() => setPreviewItem(null)}
          title={`Inspection ${previewItem.media_type === 'VIDEO' ? 'Video' : 'Photo'} #${previewItem.id}`}
          size="lg"
        >
          <div className="space-y-3">
            <div className="rounded-2xl overflow-hidden bg-slate-900 flex items-center justify-center max-h-[65vh]">
              {previewItem.media_type === 'VIDEO' ? (
                <video
                  src={previewItem.file_url}
                  controls
                  autoPlay
                  className="max-h-[60vh] w-full object-contain"
                />
              ) : (
                <img
                  src={previewItem.file_url}
                  alt={`Evidence #${previewItem.id}`}
                  className="max-h-[60vh] w-auto object-contain"
                />
              )}
            </div>
            <div className="flex items-center justify-between text-xs text-[#64748b]">
              <span>
                Uploaded:{' '}
                {previewItem.created_at
                  ? new Date(previewItem.created_at).toLocaleString()
                  : 'N/A'}
              </span>
              <a
                href={previewItem.file_url}
                target="_blank"
                rel="noreferrer"
                className="text-[#166534] font-bold inline-flex items-center gap-1 hover:underline"
              >
                <span>Open original in Cloudinary</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
