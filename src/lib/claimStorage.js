const CLAIM_NOTES_KEY = 'roadsos_claim_notes'

export function getClaimNotes(userId) {
  if (!userId) return ''
  try {
    return localStorage.getItem(`${CLAIM_NOTES_KEY}_${userId}`) || ''
  } catch {
    return ''
  }
}

export function saveClaimNotes(userId, notes) {
  if (!userId) return
  try {
    localStorage.setItem(`${CLAIM_NOTES_KEY}_${userId}`, notes)
  } catch {
    /* ignore quota errors */
  }
}

export function buildPolicyDetailsText(form) {
  const lines = [
    'RoadSOS — Policy Assist',
    form.insurance_provider ? `Provider: ${form.insurance_provider}` : null,
    form.policy_number ? `Policy number: ${form.policy_number}` : null,
    form.claim_helpline ? `Claim helpline: ${form.claim_helpline}` : null,
    form.roadside_assistance_number ? `Roadside assistance: ${form.roadside_assistance_number}` : null,
    form.insurance_expiry_date
      ? `Expiry: ${new Date(form.insurance_expiry_date).toLocaleDateString()}`
      : null,
  ].filter(Boolean)
  return lines.join('\n')
}

export function buildClaimWhatsAppText(form, incidentNotes) {
  let text = '🚨 RoadSOS — Policy Assist — Claim Assist\n\n'
  if (form.insurance_provider) text += `Provider: ${form.insurance_provider}\n`
  if (form.policy_number) text += `Policy: ${form.policy_number}\n`
  if (form.insurance_expiry_date) {
    text += `Expiry: ${new Date(form.insurance_expiry_date).toLocaleDateString()}\n`
  }
  text += '\nI need help filing a motor insurance claim.'
  if (incidentNotes?.trim()) text += `\n\nIncident notes:\n${incidentNotes.trim()}`
  return text.trim()
}

export const CLAIM_CHECKLIST = [
  'Move to a safe location',
  'Take photos of vehicle damage',
  'Take photos of number plate',
  'Note accident location',
  'Save opposite party details if involved',
  'Call insurer helpline',
  'Do not approve repairs before claim confirmation',
]
