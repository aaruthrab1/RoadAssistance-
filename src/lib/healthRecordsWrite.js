import { supabase } from './supabase'
import { withTimeout } from './fetchUtils'
import { buildHealthRecordPayload } from './medicalUtils'
import { writeWithSchemaRetry } from './supabaseWrite'

/**
 * Save health record without upsert/onConflict — works even when user_id has no unique constraint.
 */
export async function saveHealthRecord(userId, form, { label = 'health_records save' } = {}) {
  const payload = buildHealthRecordPayload(userId, form)

  const { data: existing, error: findError } = await withTimeout(
    supabase.from('health_records').select('user_id').eq('user_id', userId).maybeSingle(),
    undefined,
    `${label} find`
  )
  if (findError) throw findError

  if (existing?.user_id) {
    await withTimeout(
      writeWithSchemaRetry(
        (body) => supabase.from('health_records').update(body).eq('user_id', userId),
        payload,
        { table: 'health_records' }
      ),
      undefined,
      `${label} update`
    )
    return
  }

  await withTimeout(
    writeWithSchemaRetry(
      (body) => supabase.from('health_records').insert(body),
      payload,
      { table: 'health_records' }
    ),
    undefined,
    `${label} insert`
  )
}
