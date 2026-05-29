import { supabase } from './supabase'

/** Supabase Storage bucket name — must be exactly `documents` */
export const DOCUMENTS_BUCKET = 'documents'

export const BUCKET_NOT_FOUND_MESSAGE =
  "Storage bucket 'documents' not found. Please create it in Supabase Storage."

export const STORAGE_PERMISSION_MESSAGE =
  'Storage permission blocked. Check documents bucket policies.'

export function sanitizeDocumentFileName(name = 'document.pdf') {
  const trimmed = String(name || 'document.pdf').trim()
  const withPdf = /\.pdf$/i.test(trimmed) ? trimmed : `${trimmed}.pdf`
  const safe =
    withPdf
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'document.pdf'
  return safe
}

export function buildDocumentStoragePath(userId, fileName) {
  return `${userId}/${Date.now()}_${sanitizeDocumentFileName(fileName)}`
}

export function isDocumentsBucketMissingError(error) {
  if (!error) return false
  const msg = String(error.message || error.error || error).toLowerCase()
  return (
    msg.includes('bucket not found') ||
    msg.includes('bucket_not_found') ||
    ((error.statusCode === '404' || error.statusCode === 404) && msg.includes('bucket'))
  )
}

export function isStoragePermissionError(error) {
  if (!error) return false
  const msg = String(error.message || error.error || error).toLowerCase()
  const status = error.statusCode ?? error.status
  return (
    status === 403 ||
    status === '403' ||
    msg.includes('row-level security') ||
    msg.includes('permission') ||
    msg.includes('not authorized') ||
    msg.includes('policy') ||
    msg.includes('access denied') ||
    msg.includes('new row violates')
  )
}

export class DocumentUploadError extends Error {
  constructor(stage, message, details = {}) {
    super(message)
    this.name = 'DocumentUploadError'
    this.stage = stage
    this.details = details
  }
}

export function formatDocumentUploadErrorDisplay(error, context = {}) {
  const bucket = context.bucket || 'documents'
  const filePath = context.filePath || error?.details?.filePath || '—'
  const lines = []

  if (error instanceof DocumentUploadError) {
    lines.push(error.message)
    if (error.details?.storageMessage) {
      lines.push(`Storage error: ${error.details.storageMessage}`)
    }
    if (error.details?.databaseMessage) {
      lines.push(`Database error: ${error.details.databaseMessage}`)
    }
    lines.push(`Bucket: ${error.details?.bucket || bucket}`)
    lines.push(`Path: ${error.details?.filePath || filePath}`)
    return lines.join('\n')
  }

  if (isDocumentsBucketMissingError(error)) {
    return [
      BUCKET_NOT_FOUND_MESSAGE,
      `Storage error: ${error.message || 'Bucket not found'}`,
      `Bucket: ${bucket}`,
      `Path: ${filePath}`,
    ].join('\n')
  }

  if (isStoragePermissionError(error)) {
    return [
      STORAGE_PERMISSION_MESSAGE,
      `Storage error: ${error.message || 'Permission denied'}`,
      `Bucket: ${bucket}`,
      `Path: ${filePath}`,
    ].join('\n')
  }

  const msg = String(error?.message || error)
  if (context.stage === 'database') {
    return [
      `Database error: ${msg}`,
      `Bucket: ${bucket}`,
      `Path: ${filePath}`,
    ].join('\n')
  }

  return [msg || 'Upload failed', `Bucket: ${bucket}`, `Path: ${filePath}`].join('\n')
}

/** User-facing message for storage errors; null if not a known storage setup issue. */
export function formatDocumentsStorageError(error) {
  if (isDocumentsBucketMissingError(error)) return BUCKET_NOT_FOUND_MESSAGE
  if (isStoragePermissionError(error)) return STORAGE_PERMISSION_MESSAGE
  return null
}

export function documentsStorageErrorMessage(error, fallback) {
  return formatDocumentsStorageError(error) || fallback || String(error?.message || error)
}

export async function checkDocumentsBucketAvailable() {
  const { error } = await supabase.storage.from("documents").list('', { limit: 1 })
  if (isDocumentsBucketMissingError(error)) {
    return { ok: false, message: BUCKET_NOT_FOUND_MESSAGE }
  }
  if (isStoragePermissionError(error)) {
    return { ok: false, message: STORAGE_PERMISSION_MESSAGE }
  }
  return { ok: true, message: null }
}

export async function uploadToDocumentsBucket(path, file) {
  return supabase.storage.from("documents").upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: 'application/pdf',
  })
}

export function getDocumentsPublicUrl(path) {
  return supabase.storage.from("documents").getPublicUrl(path)
}

export async function createDocumentsSignedUrl(path, expiresIn = 120) {
  return supabase.storage.from("documents").createSignedUrl(path, expiresIn)
}

export async function deleteDocumentFromStorage(filePath) {
  if (!filePath) return { data: null, error: null }
  return supabase.storage.from("documents").remove([filePath])
}

/**
 * Upload PDF to storage bucket `documents`, then insert metadata into `documents` table.
 */
export async function uploadDocument({ userId, file, documentName, documentType }) {
  if (!userId) {
    throw new DocumentUploadError('auth', 'Not signed in. Please sign in and try again.', {
      bucket: 'documents',
    })
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    throw new DocumentUploadError('auth', userError.message, {
      bucket: 'documents',
      storageMessage: userError.message,
    })
  }

  if (!user?.id) {
    throw new DocumentUploadError('auth', 'Not signed in. Please sign in and try again.', {
      bucket: 'documents',
    })
  }

  if (user.id !== userId) {
    throw new DocumentUploadError('auth', 'Session user mismatch. Please sign in again.', {
      bucket: 'documents',
    })
  }

  if (!file) {
    throw new DocumentUploadError('file', 'No PDF selected.', { bucket: 'documents' })
  }

  const filePath = buildDocumentStoragePath(userId, file.name)

  const { error: uploadError } = await supabase.storage.from("documents").upload(filePath, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: 'application/pdf',
  })

  if (uploadError) {
    if (isDocumentsBucketMissingError(uploadError)) {
      throw new DocumentUploadError('storage', BUCKET_NOT_FOUND_MESSAGE, {
        bucket: 'documents',
        filePath,
        storageMessage: uploadError.message,
      })
    }
    if (isStoragePermissionError(uploadError)) {
      throw new DocumentUploadError('storage', STORAGE_PERMISSION_MESSAGE, {
        bucket: 'documents',
        filePath,
        storageMessage: uploadError.message,
      })
    }
    throw new DocumentUploadError('storage', uploadError.message || 'Storage upload failed', {
      bucket: 'documents',
      filePath,
      storageMessage: uploadError.message,
    })
  }

  const { data: urlData } = supabase.storage.from("documents").getPublicUrl(filePath)
  const publicUrl = urlData?.publicUrl || ''

  const metadata = {
    user_id: user.id,
    name: documentName,
    doc_type: documentType,
    file_url: publicUrl,
    file_path: filePath,
  }

  const { data: row, error: insertError } = await supabase
    .from('documents')
    .insert(metadata)
    .select()
    .single()

  if (insertError) {
    throw new DocumentUploadError('database', insertError.message || 'Database insert failed', {
      bucket: 'documents',
      filePath,
      databaseMessage: insertError.message,
      databaseCode: insertError.code,
      databaseDetails: insertError.details,
      databaseHint: insertError.hint,
    })
  }

  return { row, filePath, publicUrl, bucket: 'documents' }
}
