import { useState } from 'react'

function getInitials(name) {
  if (!name) return 'AR'
  const parts = String(name).trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

const SIZE_MAP = {
  xs: 'w-6 h-6 rounded-lg text-[10px]',
  sm: 'w-9 h-9 rounded-xl text-xs',
  md: 'w-11 h-11 rounded-xl text-sm',
  lg: 'w-14 h-14 rounded-2xl text-lg',
  xl: 'w-24 h-24 sm:w-28 sm:h-28 rounded-2xl text-3xl',
}

/**
 * Reusable User Avatar displaying Cloudinary profile picture with automatic initials fallback.
 */
export default function UserAvatar({
  user,
  previewUrl = null,
  size = 'sm',
  className = '',
  alt,
}) {
  const imageSrc = previewUrl || user?.profile_image_url || user?.profileImageUrl || null
  const [failedSrc, setFailedSrc] = useState(null)
  const imgFailed = Boolean(imageSrc && failedSrc === imageSrc)

  const sizeCls = SIZE_MAP[size] || SIZE_MAP.sm
  const displayName = user?.full_name || user?.fullName || 'AgriRent User'

  return (
    <div
      className={`${sizeCls} bg-gradient-to-br from-[#166534] to-[#14532d] text-white flex items-center justify-center font-bold tracking-wider overflow-hidden shrink-0 select-none ${className}`}
    >
      {imageSrc && !imgFailed ? (
        <img
          src={imageSrc}
          alt={alt || displayName}
          onError={() => setFailedSrc(imageSrc)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{getInitials(displayName)}</span>
      )}
    </div>
  )
}
