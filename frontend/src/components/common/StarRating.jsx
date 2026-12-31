import { useState } from 'react'
import { Star, Loader2, CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'
import ratingService from '../../services/ratingService'

const STAR_LABELS = {
  1: { en: '1 – Poor', te: '1 – పేలవం' },
  2: { en: '2 – Fair', te: '2 – సాధారణం' },
  3: { en: '3 – Good', te: '3 – బాగుంది' },
  4: { en: '4 – Very Good', te: '4 – చాలా బాగుంది' },
  5: { en: '5 – Excellent', te: '5 – అద్భుతం' },
}

export function StarRatingDisplay({ averageRating = 0, totalReviews = 0, compact = false, isTe = false }) {
  const count = Number(totalReviews || 0)
  const avg = Number(averageRating || 0)

  if (count === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-slate-500 font-medium">
        <Star className="w-3.5 h-3.5 text-slate-300 shrink-0" />
        <span>{compact ? 'No ratings yet' : isTe ? 'ఇంకా రేటింగ్స్ లేవు' : 'No ratings yet. Be the first to review!'}</span>
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
      <span className="inline-flex items-center gap-0.5 text-amber-500">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={`w-3.5 h-3.5 ${n <= Math.round(avg) ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`}
          />
        ))}
      </span>
      <span>{avg.toFixed(1)}</span>
      <span className="text-slate-500 font-medium">({count})</span>
    </span>
  )
}

export function BookingRatingWidget({
  bookingId,
  equipmentName,
  initialRating = 0,
  initialReviewText = '',
  hasRated = false,
  isTe = false,
  onRated,
}) {
  const [rating, setRating] = useState(Number(initialRating || 0))
  const [hovered, setHovered] = useState(0)
  const [reviewText, setReviewText] = useState(initialReviewText || '')
  const [submitting, setSubmitting] = useState(false)
  const [editing, setEditing] = useState(!hasRated)
  const [savedState, setSavedState] = useState(Boolean(hasRated))

  const activeStar = hovered || rating

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (rating < 1 || rating > 5) {
      toast.error(isTe ? 'దయచేసి 1 నుండి 5 నక్షత్రాల రేటింగ్ ఎంచుకోండి' : 'Please select a star rating between 1 and 5.')
      return
    }
    try {
      setSubmitting(true)
      const res = savedState
        ? await ratingService.updateBookingRating(bookingId, { rating, review_text: reviewText })
        : await ratingService.submitBookingRating(bookingId, { rating, review_text: reviewText })

      if (res?.success) {
        toast.success(
          isTe
            ? 'మీ సమీక్ష విజయవంతంగా నమోదైంది!'
            : savedState
            ? 'Review updated successfully!'
            : 'Thank you for rating your rental!'
        )
        setSavedState(true)
        setEditing(false)
        if (onRated) onRated(bookingId, rating, reviewText)
      } else {
        toast.error(res?.message || 'Unable to submit rating')
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to submit rating')
    } finally {
      setSubmitting(false)
    }
  }

  if (savedState && !editing) {
    return (
      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#166534]">
            <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
            <span>
              {isTe ? 'మీరు ఇచ్చిన రేటింగ్' : 'Your Rental Rating'}: {rating}/5 (
              {STAR_LABELS[rating]?.[isTe ? 'te' : 'en']})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-xs font-bold text-[#166534] underline hover:text-[#14532d] cursor-pointer"
          >
            {isTe ? 'సవరించండి' : 'Edit Review'}
          </button>
        </div>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star
              key={n}
              className={`w-4 h-4 ${n <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`}
            />
          ))}
        </div>
        {reviewText && <p className="text-xs text-slate-700 italic">&ldquo;{reviewText}&rdquo;</p>}
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3 text-left"
    >
      <div>
        <h4 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wide">
          {isTe ? 'మీ అద్దె అనుభవం ఎలా ఉంది?' : 'HOW WAS YOUR RENTAL EXPERIENCE?'}
        </h4>
        {equipmentName && (
          <p className="text-xs text-slate-600 mt-0.5">
            {isTe ? `"${equipmentName}" కు రేటింగ్ ఇవ్వండి` : `Rate "${equipmentName}" after your completed rental`}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1" role="radiogroup" aria-label="Five star equipment rating">
          {[1, 2, 3, 4, 5].map((starVal) => (
            <button
              key={starVal}
              type="button"
              onMouseEnter={() => setHovered(starVal)}
              onMouseLeave={() => setHovered(0)}
              onClick={() => setRating(starVal)}
              className="p-1.5 rounded-lg hover:bg-amber-100 transition-transform active:scale-95 cursor-pointer"
              aria-label={STAR_LABELS[starVal].en}
            >
              <Star
                className={`w-6 h-6 transition-colors ${
                  starVal <= activeStar ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                }`}
              />
            </button>
          ))}
        </div>

        {activeStar > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-white border border-amber-300 text-xs font-bold text-amber-900">
            {STAR_LABELS[activeStar]?.[isTe ? 'te' : 'en']}
          </span>
        )}
      </div>

      <textarea
        rows={2}
        maxLength={1000}
        value={reviewText}
        onChange={(e) => setReviewText(e.target.value)}
        placeholder={
          isTe
            ? 'యంత్రం పనితీరు గురించి మీ అభిప్రాయాన్ని రాయండి (ఐచ్ఛికం)...'
            : 'Share optional feedback about machine performance, condition, or owner support...'
        }
        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm focus:ring-2 focus:ring-[#166534] focus:outline-none"
      />

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={submitting || rating < 1}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{savedState ? (isTe ? 'సమీక్ష నవీకరించండి' : 'Update Review') : isTe ? 'రేటింగ్ పంపండి' : 'Submit Rating'}</span>
        </button>
        {savedState && (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
          >
            {isTe ? 'రద్దు' : 'Cancel'}
          </button>
        )}
      </div>
    </form>
  )
}
