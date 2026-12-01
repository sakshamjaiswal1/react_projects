import { useCallback, useMemo, useState } from 'react'
import { ArrowUpRight, Check, Download, Film, GripVertical, Layers, Link2, Monitor, Smartphone, X } from 'lucide-react'
import CountryCodePicker from './CountryCodePicker'
import UploadBox, { imageTypes, videoTypes } from './UploadBox'
import { businessChannels, colorCombos, contactEmail, defaultPhoneCountry, designs, fonts, goals, isBlankPortfolio, linkedVideo, palettes, parseContactPhone, productCurrencies, productCurrency, productLayouts, renderPortfolio, resumeSections, siteTypeFor, websiteLink } from './portfolio'
import type { Design, Media, Portfolio, Product, ProductLayout, ResumeSection, Style } from './portfolio'
import type { PdfDraft } from './resume'
import { profileFromLink, suggestDesign } from './profile'
import { compressUpload, packageWebsite } from './export'
import { useDraftAutosave } from './draft'
import type { Draft, EditorStep } from './draft'


const initial: Portfolio = { name: '', headline: '', bio: '', link: '', design: 'studio', work: [] }
const incompleteMessage = "We couldn't get everything from this profile. Fill in the rest below."
type DetailField = 'name' | 'headline' | 'bio' | 'link' | 'phone' | 'email' | 'address' | 'booking'
const resumeKeys = Object.keys(resumeSections) as ResumeSection[]
const pdfFields = { name: 'Name', headline: 'Headline', bio: 'Bio', email: 'Email', phone: 'Phone', address: 'Address', link: 'Website or profile link' } as const
const pdfKeys = Object.keys(pdfFields) as (keyof typeof pdfFields)[]
const detailIds = { name: 'site-name', headline: 'site-headline', bio: 'site-bio', link: 'site-link',
  phone: 'contact-phone', email: 'contact-email', address: 'contact-address', booking: 'booking-link' }
const publicHelper = 'This will be visible to everyone on your website.'

function AutoFilled({ show }: { show: boolean }) {
  return show ? <small className="autofilled-tag">Auto-filled</small> : null
}

async function readFile(file: File, allowVideo: boolean): Promise<Media> {
  const image = imageTypes.split(',').includes(file.type)
  const video = allowVideo && videoTypes.split(',').includes(file.type)
  if (!image && !video) throw new Error(file.name + ' has an unsupported format.')
  const limit = image ? 5 : 20
  if (file.size > limit * 1024 ** 2) throw new Error(file.name + ' exceeds ' + limit + ' MB.' + (video ? ' Add a video link instead.' : ''))
  const content = image ? await compressUpload(file) : file
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read ' + file.name))
    reader.onload = () => resolve({
      id: crypto.randomUUID(),
      kind: video ? 'video' : 'image',
      title: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
      src: String(reader.result),
    })
    reader.readAsDataURL(content)
  })
}

function MediaThumbnail({ item }: { item: Media }) {
  return <span className="media-thumb" aria-hidden="true">
    {item.kind === 'image' || item.poster ? <img src={item.poster || item.src} alt="" loading="lazy" draggable={false} />
      : item.kind === 'video' && item.src ? <video src={item.src + '#t=0.1'} preload="metadata" muted playsInline />
        : item.kind === 'video' ? <Film size={18} /> : <span>Text</span>}
  </span>
}

export default function App() {
  const [portfolio, setPortfolio] = useState(initial)
  const [mobile, setMobile] = useState(false)
  const [loading, setLoading] = useState(false)
  const [packaging, setPackaging] = useState(false)
  const [message, setMessage] = useState('')
  const [importMessage, setImportMessage] = useState('')
  const [importing, setImporting] = useState(false)
  const [incomplete, setIncomplete] = useState(false)
  const [confirmation, setConfirmation] = useState<{ name: string; count: number } | null>(null)
  const [autoFilled, setAutoFilled] = useState<Partial<Record<DetailField | ResumeSection, boolean>>>({})
  const [touchedFields, setTouchedFields] = useState<Partial<Record<DetailField, boolean>>>({})
  const [checkedDetails, setCheckedDetails] = useState(false)
  const [autoCaptions, setAutoCaptions] = useState<Set<string>>(() => new Set())
  const [profileLink, setProfileLink] = useState('')
  const [editing, setEditing] = useState(false)
  const [portfolioDetailsOpen, setPortfolioDetailsOpen] = useState(false)
  const [customizing, setCustomizing] = useState(false)
  const [editingProducts, setEditingProducts] = useState(false)
  const [quickEdits, setQuickEdits] = useState(false)
  const [workspaceView, setWorkspaceView] = useState<'edit' | 'preview'>('edit')
  const [draftStarted, setDraftStarted] = useState(false)
  const [agentPreview, setAgentPreview] = useState('')
  const [videoLink, setVideoLink] = useState('')
  const [videoLinkError, setVideoLinkError] = useState('')
  const [draggedMedia, setDraggedMedia] = useState<string | null>(null)
  const [startMethod, setStartMethod] = useState<'profile' | 'pdf'>('profile')
  const [pdfReview, setPdfReview] = useState<PdfDraft | null>(null)
  const [pdfAutoFields, setPdfAutoFields] = useState<Set<string>>(() => new Set())
  const [pdfMessage, setPdfMessage] = useState('')
  const [pdfFailed, setPdfFailed] = useState(false)
  const [readingPdf, setReadingPdf] = useState(false)
  const [step, setStep] = useState<EditorStep>('type')
  const draft = useMemo(() => ({
    portfolio, profileLink, videoLink, draftStarted, editing, editingProducts, customizing, step,
    autoFilled, autoCaptions: [...autoCaptions],
  }), [portfolio, profileLink, videoLink, draftStarted, editing, editingProducts, customizing, step, autoFilled, autoCaptions])
  const restore = useCallback((saved: Draft) => {
    setPortfolio(saved.portfolio)
    setProfileLink(saved.profileLink)
    setVideoLink(saved.videoLink)
    setDraftStarted(saved.draftStarted)
    setEditing(saved.editing)
    setEditingProducts(saved.editingProducts)
    setCustomizing(saved.customizing)
    setStep(saved.step ?? (siteTypeFor(saved.portfolio) ? 'start' : 'type'))
    setAutoFilled(saved.autoFilled)
    setAutoCaptions(new Set(saved.autoCaptions))
  }, [])
  const autosave = useDraftAutosave(draft, restore)
  const html = useMemo(() => renderPortfolio(portfolio), [portfolio])
  const samplePreview = isBlankPortfolio(portfolio) && !agentPreview
  const previewHtml = useMemo(() => samplePreview ? renderPortfolio(portfolio, false, true) : html, [portfolio, samplePreview, html])
  const phoneCountry = portfolio.phoneCountry ?? defaultPhoneCountry
  const detailErrors: Partial<Record<DetailField, string>> = {
    name: portfolio.name.trim() ? undefined : 'Enter a name for your website.',
    headline: portfolio.headline.trim() ? undefined : 'Enter a headline for your website.',
    link: portfolio.link.trim() && !websiteLink(portfolio.link) ? 'Enter a valid website or profile link.' : undefined,
    phone: portfolio.phone?.trim() && !parseContactPhone(portfolio.phone, phoneCountry)
      ? 'Enter a valid phone number for the selected country.' : undefined,
    email: portfolio.email?.trim() && !contactEmail(portfolio.email) ? 'Enter a valid email address, such as name@example.com.' : undefined,
    booking: portfolio.booking?.trim() && !websiteLink(portfolio.booking) ? 'Enter a valid booking link.' : undefined,
  }
  const siteType = siteTypeFor(portfolio)
  const business = siteType === 'business'
  const invalidProduct = business && (portfolio.products ?? []).find((product) => product.name.trim() && product.link.trim() && !websiteLink(product.link))
  const theme = designs[portfolio.design]
  const style = portfolio.style ?? {}
  const palette = palettes[style.palette ?? theme.palette]
  const hasDraft = draftStarted || Boolean(portfolio.name.trim())
  const hasBusinessContact = Object.values(businessChannels(portfolio)).some(Boolean)
  const hasProducts = portfolio.products?.some((product) => product.name.trim())
  const displayGoal = portfolio.goal === 'products' && !business ? 'work' : portfolio.goal
  const steps: EditorStep[] = ['type', 'start', 'goal', 'details', 'design',
    ...(business && displayGoal === 'products' ? ['products', 'media'] as const : business ? ['media', 'products'] as const : ['media'] as const),
    'review']
  const stepLabels: Record<EditorStep, string> = {
    type: 'Website type', start: 'Start your draft', goal: 'Choose a goal', details: business ? 'Business details' : 'Portfolio details',
    design: 'Design', media: 'Media', products: 'Products', review: 'Preview & download',
  }
  const currentStep = siteType && steps.includes(step) ? step : 'type'
  const stepIndex = steps.indexOf(currentStep)
  const busyImport = importing || readingPdf
  const hasMedia = portfolio.work.some((media) => media.kind !== 'text' && (media.src || media.videoProvider) && !portfolio.hiddenIds?.includes(media.id))

  function updateStyle<K extends keyof Style>(field: K, value: Style[K]) {
    setAgentPreview('')
    setPortfolio((current) => ({ ...current, style: { ...current.style, [field]: value } }))
  }

  function chooseSiteType(type: NonNullable<Portfolio['siteType']>) {
    setWorkspaceView('edit')
    setStep('start')
    setPortfolio((current) => ({
      ...current, siteType: type,
      goal: type === 'personal' && current.goal === 'products' ? 'work' : current.goal ?? (type === 'personal' ? 'work' : 'enquiries'),
    }))
  }

  function goToStep(next: EditorStep) {
    setWorkspaceView('edit')
    setStep(next)
    if (next === 'details' || next === 'media') setEditing(true)
    if (next === 'products') setEditingProducts(true)
    window.requestAnimationFrame(() => document.getElementById('editor-progress')?.scrollIntoView({ block: 'start' }))
  }

  function updateProduct(id: string, changes: Partial<Product>) {
    setAgentPreview('')
    setPortfolio((current) => ({ ...current, products: current.products?.map((product) => product.id === id ? { ...product, ...changes } : product) }))
  }

  async function importPdf(file?: File) {
    if (!file) return
    setPdfReview(null)
    setPdfFailed(false)
    if ((!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') || file.size > 10 * 1024 ** 2) {
      setPdfFailed(true)
      setPdfMessage('Choose a PDF file up to 10 MB. You can also enter details manually below.')
      setDraftStarted(true)
      openEditor('details')
      return
    }
    setReadingPdf(true)
    setPdfMessage('Opening your PDF…')
    try {
      const { parsePdf } = await import('./pdfImport')
      const { draft: extracted, partial } = await parsePdf(file, setPdfMessage)
      setPdfReview(extracted)
      setPdfAutoFields(new Set([...pdfKeys.filter((key) => extracted[key]), ...resumeKeys.filter((key) => extracted.resume[key])]))
      setPdfMessage(partial ? 'Some pages or images could not be included. You can add the rest below.' : '')
      window.requestAnimationFrame(() => document.getElementById('pdf-review-heading')?.focus())
    } catch {
      setPdfFailed(true)
      setPdfMessage("We couldn't read this PDF. You can try another file or enter your details below.")
      setDraftStarted(true)
      openEditor('details')
    } finally {
      setReadingPdf(false)
    }
  }

  function applyPdf(extracted: PdfDraft) {
    const { work, resume, phone, ...details } = extracted
    const parsed = parseContactPhone(phone)
    setPortfolio((current) => ({
      ...current, ...details, phone: parsed?.country ? parsed.nationalNumber : phone, phoneCountry: parsed?.country, resume,
      work, logo: undefined, avatar: undefined, heroId: undefined, hiddenIds: undefined, booking: '',
    }))
    setAgentPreview('')
    setAutoFilled(Object.fromEntries([...pdfAutoFields].map((key) => [key, true])))
    setAutoCaptions(new Set(work.map((item) => item.id)))
    setTouchedFields({})
    setCheckedDetails(false)
    setIncomplete(false)
    setConfirmation(null)
    setPdfReview(null)
    setDraftStarted(true)
    setPdfMessage('PDF details added to your draft.')
    openEditor('details')
  }

  async function createFromLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const profile = profileFromLink(profileLink)
    if (!profile) {
      setImportMessage('Enter a full public profile URL, such as https://www.instagram.com/yourname/.')
      return
    }
    setImporting(true)
    setProfileLink(profile.link)
    setTouchedFields({})
    setCheckedDetails(false)
    setAgentPreview('')
    setImportMessage('')
    setIncomplete(false)
    setConfirmation(null)
    let name = profile.name
    let fetchedName = ''
    let bio = ''
    let imported = false
    let work: Media[] = []
    let phone = ''
    let email = ''
    let address = ''
    let booking = ''
    let skipped = 0
    let avatar: Media | undefined
    try {
      if (profile.instagram || profile.bluesky) {
        const query = new URLSearchParams(profile.instagram ? { instagram: profile.instagram } : { bluesky: profile.bluesky })
        const response = await fetch('/api/profile?' + query, { signal: AbortSignal.timeout(30_000) })
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const details = await response.json()
          if (details.available) {
            fetchedName = typeof details.name === 'string' ? details.name.trim() : ''
            name = fetchedName || name
            bio = typeof details.bio === 'string' ? details.bio : ''
            const assetUrl = (value: string) => value.startsWith('/api/profile?media=') ? new URL(value, window.location.origin).href : ''
            work = Array.isArray(details.work) ? (details.work as Media[]).flatMap((item) => {
              if (item.kind === 'text') return [item]
              const src = assetUrl(item.src)
              const poster = item.poster ? assetUrl(item.poster) : undefined
              return src && (!item.poster || poster) ? [{ ...item, src, poster }] : []
            }) : []
            skipped = Number.isSafeInteger(details.skipped) && details.skipped > 0 ? details.skipped : 0
            phone = typeof details.phone === 'string' ? details.phone : ''
            email = typeof details.email === 'string' ? details.email : ''
            address = typeof details.address === 'string' ? details.address : ''
            booking = typeof details.booking === 'string' ? details.booking : ''
            const avatarUrl = typeof details.avatar === 'string' ? assetUrl(details.avatar) : ''
            if (avatarUrl) avatar = { id: 'profile-avatar', kind: 'image', src: avatarUrl, title: name + ' profile photo' }
            imported = true
          }
        }
      }
    } catch {
      // The URL still works as a starting point when the public metadata is unavailable.
    }
    const design = suggestDesign(name, [bio, ...work.map((item) => item.title)].join(' '))
    const importedPhone = parseContactPhone(phone)
    setPortfolio((current) => ({ ...current, name, headline: name, bio, avatar, heroId: undefined, hiddenIds: undefined, link: profile.link, design, style: undefined,
      phone: importedPhone?.country ? importedPhone.nationalNumber : phone, phoneCountry: importedPhone?.country, email, address, booking, resume: undefined,
      work: [...work, ...current.work.filter((item) => item.src.startsWith('data:') || item.videoProvider)] }))
    setAutoFilled({ name: Boolean(fetchedName), headline: Boolean(fetchedName), bio: Boolean(bio.trim()),
      link: imported, phone: Boolean(phone), email: Boolean(email), address: Boolean(address), booking: Boolean(booking) })
    setAutoCaptions(new Set(work.map((item) => item.id)))
    if (!imported || !fetchedName || !bio.trim() || !avatar || !work.length || skipped) {
      setIncomplete(true)
      setImportMessage(skipped ? `${skipped} ${skipped === 1 ? 'post was' : 'posts were'} skipped because media could not be saved.` : '')
      openEditor('details')
    } else {
      setEditing(false)
      setWorkspaceView('edit')
      setConfirmation({ name, count: work.length })
    }
    setImporting(false)
  }

  function openEditor(target: string, products = false) {
    setWorkspaceView('edit')
    setStep(products ? 'products' : 'details')
    if (products) setEditingProducts(true)
    else setEditing(true)
    window.requestAnimationFrame(() => document.getElementById(target)?.focus())
  }

  function changeGallery(id: string, direction?: number) {
    setPortfolio((current) => {
      const work = [...current.work]
      const index = work.findIndex((media) => media.id === id)
      if (index < 0) return current
      if (direction === undefined) work.splice(index, 1)
      else if (index + direction >= 0 && index + direction < work.length) {
        const [item] = work.splice(index, 1)
        work.splice(index + direction, 0, item)
      }
      return { ...current, work, heroId: direction === undefined && current.heroId === id ? undefined : current.heroId }
    })
  }

  function toggleGalleryItem(id: string) {
    setPortfolio((current) => {
      const hidden = current.hiddenIds ?? []
      return hidden.includes(id)
        ? { ...current, hiddenIds: hidden.filter((item) => item !== id) }
        : { ...current, hiddenIds: [...hidden, id], heroId: current.heroId === id ? undefined : current.heroId }
    })
  }

  async function generateWithSkill() {
    const input = profileFromLink(profileLink)
    if (!input?.instagram) {
      setImportMessage('Enter a public Instagram profile link to run the portfolio skill.')
      return
    }
    setAgentPreview('')
    setImporting(true)
    setImportMessage('Starting the portfolio skill…')
    try {
      const response = await fetch('/api/agent?' + new URLSearchParams({ instagram: input.instagram }), { method: 'POST' })
      const created = await response.json()
      if (!response.ok || typeof created.id !== 'string') throw new Error(created.error || 'The local runner is unavailable.')
      for (;;) {
        const result = await fetch('/api/agent/' + encodeURIComponent(created.id))
        const job = await result.json()
        if (!result.ok || job.status === 'failed') throw new Error(job.message || job.error || 'Generation failed.')
        setImportMessage(job.message)
        if (job.status === 'ready') {
          setAgentPreview(job.preview)
          return
        }
        await new Promise((resolve) => window.setTimeout(resolve, 2000))
      }
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : 'The local runner is unavailable.')
    } finally {
      setImporting(false)
    }
  }

  function update(field: DetailField, value: string) {
    setAutoFilled((current) => ({ ...current, [field]: false }))
    setPortfolio((current) => ({ ...current, [field]: value }))
  }

  function detailsInput(field: DetailField, label: string, options: { type?: string; maxLength: number; placeholder?: string; helper?: string }) {
    const id = detailIds[field]
    const error = (touchedFields[field] || checkedDetails) ? detailErrors[field] : undefined
    const required = field === 'name' || field === 'headline'
    const describedBy = [options.helper && id + '-help', error && id + '-error'].filter(Boolean).join(' ') || undefined
    const input = <input id={id} type={options.type} value={portfolio[field] ?? ''} maxLength={options.maxLength}
        required={required} placeholder={options.placeholder} autoComplete={field === 'phone' ? 'tel-national' : undefined}
        aria-invalid={Boolean(error)} aria-describedby={describedBy}
        onChange={(e) => update(field, e.target.value)}
        onBlur={(e) => {
          const value = e.currentTarget.value
          setTouchedFields((current) => ({ ...current, [field]: true }))
          if (options.type === 'url') {
            const normalized = websiteLink(value)
            if (normalized && normalized !== value) update(field, normalized)
          }
          if (field === 'phone' && value.trim().startsWith('+')) {
            const international = parseContactPhone(value, phoneCountry)
            if (international?.country) setPortfolio((current) => ({
              ...current, phoneCountry: international.country, phone: international.nationalNumber,
            }))
          }
        }} />
    return <div className="detail-field">
      <label htmlFor={id}><span>{label} {required && <span className="required-label" aria-hidden="true">*</span>} <AutoFilled show={Boolean(autoFilled[field])} /></span></label>
      {field === 'phone' ? <div className="phone-fields">
        <CountryCodePicker value={phoneCountry} onChange={(country) => {
          setAutoFilled((current) => ({ ...current, phone: false }))
          setPortfolio((current) => ({ ...current, phoneCountry: country }))
        }} />
        {input}
      </div> : input}
      {options.helper && <small id={id + '-help'} className="field-help">{options.helper}</small>}
      {error && <small id={id + '-error'} className="field-error">{error}</small>}
    </div>
  }

  function validateExport() {
    const firstError = (Object.keys(detailErrors) as DetailField[]).find((field) => detailErrors[field])
    if (firstError) {
      setCheckedDetails(true)
      openEditor(detailIds[firstError])
      return false
    }
    if (invalidProduct) {
      openEditor('product-link-' + invalidProduct.id, true)
      return false
    }
    return true
  }

  async function addFiles(files: File[], target: 'work' | 'logo' | 'projectPhotos' | { product: string } = 'work') {
    if (!files.length) return
    setLoading(true)
    setMessage('')
    const media: Media[] = []
    const errors: string[] = []
    try {
      for (const file of files) {
        try {
          media.push(await readFile(file, target === 'work'))
        } catch (error) {
          errors.push(error instanceof Error && error.message.includes(file.name) ? error.message : 'Could not process ' + file.name + '.')
        }
      }
      if (!media.length) return
      setAgentPreview('')
      if (typeof target === 'object') updateProduct(target.product, { photo: media[0] })
      else setPortfolio((current) => target === 'logo'
        ? { ...current, logo: { ...media[0], title: (current.name || 'Brand') + ' logo' } }
        : { ...current, [target]: [...(current[target] ?? []), ...media] })
    } finally {
      setMessage(errors.join(' '))
      setLoading(false)
    }
  }

  function addVideoLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const video = linkedVideo(videoLink)
    if (!video) {
      setVideoLinkError('Enter a YouTube video or Google Drive file link.')
      return
    }
    setAgentPreview('')
    setPortfolio((current) => ({ ...current, work: [...current.work, {
      ...video, id: crypto.randomUUID(), kind: 'video', title: video.videoProvider + ' video', src: '',
    }] }))
    setVideoLink('')
    setVideoLinkError('')
  }

  function moveMediaTo(sourceId: string, targetId: string) {
    setPortfolio((current) => {
      const source = current.work.findIndex((item) => item.id === sourceId)
      const target = current.work.findIndex((item) => item.id === targetId)
      if (source < 0 || target < 0 || source === target) return current
      const work = [...current.work]
      const [item] = work.splice(source, 1)
      work.splice(target, 0, item)
      return { ...current, work }
    })
  }

  function saveFile(blob: Blob, extension: string) {
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = (portfolio.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'portfolio') + extension
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function downloadWebsite() {
    if (!validateExport()) return
    setPackaging(true)
    setMessage('Preparing website files…')
    try {
      const { bytes, skipped } = await packageWebsite(portfolio)
      saveFile(new Blob([new Uint8Array(bytes)], { type: 'application/zip' }), '.zip')
      setMessage(skipped
        ? `Offline ZIP downloaded. ${skipped} ${skipped === 1 ? 'item was' : 'items were'} omitted because media could not be packaged.`
        : 'Offline ZIP downloaded with its media files.')
    } catch {
      setMessage('The ZIP could not be created. You can still download the HTML.')
    } finally {
      setPackaging(false)
    }
  }

  if (!autosave.ready) return <p className="export-status" role="status">Loading your draft…</p>

  return (
    <>
      <header className="masthead">
        <div className="brand"><span className="brand-mark"><Layers size={23} strokeWidth={1.8} aria-hidden="true" /></span>
          <div><h1>Portfolio Builder</h1><p>Turn your profile into a website.</p>
            <div className="draft-status" role="status">
              {autosave.restored && <span>Draft restored</span>}
              {autosave.status && <span>{autosave.status === 'Saved' && <Check size={13} aria-hidden="true" />}{autosave.status}</span>}
            </div>
          </div>
        </div>
      </header>
      <main className="workspace" data-view={workspaceView}>
        <div className="workspace-switch" role="group" aria-label="Workspace view">
          <button type="button" aria-pressed={workspaceView === 'edit'} onClick={() => setWorkspaceView('edit')}>Edit</button>
          <button type="button" aria-pressed={workspaceView === 'preview'} onClick={() => setWorkspaceView('preview')}>Preview</button>
        </div>
        <div className="editor">
          {siteType && <div id="editor-progress" className="editor-progress">
            <label htmlFor="editor-step">Step {stepIndex + 1} of {steps.length}</label>
            <select id="editor-step" value={currentStep} disabled={busyImport} onChange={(event) => goToStep(event.target.value as EditorStep)}>
              {steps.map((item) => <option value={item} key={item}>{stepLabels[item]}</option>)}
            </select>
          </div>}
          <section aria-labelledby="site-type" hidden={currentStep !== 'type'}>
            <h2 id="site-type">What are you building?</h2>
            <div className="designs start-options">
              <button type="button" aria-pressed={siteType === 'personal'} disabled={importing || readingPdf} onClick={() => chooseSiteType('personal')}>
                <strong>Personal portfolio</strong><small>For students, models, creators, and professionals</small>
              </button>
              <button type="button" aria-pressed={siteType === 'business'} disabled={importing || readingPdf} onClick={() => chooseSiteType('business')}>
                <strong>Business website</strong><small>For shops, studios, services, and other businesses</small>
              </button>
            </div>
          </section>
          {siteType && <>
          <section className="start-panel" aria-labelledby="import" hidden={currentStep !== 'start'}>
            <h2 id="import">Start your draft</h2>
            <div className="designs start-options" aria-label="Starting options">
              <button type="button" aria-pressed={startMethod === 'profile'} disabled={readingPdf || importing}
                onClick={() => setStartMethod('profile')}>Start with a profile link</button>
              <button type="button" aria-pressed={startMethod === 'pdf'} disabled={readingPdf || importing}
                onClick={() => setStartMethod('pdf')}>Upload a PDF / resume / portfolio</button>
            </div>
            {startMethod === 'profile' ? <>
            <form className="profile-start" onSubmit={createFromLink} noValidate>
              <label>Public profile URL<span className="profile-input"><Link2 size={17} aria-hidden="true" /><input type="url" required value={profileLink} onChange={(e) => setProfileLink(e.target.value)} placeholder="https://www.instagram.com/yourname/" /></span></label>
              {import.meta.env.DEV && <button className="primary import-button" type="button" onClick={generateWithSkill} disabled={importing || loading}>Generate with portfolio skill</button>}
              <button className={import.meta.env.DEV ? 'edit-button' : 'primary import-button'} disabled={importing || loading}>
                {importing ? 'Creating draft…' : 'Create website draft'}{!importing && <ArrowUpRight size={16} aria-hidden="true" />}
              </button>
            </form>
            <p className="message" role="status">{incomplete && !editing ? incompleteMessage : importMessage}</p>
            {confirmation && <div className="import-review">
              <h3>Does this look right?</h3>
              <p role="status">We found <strong>{confirmation.name}</strong>, a logo or profile photo, and <strong>{confirmation.count} {confirmation.count === 1 ? 'post' : 'posts'}</strong>.</p>
              <div className="import-review-actions">
                <button className="primary import-button" type="button" onClick={() => {
                  setConfirmation(null)
                  setImportMessage('Profile details confirmed. Your draft is ready to preview.')
                  goToStep('goal')
                }}><Check size={15} aria-hidden="true" />Looks good</button>
                <button className="edit-button" type="button" onClick={() => {
                  setConfirmation(null)
                  openEditor('details')
                }}>Edit details</button>
              </div>
            </div>}
            </> : <>
              <UploadBox label="Upload PDF" pdf disabled={readingPdf || loading} onFiles={(files) => void importPdf(files[0])} />
              <p className="message" role="status">{!pdfFailed || !editing ? pdfMessage : ''}</p>
              {pdfReview && <div className="import-review pdf-review">
                <h3 id="pdf-review-heading" tabIndex={-1}>Review PDF details</h3>
                <p>Check the text, contact details, and images before adding them to your draft.</p>
                {hasDraft && <p className="message">Using this PDF replaces the current draft’s profile details and work media.</p>}
                {pdfKeys.map((key) => <label key={key}><span>{pdfFields[key]} <AutoFilled show={pdfAutoFields.has(key)} /></span>
                  {key === 'bio' ? <textarea rows={3} maxLength={1200} value={pdfReview[key]} onChange={(event) => {
                    const value = event.target.value
                    setPdfReview({ ...pdfReview, [key]: value })
                  }} /> : <input maxLength={key === 'name' ? 100 : key === 'headline' ? 140 : key === 'phone' ? 30 : key === 'address' ? 180 : 2048}
                    value={pdfReview[key]} onChange={(event) => {
                      const value = event.target.value
                      setPdfReview({ ...pdfReview, [key]: value })
                    }} />}
                </label>)}
                {resumeKeys.map((key) => <label key={key}><span>{resumeSections[key]} <AutoFilled show={pdfAutoFields.has(key)} /></span>
                  <textarea rows={3} maxLength={6000} value={pdfReview.resume[key] ?? ''} onChange={(event) => {
                    const value = event.target.value
                    setPdfReview({ ...pdfReview, resume: { ...pdfReview.resume, [key]: value } })
                  }} />
                </label>)}
                {pdfReview.work.map((item) => <div className="media-row" key={item.id}>
                  <MediaThumbnail item={item} /><span>{item.title} <AutoFilled show /></span>
                  <button type="button" aria-label={'Remove ' + item.title} onClick={() => setPdfReview({ ...pdfReview, work: pdfReview.work.filter((image) => image.id !== item.id) })}><X size={16} /></button>
                </div>)}
                <div className="import-review-actions">
                  <button className="primary import-button" type="button" onClick={() => applyPdf(pdfReview)}>Use PDF details</button>
                  <button className="edit-button" type="button" onClick={() => { setPdfReview(null); setPdfMessage('') }}>Cancel</button>
                </div>
              </div>}
            </>}
            {!hasDraft && <button className="edit-button" type="button" disabled={busyImport} onClick={() => {
              setDraftStarted(true)
              goToStep('goal')
            }}>Start from scratch</button>}
          </section>
          <section aria-labelledby="draft-goal" hidden={currentStep !== 'goal'}>
            <h2 id="draft-goal">What should visitors do?</h2>
            <div className="designs">
              {Object.entries(goals).filter(([key]) => business || key !== 'products').map(([key, label]) => <button key={key} type="button" aria-pressed={displayGoal === key}
                onClick={() => {
                  setAgentPreview('')
                  setPortfolio((current) => ({ ...current, goal: key as Portfolio['goal'] }))
                }}>{label}{displayGoal === key && <Check size={14} aria-hidden="true" />}</button>)}
            </div>
          </section>
          <section aria-labelledby="review-step" hidden={currentStep !== 'review'}>
            <h2 id="review-step">Preview &amp; download</h2>
            <p className="message">Check how your website looks before downloading.</p>
            {hasDraft && (!portfolio.name.trim() || (displayGoal === 'enquiries' && !hasBusinessContact) || (displayGoal === 'products' ? !hasProducts : !hasMedia)) &&
              <div className="draft-checklist">
                <h3>Before publishing</h3>
                {!portfolio.name.trim() && <button className="edit-button" type="button" onClick={() => openEditor('site-name')}>Add a site name</button>}
                {displayGoal === 'enquiries' && !hasBusinessContact && <button className="edit-button" type="button" onClick={() => openEditor('contact-email')}>Add an email, phone or booking link</button>}
                {displayGoal === 'products' && !hasProducts && <button className="edit-button" type="button" onClick={() => openEditor('add-product', true)}>Add your first product</button>}
                {displayGoal !== 'products' && !hasMedia && <>
                  <UploadBox label="Add photos or videos" multiple videos disabled={loading || importing} onFiles={(files) => void addFiles(files)} />
                  {editing && (loading || message) && <p className="message" role="status">{loading ? 'Adding media…' : message}</p>}
                </>}
              </div>}
            <button className="edit-button review-mobile-preview" type="button" onClick={() => setWorkspaceView('preview')}>Open preview</button>
            <div className="import-review-actions">
              <button className="primary" onClick={downloadWebsite} disabled={loading || busyImport || packaging}>
                <Download size={17} aria-hidden="true" /> {packaging ? 'Packaging…' : 'Download website ZIP'}
              </button>
              <button className="edit-button" onClick={() => { if (validateExport()) { saveFile(new Blob([html], { type: 'text/html;charset=utf-8' }), '.html'); setMessage('HTML downloaded.') } }}
                disabled={loading || busyImport}>Download HTML</button>
            </div>
            {portfolio.name && <p className="message">To publish, upload the website ZIP to <a href="https://app.netlify.com/drop" target="_blank" rel="noopener noreferrer">Netlify Drop</a>.</p>}
            <p className="message" role="status">{loading ? 'Adding media…' : message}</p>
          </section>
          <section aria-labelledby="design" hidden={currentStep !== 'design'}>
            <h2 id="design">Design</h2>
            <div className="designs layout-choices">
              {Object.entries(designs).map(([key, option]) => {
                return (
                  <button key={key} aria-pressed={portfolio.design === key} onClick={() => {
                    setAgentPreview('')
                    setPortfolio((current) => ({ ...current, design: key as Design }))
                  }}>
                    <span className={'layout-thumb layout-' + key} aria-hidden="true"><i /><i /><i /><i /></span>
                    <strong>{option.label}</strong>
                    {portfolio.design === key && <Check className="layout-check" size={14} aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
            <h3>Color combinations</h3>
            <div className="color-combos">
              {colorCombos.map((key) => {
                const combo = palettes[key]
                return <button key={key} type="button" aria-pressed={(style.palette ?? theme.palette) === key}
                  onClick={() => {
                    setAgentPreview('')
                    setPortfolio((current) => ({ ...current, style: { ...current.style, palette: key, accent: undefined } }))
                  }}>
                  <span className="color-strip" aria-hidden="true">
                    {[combo.bg, combo.panel, combo.accent, combo.fg].map((color, index) => <i key={index} style={{ background: color }} />)}
                  </span>
                  <strong>{combo.label}</strong>
                </button>
              })}
            </div>
            <button className="edit-button" type="button" aria-expanded={customizing} onClick={() => setCustomizing(!customizing)}>Customize style</button>
            {customizing && <div className="style-controls">
              <label>Color palette<select value={style.palette ?? ''} onChange={(e) => updateStyle('palette', (e.target.value || undefined) as Style['palette'])}>
                <option value="">Layout default</option>
                {Object.entries(palettes).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}
              </select></label>
              <label>Accent color<input type="color" value={style.accent ?? palette.accent} onChange={(e) => updateStyle('accent', e.target.value)} /></label>
              {(['display', 'body'] as const).map((field) => (
                <label key={field}>{field === 'display' ? 'Heading font' : 'Body font'}
                  <select value={style[field] ?? ''} onChange={(e) => updateStyle(field, (e.target.value || undefined) as Style[typeof field])}>
                    <option value="">Layout default</option>
                    {Object.keys(fonts).map((font) => <option key={font}>{font}</option>)}
                  </select>
                </label>
              ))}
              <label>Photo gallery<select value={style.gallery ?? 'layout'} onChange={(e) => updateStyle('gallery', e.target.value as Style['gallery'])}>
                <option value="layout">Layout default</option><option value="grid">Compact grid</option><option value="wide">Wide grid</option><option value="list">List</option>
              </select></label>
              <label>Photo framing<select value={style.fit ?? 'contain'} onChange={(e) => updateStyle('fit', e.target.value as Style['fit'])}>
                <option value="contain">Show full photo</option><option value="cover">Fill the frame</option>
              </select></label>
              <label>Card corners<select value={style.corners ?? 'layout'} onChange={(e) => updateStyle('corners', e.target.value as Style['corners'])}>
                <option value="layout">Layout default</option><option value="square">Square</option><option value="rounded">Rounded</option>
              </select></label>
              <button className="edit-button" onClick={() => setPortfolio((current) => ({ ...current, style: undefined }))}>Reset style</button>
            </div>}
          </section>
          {business && <section aria-labelledby="products" hidden={currentStep !== 'products'}>
            <div className="section-heading"><h2 id="products">Products</h2>
              <button className="edit-button" type="button" aria-expanded={editingProducts} onClick={() => setEditingProducts(!editingProducts)}>
                {editingProducts ? 'Hide products' : 'Build a product showcase'}
              </button>
            </div>
            {editingProducts && <>
              <div className="designs product-designs">
                {Object.entries(productLayouts).map(([key, label]) => <button key={key} type="button"
                  aria-pressed={(portfolio.productLayout ?? 'grid') === key} onClick={() => {
                    setAgentPreview('')
                    setPortfolio((current) => ({ ...current, productLayout: key as ProductLayout }))
                  }}>
                  <span className={'product-diagram diagram-' + key} aria-hidden="true"><i /><i /><i /></span>
                  <strong>{label}</strong>
                </button>)}
              </div>
              {(portfolio.products ?? []).map((product, index) => <fieldset className="product-editor" key={product.id}>
                <legend>Product {index + 1}</legend>
                <label>Name<input value={product.name} maxLength={100} onChange={(e) => updateProduct(product.id, { name: e.target.value })} /></label>
                <div className="product-price-fields">
                  <label>Price<input value={product.price} inputMode="decimal" maxLength={40} placeholder="500" onChange={(e) => updateProduct(product.id, { price: e.target.value })} /></label>
                  <label>Currency<select value={productCurrency(product)} onChange={(e) => updateProduct(product.id, { currency: e.target.value as Product['currency'] })}>
                    {Object.entries(productCurrencies).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
                  </select></label>
                </div>
                <label className="full-width">Description<textarea value={product.description} maxLength={500} rows={2} onChange={(e) => updateProduct(product.id, { description: e.target.value })} /></label>
                <label className="full-width">Product or checkout URL<input id={'product-link-' + product.id} type="url" value={product.link}
                  aria-invalid={Boolean(product.link.trim() && !websiteLink(product.link))}
                  aria-describedby={product.link.trim() && !websiteLink(product.link) ? 'product-link-error-' + product.id : undefined}
                  onBlur={() => {
                    const normalized = websiteLink(product.link)
                    if (normalized && normalized !== product.link) updateProduct(product.id, { link: normalized })
                  }}
                  onChange={(e) => updateProduct(product.id, { link: e.target.value })} /></label>
                {product.link.trim() && !websiteLink(product.link) && <p className="field-error full-width" id={'product-link-error-' + product.id}>Enter a valid product link.</p>}
                <div className="full-width"><UploadBox label="Add product photo" disabled={loading || importing} onFiles={(files) => void addFiles(files, { product: product.id })} /></div>
                {product.photo && <div className="media-row full-width"><MediaThumbnail item={product.photo} />
                  <button className="edit-button" type="button" onClick={() => updateProduct(product.id, { photo: undefined })}>Remove photo</button>
                </div>}
                <button className="edit-button" type="button" onClick={() => setPortfolio((current) => ({
                  ...current, products: current.products?.filter((item) => item.id !== product.id),
                }))}>Remove product</button>
              </fieldset>)}
              <button id="add-product" className="primary import-button" type="button" onClick={() => {
                const product: Product = { id: crypto.randomUUID(), name: '', price: '', description: '', link: '' }
                setPortfolio((current) => ({ ...current, products: [...current.products ?? [], product] }))
                if (!portfolio.name.trim()) setEditing(true)
              }}>Add product</button>
              <p className="message">Add a product link for buyers, or enter your business contact details under Edit portfolio.</p>
              {loading || message ? <p className="message" role="status">{loading ? 'Adding media…' : message}</p> : null}
            </>}
          </section>}
          <section aria-labelledby="details" hidden={currentStep !== 'details'}>
            <h2 id="details" tabIndex={-1}>{stepLabels.details}</h2>
            {incomplete && <p className="message import-review" role="status">{incompleteMessage}</p>}
            {pdfFailed && <p className="message import-review" role="status">{pdfMessage}</p>}
            {detailsInput('name', 'Name', { maxLength: 100, placeholder: 'Brand or creator name' })}
            {detailsInput('headline', 'Headline', { maxLength: 140, placeholder: 'What do you do?' })}
            <label><span>Bio <AutoFilled show={Boolean(autoFilled.bio)} /></span><textarea value={portfolio.bio} maxLength={1200} onChange={(e) => update('bio', e.target.value)} rows={3} /></label>
            {detailsInput('link', 'Profile or website link', { type: 'url', maxLength: 2048, placeholder: 'https://…' })}
            {detailsInput('phone', business ? 'Business phone' : 'Phone (optional)', { type: 'tel', maxLength: 30, helper: publicHelper })}
            {detailsInput('email', business ? 'Business email' : 'Contact email', { type: 'email', maxLength: 254 })}
            {detailsInput('address', business ? 'Business address' : 'Location (optional)', { maxLength: 180, helper: publicHelper })}
            {detailsInput('booking', 'Booking link', { type: 'url', maxLength: 2048 })}
            {business && <label>Services<textarea rows={3} maxLength={3000} value={portfolio.businessServices ?? ''} onChange={(event) => {
              const businessServices = event.target.value
              setPortfolio((current) => ({ ...current, businessServices }))
            }} /></label>}
            {(!business || portfolio.resume || Boolean(portfolio.projectPhotos?.length)) && <details className="portfolio-sections"
              open={portfolioDetailsOpen} onToggle={(event) => setPortfolioDetailsOpen(event.currentTarget.open)}>
              <summary id="portfolio-details">Portfolio details</summary>
              {resumeKeys.map((key) => <div className="portfolio-section-fields" key={key}><label><span>{resumeSections[key]} <AutoFilled show={Boolean(autoFilled[key])} /></span>
              <textarea rows={3} maxLength={6000} value={portfolio.resume?.[key] ?? ''} onChange={(event) => {
                const value = event.target.value
                setAutoFilled((current) => ({ ...current, [key]: false }))
                setPortfolio((current) => ({ ...current, resume: { ...current.resume, [key]: value } }))
              }} />
            </label>
              {key === 'projects' && <>
                <UploadBox label="Add project photos" multiple disabled={loading || importing} onFiles={(files) => void addFiles(files, 'projectPhotos')} />
                {portfolio.projectPhotos?.map((photo) => <div className="media-row" key={photo.id}>
                  <MediaThumbnail item={photo} /><span>{photo.title}</span>
                  <button type="button" aria-label={'Remove ' + photo.title} onClick={() => setPortfolio((current) => ({
                    ...current, projectPhotos: current.projectPhotos?.filter((item) => item.id !== photo.id),
                  }))}><X size={16} /></button>
                </div>)}
                {(loading || message) && <p className="message" role="status">{loading ? 'Adding media…' : message}</p>}
              </>}
            </div>)}
            </details>}
          </section>
          <section aria-labelledby="media" hidden={currentStep !== 'media'}>
            <h2 id="media">Media</h2>
            <UploadBox label="Add brand logo" disabled={loading || importing} onFiles={(files) => void addFiles(files, 'logo')} />
            {portfolio.logo && <div className="media-row"><MediaThumbnail item={portfolio.logo} /><span>{portfolio.logo.title}</span><button aria-label="Remove logo" onClick={() => setPortfolio((current) => ({ ...current, logo: undefined }))}><X size={16} /></button></div>}
            {portfolio.avatar && <div className="media-row imported-avatar"><img src={portfolio.avatar.src} alt="" /><span>Profile photo <AutoFilled show /></span><button aria-label="Remove profile photo" onClick={() => setPortfolio((current) => ({ ...current, avatar: undefined }))}><X size={16} /></button></div>}
            <UploadBox label="Add work media" multiple videos disabled={loading || importing} onFiles={(files) => void addFiles(files)} />
            <form className="video-link-form" onSubmit={addVideoLink} noValidate>
              <label htmlFor="video-link">Video link</label>
              <div className="video-link-fields">
                <input id="video-link" type="url" value={videoLink} maxLength={2048} placeholder="YouTube or Google Drive URL"
                  aria-invalid={Boolean(videoLinkError)} aria-describedby={videoLinkError ? 'video-link-error' : undefined}
                  onChange={(event) => { setVideoLink(event.target.value); setVideoLinkError('') }} />
                <button type="submit" className="primary import-button">Add video</button>
              </div>
              {videoLinkError && <p id="video-link-error" className="field-error">{videoLinkError}</p>}
            </form>
            {portfolio.work.filter((item) => item.kind === 'image' && !item.isReel).length > 1 && <p className="message">Drag the handles to reorder work photos.</p>}
            {portfolio.work.map((item, index) => (
              <div className="media-row work-media-row" data-dragging={draggedMedia === item.id} key={item.id}
                onDragOver={(event) => {
                  if (draggedMedia && draggedMedia !== item.id && item.kind === 'image' && !item.isReel) {
                    event.preventDefault()
                    event.dataTransfer.dropEffect = 'move'
                  }
                }}
                onDrop={(event) => {
                  if (!draggedMedia || item.kind !== 'image' || item.isReel) return
                  event.preventDefault()
                  moveMediaTo(draggedMedia, item.id)
                  setDraggedMedia(null)
                }}>
                {item.kind === 'image' && !item.isReel && <span className="media-grip" draggable title="Drag to reorder" aria-hidden="true"
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('application/x-portfolio-media', item.id)
                    setDraggedMedia(item.id)
                  }}
                  onDragEnd={() => setDraggedMedia(null)}><GripVertical size={16} /></span>}
                <MediaThumbnail item={item} />
                <input aria-label={'Caption for item ' + (index + 1)} value={item.title} maxLength={140} onChange={(e) => {
                  const title = e.target.value
                  setAutoCaptions((current) => {
                    const next = new Set(current)
                    next.delete(item.id)
                    return next
                  })
                  setPortfolio((current) => ({ ...current, work: current.work.map((media) => media.id === item.id ? { ...media, title } : media) }))
                }}/>
                <AutoFilled show={autoCaptions.has(item.id)} />
                <button aria-label={'Remove item ' + (index + 1)} onClick={() => changeGallery(item.id)}><X size={16} /></button>
              </div>
            ))}
            <p className="message" role="status">{loading ? 'Adding media…' : message}</p>
          </section>
          {currentStep !== 'type' && <div className="step-actions">
            <button className="edit-button" type="button" disabled={busyImport} onClick={() => goToStep(steps[stepIndex - 1])}>Back</button>
            {stepIndex < steps.length - 1 && <button className="primary" type="button"
              disabled={busyImport || (currentStep === 'start' && (!hasDraft || Boolean(startMethod === 'pdf' ? pdfReview : confirmation)))}
              onClick={() => goToStep(steps[stepIndex + 1])}>Next <ArrowUpRight size={16} aria-hidden="true" /></button>}
          </div>}
          </>}
        </div>
        <section className="preview" aria-labelledby="preview">
          <div className="preview-bar"><div className="preview-title"><span className="live-dot" aria-hidden="true" /><h2 id="preview">Live preview</h2>{samplePreview && <span className="sample-tag">Sample content</span>}</div><div className="view-controls">
            {hasDraft && !agentPreview && <button className="quick-edit-toggle" type="button" aria-expanded={quickEdits} onClick={() => setQuickEdits(!quickEdits)}>Quick edits</button>}
            <button aria-label="Desktop preview" aria-pressed={!mobile} onClick={() => setMobile(false)}><Monitor size={18} /></button>
            <button aria-label="Phone preview" aria-pressed={mobile} onClick={() => setMobile(true)}><Smartphone size={18} /></button>
          </div></div>
          {quickEdits && hasDraft && !agentPreview && <div className="quick-edits">
            <label>Hero image<select value={portfolio.heroId ?? ''} onChange={(e) => {
              const heroId = e.target.value || undefined
              setPortfolio((current) => ({ ...current, heroId }))
            }}>
              <option value="">Automatic</option>
              {portfolio.work.filter((item) => item.kind === 'image' && !portfolio.hiddenIds?.includes(item.id)).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select></label>
            {portfolio.work.length > 0 && <ol aria-label="Gallery order">
              {portfolio.work.map((item, index) => <li key={item.id}>
                <span title={item.title}>{item.title}</span>
                <button type="button" aria-label={`Move item ${index + 1} up`} disabled={index === 0} onClick={() => changeGallery(item.id, -1)}>↑</button>
                <button type="button" aria-label={`Move item ${index + 1} down`} disabled={index === portfolio.work.length - 1} onClick={() => changeGallery(item.id, 1)}>↓</button>
                <button type="button" onClick={() => toggleGalleryItem(item.id)}>{portfolio.hiddenIds?.includes(item.id) ? 'Show' : 'Hide'}</button>
              </li>)}
            </ol>}
          </div>}
          <div className={'preview-stage' + (mobile ? ' is-phone' : '')}>
            <iframe title="Portfolio preview" className={mobile ? 'phone' : ''} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
              src={agentPreview || undefined} srcDoc={agentPreview ? undefined : previewHtml} />
          </div>
        </section>
      </main>
    </>
  )
}


