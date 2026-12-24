import { FileText, Image as ImageIcon, ExternalLink, ShieldCheck } from 'lucide-react'

export default function EvidenceGallery({
  evidenceFiles = [],
  title = 'Submitted Dispute Evidence',
  emptyText = 'No external evidence documents or photos have been attached yet.',
}) {
  if (!Array.isArray(evidenceFiles) || evidenceFiles.length === 0) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-[#cbd5e1] text-center text-xs text-[#64748b]">
        {emptyText}
      </div>
    )
  }

  return (
    <div className="space-y-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#1e293b] flex items-center gap-1.5">
          <ImageIcon className="w-4 h-4 text-[#166534]" />
          <span>
            {title} ({evidenceFiles.length})
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#166534] bg-[#f0fdf4] border border-green-200 px-2 py-0.5 rounded-full">
          <ShieldCheck className="w-3 h-3" />
          <span>Protected Dispute Archive</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {evidenceFiles.map((ev) => {
          const isVideo = /\.(mp4|webm|mov)$/i.test(ev.file_url || '') || String(ev.file_url || '').includes('/video/upload/')
          const isImage = !isVideo && (ev.evidence_type === 'IMAGE' || /\.(png|jpe?g|webp)$/i.test(ev.file_url || ''))
          return (
            <div
              key={ev.id}
              className="rounded-2xl border border-[#e2e8f0] bg-white overflow-hidden shadow-2xs flex flex-col justify-between"
            >
              {isImage && ev.file_url && (
                <a href={ev.file_url} target="_blank" rel="noreferrer" className="block aspect-video bg-slate-100 overflow-hidden">
                  <img
                    src={ev.file_url}
                    alt={ev.title || `Evidence #${ev.id}`}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-200"
                  />
                </a>
              )}

              {isVideo && ev.file_url && (
                <div className="aspect-video bg-slate-900 overflow-hidden">
                  <video src={ev.file_url} controls className="w-full h-full object-contain" />
                </div>
              )}

              <div className="p-3 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-xs text-[#1e293b] truncate flex items-center gap-1.5">
                      {!isImage && <FileText className="w-3.5 h-3.5 text-[#166534] shrink-0" />}
                      <span className="truncate">{ev.title || `Evidence #${ev.id}`}</span>
                    </p>
                    <p className="text-[10px] text-[#64748b] mt-0.5">
                      {ev.evidence_type} &bull; Uploaded by {ev.uploaded_by_name || 'Participant'} (
                      {ev.uploaded_by_role || 'USER'})
                    </p>
                  </div>
                  {ev.file_url && (
                    <a
                      href={ev.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#166534] hover:underline shrink-0"
                    >
                      <span>View</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                {ev.description && (
                  <p className="text-[11px] text-[#64748b] leading-relaxed">{ev.description}</p>
                )}
                {ev.created_at && (
                  <p className="text-[10px] text-[#94a3b8]">
                    {new Date(ev.created_at).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
