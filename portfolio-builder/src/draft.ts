import { useCallback, useEffect, useRef, useState } from 'react'
import type { Portfolio } from './portfolio'
import type { CanvasDraft } from './CanvasEditor'

export type EditorStep = 'type' | 'start' | 'goal' | 'details' | 'design' | 'media' | 'products' | 'review'

export type Draft = {
  projectId?: string
  canvasDraft?: CanvasDraft
  step?: EditorStep
  portfolio: Portfolio
  profileLink: string
  videoLink: string
  draftStarted: boolean
  editing: boolean
  editingProducts: boolean
  customizing: boolean
  autoFilled: Partial<Record<string, boolean>>
  autoCaptions: string[]
}

let database: Promise<IDBDatabase> | undefined
function openDraftDatabase() {
  return database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('portfolio-builder', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('drafts')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  }).catch((error) => {
    database = undefined
    throw error
  })
}

async function storedDraft() {
  const db = await openDraftDatabase()
  return new Promise<Draft | undefined>((resolve, reject) => {
    const request = db.transaction('drafts', 'readonly').objectStore('drafts').get('current')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveDraft(draft: Draft) {
  const db = await openDraftDatabase()
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('drafts', 'readwrite')
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error)
    transaction.objectStore('drafts').put(draft, 'current')
    if (draft.projectId) transaction.objectStore('drafts').put(draft, 'project:' + draft.projectId)
  })
}

export async function listProjects() {
  const db = await openDraftDatabase()
  return new Promise<Draft[]>((resolve, reject) => {
    const request = db.transaction('drafts', 'readonly').objectStore('drafts').getAll(IDBKeyRange.bound('project:', 'project:\uffff'))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export function useDraftAutosave(draft: Draft, restore: (draft: Draft) => void) {
  const [ready, setReady] = useState(false)
  const [restored, setRestored] = useState(false)
  const [status, setStatus] = useState('')
  const latest = useRef(draft)
  const saved = useRef<Draft | undefined>(undefined)
  const writing = useRef(false)
  const initial = useRef(true)

  useEffect(() => {
    let active = true
    void storedDraft().then((value) => {
      if (!active || !value) return
      restore(value)
      setRestored(true)
      setStatus('Saved')
    }).catch(() => {
      if (active) setStatus('Browser storage unavailable')
    }).finally(() => {
      if (active) setReady(true)
    })
    return () => { active = false }
  }, [restore])

  const flush = useCallback(async () => {
      if (writing.current || latest.current === saved.current) return
      writing.current = true
      const snapshot = latest.current
      setStatus('Saving…')
      try {
        await saveDraft(snapshot)
        saved.current = snapshot
        setStatus(snapshot === latest.current ? 'Saved' : 'Saving…')
      } catch {
        setStatus('Draft could not be saved')
      } finally {
        writing.current = false
      }
  }, [])

  useEffect(() => {
    if (!ready) return
    latest.current = draft
    if (initial.current) {
      saved.current = draft
      initial.current = false
      return
    }
    setStatus('Saving…')
    const timer = window.setTimeout(() => void flush(), 350)
    return () => window.clearTimeout(timer)
  }, [draft, ready, flush])

  useEffect(() => {
    if (!ready) return
    const interval = window.setInterval(() => void flush(), 2500)
    const onHide = () => { if (document.hidden) void flush() }
    const onExit = () => void flush()
    window.addEventListener('pagehide', onExit)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('pagehide', onExit)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [ready, flush])

  return { ready, restored, status }
}
