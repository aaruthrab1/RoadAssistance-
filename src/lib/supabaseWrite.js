/** Shared Supabase write helper — surfaces missing column names (no silent strip). */

export function parseMissingColumn(error) {
  const match = error?.message?.match(/'(\w+)' column/)
  return match?.[1] || null
}

export function missingColumnError(table, columns) {
  const list = [...new Set(columns)].join(', ')
  return new Error(
    `[PGRST204] Missing column(s) on public.${table}: ${list}. Run supabase/FULL_SCHEMA.sql in Supabase SQL Editor, then retry.`
  )
}

/**
 * Retries writes when PostgREST reports unknown columns.
 * If columns had to be stripped, throws with exact names (does not succeed silently).
 */
export async function writeWithSchemaRetry(writeFn, payload, { table, maxAttempts = 20 }) {
  let current = { ...payload }
  const stripped = []
  let data = null
  let error = null

  ;({ data, error } = await writeFn(current))

  let attempts = 0
  while (error?.code === 'PGRST204' && attempts < maxAttempts) {
    const col = parseMissingColumn(error)
    if (!col || !(col in current)) break
    stripped.push(col)
    delete current[col]
    ;({ data, error } = await writeFn(current))
    attempts += 1
  }

  if (error) throw error
  if (stripped.length) throw missingColumnError(table, stripped)
  return data
}

/** Expected columns written/read by the app — must match supabase/FULL_SCHEMA.sql */
export const DB_COLUMNS = {
  profiles: [
    'id',
    'full_name',
    'email',
    'phone',
    'blood_group',
    'gender',
    'date_of_birth',
    'home_city',
    'has_vehicle',
    'vehicle_type',
    'vehicle_model',
    'vehicle_number',
    'fuel_type',
    'insurance_provider',
    'policy_number',
    'insurance_expiry_date',
    'claim_helpline',
    'roadside_assistance_number',
    'emergency_contact_first_name',
    'emergency_contact_last_name',
    'emergency_contact_phone',
    'emergency_contact_relation',
    'allergies',
    'medical_conditions',
    'current_medication',
    'allow_location_sharing',
    'allow_emergency_alert',
    'preferred_contact_method',
    'theme_preference',
    'profile_completed',
    'setup_complete',
    'created_at',
    'updated_at',
  ],
  trusted_contacts: [
    'id',
    'user_id',
    'first_name',
    'last_name',
    'phone',
    'relationship',
    'is_primary',
    'created_at',
  ],
  documents: ['id', 'user_id', 'name', 'doc_type', 'file_url', 'file_path', 'created_at'],
  health_records: [
    'user_id',
    'blood_group',
    'allergies',
    'conditions',
    'medications',
    'emergency_notes',
    'emergency_doctor_name',
    'emergency_doctor_phone',
    'updated_at',
  ],
  emergency_requests: [
    'id',
    'user_id',
    'emergency_type',
    'severity',
    'note',
    'latitude',
    'longitude',
    'status',
    'created_at',
    'eta_minutes',
    'eta_label',
    'location_status',
    'trusted_contacts_alerted',
  ],
  community_reports: [
    'id',
    'user_id',
    'report_type',
    'title',
    'description',
    'latitude',
    'longitude',
    'status',
    'created_at',
  ],
}
