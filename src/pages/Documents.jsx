import { useState, useEffect, useRef, useCallback } from 'react'
import { FileText, Plus, Upload } from 'lucide-react'
import MobileShell from '../components/MobileShell'
import PageHeader from '../components/PageHeader'
import { FetchErrorInline } from '../components/FetchErrorInline'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import { isDemoUserId } from '../lib/demoSession'
import { withTimeout, logFetch, toFetchError, FETCH_TIMEOUT_MS, UPLOAD_TIMEOUT_MS } from '../lib/fetchUtils'
import {
  BUCKET_NOT_FOUND_MESSAGE,
  checkDocumentsBucketAvailable,
  createDocumentsSignedUrl,
  deleteDocumentFromStorage,
  DocumentUploadError,
  documentsStorageErrorMessage,
  formatDocumentUploadErrorDisplay,
  formatDocumentsStorageError,
  isDocumentsBucketMissingError,
  uploadDocument,
} from '../lib/documentsStorage'
import { cacheDocumentsSnapshot } from '../lib/offlineEmergencyCache'
import { validateDocumentPdfFile } from '../lib/documentUploadValidation'
import RoadSosLoadingScreen from '../components/RoadSosLoadingScreen'
import { useLoadingTimeout } from '../hooks/useLoadingTimeout'

const PAGE = 'Documents'
const DOC_TYPES = [
  'Insurance',
  'RC',
  'Driving License',
  'Pollution Certificate',
  'Medical documents',
  'Other',
]

const DEMO_DOCS_KEY = 'roadsos_demo_docs'

function formatUploadedDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString()
}

export default function Documents() {
  const { user } = useAuth()
  const userId = user?.id
  const { toast } = useToast()
  const fileRef = useRef(null)
  const mountedRef = useRef(true)
  const [docs, setDocs] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [fetchError, setFetchError] = useState(null)
  const [storageSetupError, setStorageSetupError] = useState(null)
  const [showAdd, setShowAdd] = useState(false)
  const [newDoc, setNewDoc] = useState({ name: '', doc_type: 'Driving License' })
  const [selectedFile, setSelectedFile] = useState(null)
  const [fileFeedback, setFileFeedback] = useState(null)

  const resetAddForm = useCallback(() => {
    setNewDoc({ name: '', doc_type: 'Driving License' })
    setSelectedFile(null)
    setFileFeedback(null)
    if (fileRef.current) fileRef.current.value = ''
  }, [])

  const closeAddModal = useCallback(() => {
    setShowAdd(false)
    resetAddForm()
  }, [resetAddForm])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const loadDocs = useCallback(async () => {
    if (!userId) {
      if (mountedRef.current) {
        setDocs([])
        setFetchError(null)
        setStorageSetupError(null)
        setLoading(false)
      }
      return
    }

    logFetch('fetch started', PAGE, userId)
    if (mountedRef.current) {
      setLoading(true)
      setFetchError(null)
      setStorageSetupError(null)
    }

    try {
      if (isDemoUserId(userId)) {
        const data = JSON.parse(localStorage.getItem(`${DEMO_DOCS_KEY}_${userId}`) || '[]')
        if (mountedRef.current) setDocs(data)
        cacheDocumentsSnapshot(data, userId)
        logFetch('fetch success', PAGE, userId, { count: data.length, demo: true })
        return
      }

      const bucketCheck = await withTimeout(
        checkDocumentsBucketAvailable(),
        FETCH_TIMEOUT_MS,
        `${PAGE} bucket`
      )
      if (!bucketCheck.ok && mountedRef.current) {
        setStorageSetupError(bucketCheck.message)
      }

      const { data, error } = await withTimeout(
        supabase
          .from('documents')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
        FETCH_TIMEOUT_MS,
        PAGE
      )
      if (error) throw error
      const list = data || []
      if (mountedRef.current) setDocs(list)
      cacheDocumentsSnapshot(list, userId)
      logFetch('fetch success', PAGE, userId, { count: list.length })
    } catch (err) {
      const storageMsg = formatDocumentsStorageError(err)
      const msg = storageMsg || toFetchError(err)
      logFetch('fetch failed', PAGE, userId, { error: msg })
      if (mountedRef.current) {
        if (storageMsg) setStorageSetupError(storageMsg)
        else setFetchError(msg)
        setDocs([])
      }
    } finally {
      logFetch('loading false', PAGE, userId)
      if (mountedRef.current) setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    loadDocs()
  }, [loadDocs])

  useEffect(() => {
    if (!loading) return undefined
    const safetyTimer = window.setTimeout(() => {
      logFetch('loading false (safety timeout)', PAGE, userId)
      if (mountedRef.current) setLoading(false)
    }, FETCH_TIMEOUT_MS + 500)
    return () => window.clearTimeout(safetyTimer)
  }, [loading, userId])

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const result = validateDocumentPdfFile(file)
    if (!result.ok) {
      setSelectedFile(null)
      setFileFeedback({
        type: 'error',
        title: result.title,
        message: result.message,
        acceptedFormat: result.acceptedFormat || null,
      })
      if (fileRef.current) fileRef.current.value = ''
      return
    }

    setSelectedFile(file)
    setFileFeedback({ type: 'success' })
  }

  const handleUpload = async () => {
    if (!selectedFile) return

    if (!userId) {
      const msg = 'Not signed in. Please sign in and try again.'
      setFileFeedback({ type: 'upload-error', title: 'Upload failed', message: msg })
      toast(msg, 'error')
      return
    }

    if (storageSetupError) {
      toast(storageSetupError, 'error')
      setFileFeedback({
        type: 'upload-error',
        title: 'Upload failed',
        message: storageSetupError,
      })
      return
    }

    const check = validateDocumentPdfFile(selectedFile)
    if (!check.ok) {
      setSelectedFile(null)
      setFileFeedback({
        type: 'error',
        title: check.title,
        message: check.message,
        acceptedFormat: check.acceptedFormat || null,
      })
      return
    }

    setUploading(true)
    setFileFeedback(null)

    try {
      const file = selectedFile
      const docName = newDoc.name.trim() || file.name.replace(/\.pdf$/i, '')
      const docType = newDoc.doc_type

      if (isDemoUserId(userId)) {
        const list = [
          ...docs,
          {
            id: `d-${Date.now()}`,
            name: docName,
            doc_type: docType,
            file_url: file.name,
            created_at: new Date().toISOString(),
          },
        ]
        localStorage.setItem(`${DEMO_DOCS_KEY}_${userId}`, JSON.stringify(list))
        setDocs(list)
        cacheDocumentsSnapshot(list, userId)
      } else {
        logFetch('fetch started', `${PAGE} upload`, userId, { docName, docType })
        await withTimeout(
          uploadDocument({
            userId,
            file,
            documentName: docName,
            documentType: docType,
          }),
          UPLOAD_TIMEOUT_MS,
          `${PAGE} upload`
        )
        await loadDocs()
        logFetch('fetch success', `${PAGE} upload`, userId)
      }

      toast('Document uploaded successfully', 'success')
      closeAddModal()
    } catch (err) {
      const display = formatDocumentUploadErrorDisplay(err)
      logFetch('fetch failed', `${PAGE} upload`, userId, { error: display })

      if (
        err instanceof DocumentUploadError &&
        err.message === BUCKET_NOT_FOUND_MESSAGE
      ) {
        if (mountedRef.current) setStorageSetupError(BUCKET_NOT_FOUND_MESSAGE)
      } else if (isDocumentsBucketMissingError(err)) {
        if (mountedRef.current) setStorageSetupError(BUCKET_NOT_FOUND_MESSAGE)
      }

      setFileFeedback({
        type: 'upload-error',
        title: 'Upload failed',
        message: display,
      })
      toast(display.split('\n')[0], 'error')
    } finally {
      setUploading(false)
    }
  }

  const viewDoc = async (doc) => {
    if (storageSetupError) {
      toast(storageSetupError, 'error')
      return
    }

    if (doc.file_path && userId && !isDemoUserId(userId)) {
      try {
        const { data, error } = await withTimeout(
          createDocumentsSignedUrl(doc.file_path, 120),
          FETCH_TIMEOUT_MS,
          `${PAGE} view`
        )
        if (error) {
          const msg = documentsStorageErrorMessage(error, toFetchError(error))
          if (isDocumentsBucketMissingError(error)) setStorageSetupError(msg)
          toast(msg, 'error')
          return
        }
        if (data?.signedUrl) {
          window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
          return
        }
      } catch (err) {
        toast(documentsStorageErrorMessage(err, toFetchError(err)), 'error')
        return
      }
    }

    const url = doc.file_url
    if (url && /^https?:\/\//i.test(url)) {
      window.open(url, '_blank', 'noopener,noreferrer')
      return
    }
    toast('Document preview not available yet', 'info')
  }

  const deleteDoc = async (id) => {
    const doc = docs.find((d) => d.id === id)
    setUploading(true)
    try {
      if (isDemoUserId(userId)) {
        const list = docs.filter((d) => d.id !== id)
        localStorage.setItem(`${DEMO_DOCS_KEY}_${userId}`, JSON.stringify(list))
        setDocs(list)
        cacheDocumentsSnapshot(list, userId)
      } else {
        if (doc?.file_path) {
          const { error: storageError } = await deleteDocumentFromStorage(doc.file_path)
          if (storageError && !isDocumentsBucketMissingError(storageError)) {
            throw storageError
          }
        }
        const { error } = await withTimeout(
          supabase.from('documents').delete().eq('id', id),
          undefined,
          `${PAGE} delete`
        )
        if (error) throw error
        await loadDocs()
      }
      toast('Document removed', 'info')
    } catch (err) {
      toast(documentsStorageErrorMessage(err, toFetchError(err)), 'error')
    } finally {
      setUploading(false)
    }
  }

  const { showLoading } = useLoadingTimeout(loading)

  if (showLoading) {
    return <RoadSosLoadingScreen message="Loading your safety tools…" />
  }

  return (
    <MobileShell>
      <PageHeader
        title="Doc Locker"
        subtitle="Licence, RC & insurance"
        back
        right={
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            disabled={Boolean(storageSetupError)}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary disabled:opacity-50"
          >
            <Plus className="h-5 w-5 text-white" />
          </button>
        }
      />
      <div className="px-5 pb-10">
        {fetchError ? (
          <FetchErrorInline message={fetchError} onRetry={loadDocs} />
        ) : (
          <>
            {storageSetupError && (
              <FetchErrorInline className="mb-4" message={storageSetupError} onRetry={loadDocs} />
            )}
            {docs.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-card p-8 text-center">
            <FileText className="mx-auto h-10 w-10 text-text-secondary" />
            <p className="mt-3 font-medium">No documents uploaded yet</p>
            <p className="mt-1 text-sm text-text-secondary">
              Upload your licence, RC, insurance or medical document for emergency access.
            </p>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              disabled={Boolean(storageSetupError)}
              className="mt-4 rounded-xl bg-primary px-6 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Upload Document
            </button>
            <div className="mt-4 space-y-0.5 text-xs text-text-secondary">
              <p>Supported format: PDF (.pdf)</p>
              <p>Maximum size: 10 MB</p>
            </div>
          </div>
            ) : (
          <div className="space-y-3">
            {docs.map((d) => (
              <div key={d.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-card p-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10">
                  <FileText className="h-5 w-5 text-accent" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">{d.name}</p>
                    <span className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-text-secondary">
                      📄 PDF
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary">{d.doc_type || 'Document'}</p>
                  <p className="text-[10px] text-text-secondary/70">
                    Uploaded {formatUploadedDate(d.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => viewDoc(d)}
                    className="rounded-lg border border-white/[0.08] bg-white/5 px-3 py-1.5 text-xs font-semibold text-primary"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteDoc(d.id)}
                    disabled={uploading}
                    className="rounded-lg border border-white/[0.08] bg-white/5 px-3 py-1.5 text-xs font-medium text-text-secondary disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              disabled={Boolean(storageSetupError)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-card py-4 font-medium disabled:opacity-50"
            >
              <Upload className="h-5 w-5 text-primary" /> Upload Document
            </button>
            <div className="space-y-0.5 text-center text-xs text-text-secondary">
              <p>Supported format: PDF (.pdf)</p>
              <p>Maximum size: 10 MB</p>
            </div>
          </div>
            )}
          </>
        )}

        {showAdd && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60">
            <div className="w-full max-w-[430px] rounded-t-3xl border-t border-white/[0.08] bg-card p-6">
              <h3 className="text-lg font-bold">Upload document</h3>
              <input
                className="mt-4 w-full rounded-2xl bg-white/5 px-4 py-3 outline-none"
                placeholder="Document name"
                value={newDoc.name}
                onChange={(e) => setNewDoc((p) => ({ ...p, name: e.target.value }))}
              />
              <select
                className="mt-3 w-full rounded-2xl bg-white/5 px-4 py-3 outline-none"
                value={newDoc.doc_type}
                onChange={(e) => setNewDoc((p) => ({ ...p, doc_type: e.target.value }))}
              >
                {DOC_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={handleFileSelect}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-white disabled:opacity-60"
              >
                <Upload className="h-5 w-5" /> Choose PDF
              </button>
              <div className="mt-3 space-y-0.5 text-center text-xs text-text-secondary">
                <p>Supported format: PDF (.pdf)</p>
                <p>Maximum size: 10 MB</p>
              </div>

              {fileFeedback?.type === 'upload-error' && (
                <div className="mt-3 rounded-2xl border border-emergency/30 bg-emergency/10 p-4">
                  <p className="font-semibold text-emergency">{fileFeedback.title}</p>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-text-secondary">
                    {fileFeedback.message}
                  </p>
                </div>
              )}

              {fileFeedback?.type === 'error' && (
                <div className="mt-3 rounded-2xl border border-emergency/30 bg-emergency/10 p-4">
                  <p className="font-semibold text-emergency">{fileFeedback.title}</p>
                  <p className="mt-1 text-sm text-text-secondary">{fileFeedback.message}</p>
                  {fileFeedback.acceptedFormat && (
                    <p className="mt-2 text-xs text-text-secondary">
                      Accepted format:
                      <br />• {fileFeedback.acceptedFormat}
                    </p>
                  )}
                </div>
              )}

              {fileFeedback?.type === 'success' && selectedFile && (
                <div className="mt-3 rounded-2xl border border-success/30 bg-success/10 p-4">
                  <p className="text-sm font-semibold text-success">PDF selected successfully.</p>
                  <p className="mt-0.5 text-xs text-text-secondary">Ready to upload.</p>
                  <p className="mt-1 truncate text-[11px] text-text-secondary/80">{selectedFile.name}</p>
                </div>
              )}

              <button
                type="button"
                disabled={uploading || !selectedFile}
                onClick={handleUpload}
                className="mt-4 w-full rounded-2xl border border-white/[0.08] bg-white/5 py-3.5 text-sm font-semibold text-primary disabled:opacity-40"
              >
                {uploading ? 'Uploading...' : 'Upload document'}
              </button>
              <button
                type="button"
                onClick={closeAddModal}
                className="mt-3 w-full py-2 text-sm text-text-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </MobileShell>
  )
}
