import { useEffect, useRef, useState } from 'react'
import type { Media } from './portfolio'

type Candidate = { id: string; title: string; href: string; thumbnail: string }

function reelId(value: string) {
  try {
    const url = new URL(value.trim().startsWith('https://') ? value.trim() : 'https://' + value.trim())
    if (!['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(url.hostname) || url.username || url.password || url.port) return ''
    return /^\/(?:reel|reels)\/([\w-]{5,20})\/?$/.exec(url.pathname)?.[1] ?? ''
  } catch { return '' }
}

function storedAsset(value: unknown) {
  return typeof value === 'string' && /^\/api\/profile\?media=[a-f0-9]{64}\.(webp|mp4|webm)$/.test(value)
    ? new URL(value, window.location.origin).href : ''
}

export default function InstagramVideos({ handle, included, onAdd }: { handle: string; included: string[]; onAdd: (videos: Media[]) => void }) {
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [status, setStatus] = useState('')
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  async function browse() {
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setStatus('Looking for public Instagram videos…')
    try {
      const response = await fetch('/api/profile?' + new URLSearchParams({ instagram: handle, videos: '1' }), { signal: controller.signal })
      if (!response.ok) throw new Error()
      const data = await response.json() as { candidates?: Candidate[] }
      setCandidates(data.candidates ?? [])
      setLoaded(true)
      setStatus(data.candidates?.length ? '' : 'Instagram didn’t list any public clips here. Paste a Reel link below to try adding it directly.')
    } catch {
      if (!controller.signal.aborted) setStatus('Couldn’t load the list. Try again or paste a public Reel link.')
    } finally { if (!controller.signal.aborted) setBusy(false) }
  }

  async function add(ids: string[]) {
    const unique = [...new Set(ids)].filter((id) => !included.includes(id))
    if (!unique.length) { setStatus('That video is already on your website.'); return }
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    let added = 0
    let skipped = 0
    try {
      for (const id of unique) {
        setStatus(`Adding video ${added + skipped + 1} of ${unique.length}…`)
        try {
          const response = await fetch('/api/profile?' + new URLSearchParams({ reel: id }), { signal: controller.signal })
          if (!response.ok) throw new Error()
          const data = await response.json() as { video?: { src?: string; poster?: string; title?: string } }
          const src = storedAsset(data.video?.src)
          if (!src) throw new Error()
          const candidate = candidates.find((item) => item.id === id)
          onAdd([{ id, kind: 'video', isReel: true, src, poster: storedAsset(data.video?.poster) || undefined,
            title: candidate?.title || data.video?.title || 'Instagram video', href: 'https://www.instagram.com/reel/' + id + '/' }])
          added++
        } catch {
          if (controller.signal.aborted) return
          skipped++
        }
      }
      setSelected([])
      if (added && !skipped) setLink('')
      const success = added ? `Added ${added} ${added === 1 ? 'video' : 'videos'} to your website.` : ''
      const failure = skipped ? `Couldn’t save ${skipped === 1 ? 'one video' : skipped + ' videos'}. Try a different public Reel or upload a video file.` : ''
      setStatus([success, failure].filter(Boolean).join(' '))
    } finally { if (!controller.signal.aborted) setBusy(false) }
  }

  const available = candidates.filter((item) => !included.includes(item.id))
  return <details className="instagram-videos">
    <summary>Add more Instagram videos</summary>
    <div className="instagram-video-controls">
      {handle && <>
        <button type="button" className="edit-button" disabled={busy} onClick={() => void browse()}>
          {loaded ? 'Reload available videos' : 'Browse profile videos'}
        </button>
        <a className="edit-button" href={`https://www.instagram.com/${encodeURIComponent(handle)}/reels/`} target="_blank" rel="noreferrer">Open profile Reels ↗</a>
      </>}
      {candidates.length > 0 && <div className="instagram-video-candidates">
        {candidates.map((item) => {
          const added = included.includes(item.id)
          return <div className="instagram-video-choice" key={item.id}>
            <label>
              <input type="checkbox" checked={added || selected.includes(item.id)} disabled={busy || added} onChange={(event) => {
                const checked = event.target.checked
                setSelected((current) => checked ? [...current, item.id] : current.filter((id) => id !== item.id))
              }} />
              {item.thumbnail && <img src={item.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.hidden = true }} />}
              <span>{item.title}{added && <small>Already included</small>}</span>
            </label>
            <a href={item.href} target="_blank" rel="noreferrer" aria-label={'Open ' + item.title + ' on Instagram'}>↗</a>
          </div>
        })}
      </div>}
      {available.length > 0 && <button type="button" className="primary import-button" disabled={busy || !selected.length}
        onClick={() => void add(selected)}>Add selected videos</button>}
      <form className="video-link-form" onSubmit={(event) => {
        event.preventDefault()
        const id = reelId(link)
        if (!id) { setStatus('Enter a public Instagram Reel link.'); return }
        void add([id])
      }}>
        <label>Instagram Reel link<input type="url" value={link} placeholder="https://www.instagram.com/reel/…" onChange={(event) => setLink(event.target.value)} /></label>
        <button className="edit-button" type="submit" disabled={busy || !link.trim()}>Add Reel</button>
      </form>
      <p className="message" role="status">{status}</p>
    </div>
  </details>
}
