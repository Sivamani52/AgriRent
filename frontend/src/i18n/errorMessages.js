/**
 * Converts technical HTTP / backend validation strings into plain, helpful messages
 * for farmers and equipment owners in English and Telugu. Never exposes raw stack traces.
 */
export function getFriendlyErrorMessage(rawMessage, statusCode = 500, lang = 'en') {
  const msg = String(rawMessage || '').trim()
  const lower = msg.toLowerCase()

  const pick = (enText, teText) => (lang === 'te' ? teText : enText)

  if (lower.includes('invalid phone number or password') || lower.includes('invalid email or password')) {
    return pick(
      'Invalid email/mobile number or password. Please check and try again.',
      'తప్పు ఇమెయిల్/మొబైల్ నంబర్ లేదా పాస్‌వర్డ్. దయచేసి మళ్లీ ప్రయత్నించండి.'
    )
  }

  if (
    lower.includes('pending email otp') ||
    lower.includes('permanently blocked') ||
    lower.includes('temporarily suspended') ||
    lower.includes('pending_approval') ||
    lower.includes('awaiting super admin')
  ) {
    return msg
  }

  if (lower.includes('mobile number or email') || lower.includes('mobile/email')) {
    return pick(
      'Please enter a valid registered email address or 10-digit mobile number.',
      'దయచేసి సరైన ఇమెయిల్ చిరునామా లేదా 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.'
    )
  }

  if (
    (statusCode === 401 && !lower.includes('password')) ||
    lower.includes('session expired') ||
    lower.includes('session ended') ||
    lower.includes('authentication required')
  ) {
    return pick(
      'Your session ended. Please sign in again.',
      'మీ సెషన్ ముగిసింది. దయచేసి మళ్లీ లాగిన్ చేయండి.'
    )
  }

  if (statusCode === 403 || lower.includes('not authorized') || lower.includes('permission') || lower.includes('forbidden')) {
    return pick(
      'You do not have permission to access this information.',
      'ఈ సమాచారాన్ని చూడటానికి మీకు అనుమతి లేదు.'
    )
  }

  if (lower.includes('network error') || lower.includes('failed to fetch') || lower.includes('econnrefused')) {
    return pick(
      'Cannot reach the AgriRent server right now. Please check your internet and try again.',
      'ప్రస్తుతం అగ్రిరెంట్ సర్వర్ అందుబాటులో లేదు. మీ ఇంటర్నెట్ చూసి మళ్లీ ప్రయత్నించండి.'
    )
  }

  if (lower.includes('mobile') || lower.includes('phone')) {
    return pick(
      'Please enter a valid 10-digit mobile number.',
      'దయచేసి సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.'
    )
  }

  if (lower.includes('email')) {
    return pick(
      'Please enter a valid email address.',
      'దయచేసి సరైన ఇమెయిల్ చిరునామా నమోదు చేయండి.'
    )
  }

  if (lower.includes('already booked') || lower.includes('overlapping')) {
    return pick(
      'This machine is already booked for those dates. Please pick different dates.',
      'ఆ తేదీలలో ఈ యంత్రం ఇప్పటికే బుక్ అయింది. దయచేసి వేరే తేదీలు ఎంచుకోండి.'
    )
  }

  if (lower.includes('validation error') || lower.includes('invalid payload')) {
    return pick(
      'Please fill in all required boxes carefully.',
      'దయచేసి అవసరమైన అన్ని వివరాలను సరిగ్గా నమోదు చేయండి.'
    )
  }

  if (lower.includes('not found')) {
    return pick(
      'We could not find this item right now.',
      'ఈ వివరాలు ప్రస్తుతం అందుబాటులో లేవు.'
    )
  }

  if (statusCode >= 500 || lower.includes('sql') || lower.includes('syntax') || lower.includes('exception')) {
    return pick(
      'Something went wrong on our side. Please wait a moment and try again.',
      'చిన్న సాంకేతిక లోపం వచ్చింది. కొద్దిసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.'
    )
  }

  return msg || pick('Something went wrong. Please try again.', 'లోపం జరిగింది. దయచేసి మళ్లీ ప్రయత్నించండి.')
}
