export function exactAuthError(error) {
  if (!error) return 'Unknown error'
  const code = error.code || error.error_code
  const msg = error.message || error.msg || String(error)
  const base = code ? `[${code}] ${msg}` : msg
  if (code === 'PGRST204' || msg.includes('[PGRST204]')) {
    if (msg.includes('FULL_SCHEMA.sql') || msg.includes('FIX_EXISTING_DATABASE.sql') || msg.includes('FIX_DOCUMENTS_NOW.sql')) {
      return msg
    }
    return `${base} — Open Supabase Dashboard → SQL Editor → run supabase/FIX_EXISTING_DATABASE.sql (or FIX_DOCUMENTS_NOW.sql for documents only), then retry.`
  }
  return base
}

/** @deprecated Use exactAuthError for auth screens */
export function formatAuthError(error) {
  return exactAuthError(error)
}
