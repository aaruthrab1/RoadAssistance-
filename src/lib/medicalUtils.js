/** Maps form / profile fields to health_records row */
export function buildHealthRecordPayload(userId, form) {
  return {
    user_id: userId,
    blood_group: form.blood_group || null,
    allergies: form.allergies?.trim() || null,
    conditions: form.conditions?.trim() || null,
    medications: form.medications?.trim() || null,
    emergency_notes: form.emergency_notes?.trim() || null,
    emergency_doctor_name: form.emergency_doctor_name?.trim() || null,
    emergency_doctor_phone: form.emergency_doctor_phone?.trim() || null,
    updated_at: new Date().toISOString(),
  }
}

/** Merge health_records with profiles fallback (profiles wins only when health field empty) */
export function mergeMedicalData(healthRecord, profile) {
  return {
    blood_group: healthRecord?.blood_group || profile?.blood_group || '',
    allergies: healthRecord?.allergies || profile?.allergies || '',
    conditions: healthRecord?.conditions || profile?.medical_conditions || '',
    medications: healthRecord?.medications || profile?.current_medication || '',
    emergency_notes: healthRecord?.emergency_notes || '',
    emergency_doctor_name: healthRecord?.emergency_doctor_name || '',
    emergency_doctor_phone: healthRecord?.emergency_doctor_phone || '',
  }
}

export function hasMedicalInfo(data) {
  if (!data) return false
  return [
    data.blood_group,
    data.allergies,
    data.conditions,
    data.medications,
    data.emergency_notes,
    data.emergency_doctor_name,
    data.emergency_doctor_phone,
  ].some((v) => v != null && String(v).trim() !== '')
}

export const EMPTY_MEDICAL_FORM = {
  blood_group: '',
  allergies: '',
  conditions: '',
  medications: '',
  emergency_notes: '',
  emergency_doctor_name: '',
  emergency_doctor_phone: '',
}

export function medicalToForm(data) {
  return {
    ...EMPTY_MEDICAL_FORM,
    blood_group: data?.blood_group || '',
    allergies: data?.allergies || '',
    conditions: data?.conditions || '',
    medications: data?.medications || '',
    emergency_notes: data?.emergency_notes || '',
    emergency_doctor_name: data?.emergency_doctor_name || '',
    emergency_doctor_phone: data?.emergency_doctor_phone || '',
  }
}
