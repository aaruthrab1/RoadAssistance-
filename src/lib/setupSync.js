import { supabase } from './supabase'
import { isDemoUserId } from './demoSession'
import { withTimeout } from './fetchUtils'
import { buildHealthRecordPayload } from './medicalUtils'
import { saveHealthRecord } from './healthRecordsWrite'
import { writeWithSchemaRetry } from './supabaseWrite'
import {
  phoneDigits,
  loadDemoTrustedContacts,
  saveDemoTrustedContacts,
  notifyTrustedContactsChanged,
  buildTrustedContactPayload,
} from './trustedContactsUtils'

const DEMO_HEALTH_KEY = 'roadsos_demo_health'

export { buildHealthRecordPayload }

function syncDemoHealth(userId, form) {
  const payload = buildHealthRecordPayload(userId, form)
  localStorage.setItem(
    `${DEMO_HEALTH_KEY}_${userId}`,
    JSON.stringify({
      blood_group: payload.blood_group || '',
      allergies: payload.allergies || '',
      conditions: payload.conditions || '',
      medications: payload.medications || '',
      emergency_notes: payload.emergency_notes || '',
    })
  )
}

function syncDemoTrustedContact(userId, form) {
  const first_name = form.emergency_contact_first_name?.trim()
  const phone = phoneDigits(form.emergency_contact_phone)
  if (!first_name || !phone) return

  const list = loadDemoTrustedContacts(userId).filter((c) => phoneDigits(c.phone) !== phone)
  list.forEach((c) => {
    c.is_primary = false
  })

  list.unshift({
    id: `tc-setup-${Date.now()}`,
    user_id: userId,
    first_name,
    last_name: form.emergency_contact_last_name?.trim() || '',
    phone,
    relationship: form.emergency_contact_relation?.trim() || 'Emergency',
    is_primary: true,
  })

  saveDemoTrustedContacts(userId, list)
}

function buildSetupTrustedRow(userId, form) {
  return {
    user_id: userId,
    ...buildTrustedContactPayload({
      first_name: form.emergency_contact_first_name,
      last_name: form.emergency_contact_last_name,
      phone: form.emergency_contact_phone,
      relationship: form.emergency_contact_relation,
      is_primary: true,
    }),
  }
}

export async function syncHealthRecord(userId, form) {
  await saveHealthRecord(userId, form, { label: 'setup health_records' })
}

export async function syncTrustedContactFromSetup(userId, form) {
  const first_name = form.emergency_contact_first_name?.trim()
  const phone = phoneDigits(form.emergency_contact_phone)
  if (!first_name || !phone) return

  const row = buildSetupTrustedRow(userId, form)

  const { data: existingPrimary, error: findError } = await withTimeout(
    supabase
      .from('trusted_contacts')
      .select('id')
      .eq('user_id', userId)
      .eq('is_primary', true)
      .limit(1)
      .maybeSingle(),
    undefined,
    'setup trusted_contacts find primary'
  )
  if (findError) throw findError

  if (existingPrimary?.id) {
    const { error: clearOthersError } = await withTimeout(
      supabase
        .from('trusted_contacts')
        .update({ is_primary: false })
        .eq('user_id', userId)
        .neq('id', existingPrimary.id),
      undefined,
      'setup trusted_contacts clear other primary'
    )
    if (clearOthersError) throw clearOthersError

    await withTimeout(
      writeWithSchemaRetry(
        (body) => supabase.from('trusted_contacts').update(body).eq('id', existingPrimary.id),
        row,
        { table: 'trusted_contacts' }
      ),
      undefined,
      'setup trusted_contacts update primary'
    )
    return
  }

  const { data: existingRows, error: listError } = await withTimeout(
    supabase.from('trusted_contacts').select('id, phone').eq('user_id', userId),
    undefined,
    'setup trusted_contacts list'
  )
  if (listError) throw listError

  const byPhone = (existingRows || []).find((r) => phoneDigits(r.phone) === phone)

  if (byPhone?.id) {
    const { error: clearError } = await withTimeout(
      supabase.from('trusted_contacts').update({ is_primary: false }).eq('user_id', userId),
      undefined,
      'setup trusted_contacts clear primary'
    )
    if (clearError) throw clearError

    await withTimeout(
      writeWithSchemaRetry(
        (body) => supabase.from('trusted_contacts').update(body).eq('id', byPhone.id),
        row,
        { table: 'trusted_contacts' }
      ),
      undefined,
      'setup trusted_contacts update by phone'
    )
    return
  }

  const { error: clearError } = await withTimeout(
    supabase.from('trusted_contacts').update({ is_primary: false }).eq('user_id', userId),
    undefined,
    'setup trusted_contacts clear primary'
  )
  if (clearError) throw clearError

  await withTimeout(
    writeWithSchemaRetry(
      (body) => supabase.from('trusted_contacts').insert(body),
      row,
      { table: 'trusted_contacts' }
    ),
    undefined,
    'setup trusted_contacts insert'
  )
}

/**
 * Save setup to profiles + health_records + trusted_contacts (or demo localStorage).
 * Throws on Supabase error — caller shows exactAuthError.
 */
export async function completeSetupSave({ user, form, upsertProfile }) {
  const normalizedForm = {
    ...form,
    has_vehicle: form.has_vehicle === true,
  }

  if (isDemoUserId(user.id)) {
    syncDemoHealth(user.id, normalizedForm)
    syncDemoTrustedContact(user.id, normalizedForm)
    notifyTrustedContactsChanged()
    return upsertProfile({
      ...normalizedForm,
      profile_completed: true,
      setup_complete: true,
    })
  }

  await syncHealthRecord(user.id, normalizedForm)
  await syncTrustedContactFromSetup(user.id, normalizedForm)
  notifyTrustedContactsChanged()

  return upsertProfile({
    ...normalizedForm,
    profile_completed: true,
    setup_complete: true,
  })
}
