export const MAX_DOCUMENT_PDF_BYTES = 10 * 1024 * 1024

const BLOCKED_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'heic',
  'webp',
  'doc',
  'docx',
  'txt',
  'zip',
])

export function getFileExtension(filename = '') {
  const dot = filename.lastIndexOf('.')
  if (dot < 0) return ''
  return filename.slice(dot + 1).toLowerCase()
}

export function isPdfFile(file) {
  if (!file) return false
  const ext = getFileExtension(file.name)
  if (ext !== 'pdf') return false
  if (file.type && file.type !== 'application/pdf') return false
  return true
}

export function validateDocumentPdfFile(file) {
  if (!file) {
    return { ok: false, reason: 'missing' }
  }

  const ext = getFileExtension(file.name)

  if (BLOCKED_EXTENSIONS.has(ext) || ext !== 'pdf') {
    return {
      ok: false,
      reason: 'format',
      title: 'Unsupported File Format',
      message: 'Please upload your document in PDF format only.',
      acceptedFormat: 'PDF (.pdf)',
    }
  }

  if (file.type && file.type !== 'application/pdf') {
    return {
      ok: false,
      reason: 'format',
      title: 'Unsupported File Format',
      message: 'Please upload your document in PDF format only.',
      acceptedFormat: 'PDF (.pdf)',
    }
  }

  if (file.size > MAX_DOCUMENT_PDF_BYTES) {
    return {
      ok: false,
      reason: 'size',
      title: 'File Too Large',
      message: 'Please upload a PDF smaller than 10 MB.',
    }
  }

  return { ok: true, reason: 'valid' }
}
