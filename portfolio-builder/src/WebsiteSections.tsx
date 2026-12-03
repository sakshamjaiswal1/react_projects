import { useEffect, useRef, useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { hiddenWebsiteSections, isPdfArtwork, removeWebsitePage, sectionLabels, websiteSectionOrder } from './portfolio'
import type { Portfolio, SectionImageLayout, WebsitePage } from './portfolio'
import TextFormat from './TextFormat'
import UploadBox from './UploadBox'

export default function WebsiteSections({ portfolio, setPortfolio, order, titles, business, pages, layout, edit, back, next, preview, showPage, upload, loading, message }: {
  portfolio: Portfolio
  setPortfolio: Dispatch<SetStateAction<Portfolio>>
  order: string[]
  titles: Record<string, string>
  business: boolean
  pages: WebsitePage[]
  layout: ReactNode
  edit: (id: string) => ReactNode
  back: () => void
  next: () => void
  preview: () => void
  showPage: (id: string) => void
  upload: (files: File[], id: string) => void
  loading: boolean
  message: string
}) {
  const [selected, setSelected] = useState('')
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')
  const heading = useRef<HTMLInputElement>(null)
  useEffect(() => { if (selected) heading.current?.focus() }, [selected])
  const custom = portfolio.customSections ?? []
  const multi = portfolio.websiteLayout === 'multi' || pages.length > 0
  const editablePages = multi ? (portfolio.pdfWebsitePages ?? []) : []
  const selectedPage = editablePages.find((page) => page.id === selected)
  const pageFor = (id: string) => pages.find((page) => page.sectionIds?.includes(id))?.id ?? 'site-home'
  const removed = hiddenWebsiteSections(portfolio)
  const available = Object.keys(sectionLabels).filter((id) =>
    !order.includes(id) && (id !== 'focus' || removed.includes(id)) && (business || (id !== 'products' && id !== 'services')))
  const section = custom.find((item) => item.id === selected)
  const label = (id: string) => custom.find((item) => item.id === id)?.title.trim() || (order.includes(id) && titles[id]) || sectionLabels[id as keyof typeof sectionLabels] || 'Custom section'

  function move(id: string, neighbor: string) {
    setPortfolio((current) => ({ ...current, sectionOrder: websiteSectionOrder(current, true)
      .map((item) => item === id ? neighbor : item === neighbor ? id : item) }))
    setNotice(label(id) + ' moved.')
  }

  function moveToPage(id: string, destination: string) {
    setPortfolio((current) => ({ ...current, websiteLayout: 'multi', pdfWebsitePages: current.pdfWebsitePages?.map((page) => {
      const ids = (page.sectionIds ?? []).filter((sectionId) => sectionId !== id)
      return { ...page, sectionIds: page.id === destination ? [...ids, id] : ids }
    }) }))
    showPage(destination)
  }

  function add() {
    setAdding(false)
    const id = 'section-' + crypto.randomUUID()
    setPortfolio((current) => {
      const sectionOrder = websiteSectionOrder(current, true)
      sectionOrder.splice(sectionOrder.indexOf('about') + 1, 0, id)
      return { ...current, sectionOrder, customSections: [...(current.customSections ?? []), { id, title: 'New section', text: '' }] }
    })
    setSelected(id)
    setNotice('Section added to the website.')
  }

  function remove(id: string) {
    setPortfolio((current) => ({ ...current, hiddenSections: [...new Set([...hiddenWebsiteSections(current), id])] }))
    if (selected === id) setSelected('')
    setNotice(label(id) + ' deleted from the website.')
  }

  function update(changes: Partial<NonNullable<Portfolio['customSections']>[number]>) {
    setPortfolio((current) => ({ ...current, customSections: current.customSections?.map((item) => item.id === selected ? { ...item, ...changes } : item) }))
  }

  function openEditor(id: string) {
    if (id && id !== selected) showPage(editablePages.some((page) => page.id === id) ? id : pageFor(id))
    setSelected(id === selected ? '' : id)
    setAdding(false)
    setNotice('')
  }

  return <section className="site-sections" aria-labelledby="website-sections">
    <div className="section-heading"><h2 id="website-sections">Website structure</h2><button type="button" className="primary" aria-expanded={adding} onClick={() => setAdding(!adding)}>Add section</button></div>
    <div className="section-heading">
      <button className="edit-button" type="button" onClick={back}>Back to website details</button>
      <button className="edit-button review-mobile-preview" type="button" onClick={preview}>Preview website</button>
    </div>
    <p className="message" role="status">{notice}</p>
    {layout}
    {adding && <div className="section-picker" role="group" aria-label="Available section types">
      {[...available, ...custom.filter((item) => removed.includes(item.id)).map((item) => item.id), 'custom'].map((id) => <button className="edit-button" key={id} type="button" onClick={() => {
        if (id === 'custom') add()
        else if (removed.includes(id)) {
          setPortfolio((current) => ({ ...current, hiddenSections: hiddenWebsiteSections(current).filter((item) => item !== id) }))
          setSelected(id)
          setAdding(false)
          setNotice(label(id) + ' added back.')
        }
        else {
          setSelected(id)
          setAdding(false)
          setNotice('Add content to show this section on your website.')
        }
      }}>{id === 'projects' && pages.length ? 'Separate projects section' : label(id)}</button>)}
    </div>}
    {selected && !selectedPage && <div className="custom-section-editor" key={selected}>
      <div className="section-heading"><h3>{label(selected)}</h3><button className="edit-button" type="button" onClick={() => openEditor('')}>Close editor</button></div>
      {!section ? edit(selected) : <>
      <label>Section heading<input ref={heading} value={section.title} maxLength={120} onChange={(event) => update({ title: event.target.value })} /></label>
      <label>Section text<textarea rows={4} value={section.text} maxLength={4000} onChange={(event) => update({ text: event.target.value })} /></label>
      <UploadBox label={section.image ? 'Replace section image' : 'Add section image'} onFiles={(files) => upload(files, section.id)} disabled={loading} />
      <TextFormat field={'section-title:' + section.id} label="Section heading" portfolio={portfolio} setPortfolio={setPortfolio} />
      <TextFormat field={'section-text:' + section.id} label="Section text" portfolio={portfolio} setPortfolio={setPortfolio} />
      {section.image && ([
        ['position', 'Image position', ['above', 'below', 'beside']],
        ['width', 'Image width', ['small', 'medium', 'full']],
        ['align', 'Image alignment', ['left', 'center', 'right']],
      ] as const).map(([key, label, options]) => {
        const layout: SectionImageLayout = section.imageLayout ?? { position: 'below', width: 'full', align: 'center' }
        return <label key={key}>{label}<select value={layout[key]} onChange={(event) => update({ imageLayout: { ...layout, [key]: event.target.value } })}>
          {options.map((option) => <option key={option} value={option}>{option[0].toUpperCase() + option.slice(1)}</option>)}
        </select></label>
      })}
      {section.image && <button className="edit-button" type="button" onClick={() => update({ image: undefined })}>Remove image</button>}
      </>}
      {order.includes(selected) && editablePages.length > 0 && <label>Move section to
        <select value={pageFor(selected)} onChange={(event) => moveToPage(selected, event.target.value)}>
          <option value="site-home">Home</option>
          {editablePages.map((page) => <option key={page.id} value={page.id}>{page.title.trim() || 'Untitled page'}</option>)}
        </select>
      </label>}
      {message && <p className="message" role="status">{message}</p>}
    </div>}
    <p className="message">{multi ? 'Each page has its own menu link. Sections are the content on that page.' : 'All your sections appear on Home.'}</p>
    {[{ id: 'site-home', title: 'Home' }, ...editablePages].map((page) => {
      const ids = order.filter((id) => pageFor(id) === page.id)
      const sheets = page.id === 'site-home' ? 0 : portfolio.work.filter((item) => isPdfArtwork(item) && item.pdfWebsitePage === page.id && !portfolio.hiddenIds?.includes(item.id)).length
      return <div className="website-page-group" key={page.id}>
        <div className="section-heading"><h3>{page.title.trim() || 'Untitled page'}</h3>
          {page.id !== 'site-home' && <div className="website-page-actions">
            <button type="button" className="edit-button" aria-expanded={selected === page.id} onClick={() => openEditor(page.id)}>{selected === page.id ? 'Close editor' : 'Edit page'}</button>
            <button type="button" className="edit-button section-delete" aria-label={'Delete page ' + (page.title.trim() || 'Untitled page')} onClick={() => {
              setPortfolio((current) => removeWebsitePage(current, page.id))
              if (selected === page.id || ids.includes(selected)) setSelected('')
              showPage('site-home')
              setNotice(ids.length || sheets ? 'Page deleted. Its content moved to Home.' : 'Empty page deleted.')
            }}>Delete page</button>
          </div>}
        </div>
        {selectedPage?.id === page.id && <div className="custom-section-editor">
          <label>Page name
            <input ref={heading} value={page.title} maxLength={60} onChange={(event) => {
              const title = event.target.value
              setPortfolio((current) => ({ ...current, pdfWebsitePages: current.pdfWebsitePages?.map((item) => item.id === page.id ? { ...item, title } : item) }))
            }} />
          </label>
          <TextFormat field={'page:' + page.id} label="Page name" portfolio={portfolio} setPortfolio={setPortfolio} />
        </div>}
        {sheets > 0 && <p className="message">{sheets} imported PDF {sheets === 1 ? 'sheet' : 'sheets'}</p>}
        {ids.length === 0 && sheets === 0 && <p className="message">No sections yet.</p>}
        {ids.length > 0 && <ol>{ids.map((id, index) => <li key={id}>
        <button type="button" aria-expanded={id === selected} onClick={() => openEditor(id)}>{label(id)}</button>
        <button type="button" aria-label={'Move ' + label(id) + ' up'} disabled={!index} onClick={() => move(id, ids[index - 1])}>↑</button>
        <button type="button" aria-label={'Move ' + label(id) + ' down'} disabled={index === ids.length - 1} onClick={() => move(id, ids[index + 1])}>↓</button>
        <button className="section-delete" type="button" aria-label={'Delete ' + label(id) + ' section'} title="Delete section" onClick={() => remove(id)}><Trash2 size={16} aria-hidden="true" /></button>
      </li>)}</ol>}
      </div>
    })}
    {multi && <button type="button" className="edit-button" onClick={() => {
      const id = 'pdf-' + crypto.randomUUID()
      setPortfolio((current) => ({ ...current, websiteLayout: 'multi', pdfWebsitePages: [...(current.pdfWebsitePages ?? []), { id, title: 'New page', sectionIds: [] }] }))
      setSelected(id)
    }}>Add page</button>}
    <nav className="step-actions" aria-label="Website structure navigation">
      <button type="button" className="edit-button" onClick={back}>Back</button>
      <button type="button" className="primary" onClick={next}>Next</button>
    </nav>
  </section>
}
