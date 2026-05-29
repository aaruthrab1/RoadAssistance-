/** Demo phone login — no SMS required */
export const DEMO_OTP = '123456'
export const DEMO_PASSWORD = 'RoadSOS-Demo-2026!'

export function formatPhoneE164(phone) {
  const digits = phone.replace(/\D/g, '')
  if (phone.startsWith('+')) return `+${digits}`
  return `+91${digits}`
}

/** Stable demo email per phone number for Supabase auth */
export function phoneToDemoEmail(phone) {
  const digits = phone.replace(/\D/g, '')
  return `p${digits}@roadsos.app`
}

export function isValidDemoPhone(phone) {
  return phone.replace(/\D/g, '').length >= 10
}

export function isDemoOtp(token) {
  return token.trim() === DEMO_OTP
}
