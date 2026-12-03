import TextFormat from './TextFormat'
import { useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { isPdfArtwork, removeWebsitePage } from './portfolio'
import type { Portfolio } from './portfolio'

export default function PdfPagesEditor({ portfolio, setPortfolio, showPage }: {
  portfolio: Portfolio
  setPortfolio: Dispatch<SetStateAction<Portfolio>>
  showPage: (id: string) => void
}) {
  const [range, setRange] = useState('')
  const [destination, setDestination] = useState('')
  const [message, setMessage] = useState('')
  const sheets = portfolio.work.filter(isPdfArtwork)
  const pages = portfolio.pdfWebsitePages ?? []
  const sheetNumber = (item: (typeof sheets)[number], index: number) => item.pdfPage ?? index + 1
  const options = <><option value="">Home</option>{pages.map((page) => <option key={page.id} value={page.id}>{page.title || 'Untitled page'}</option>)}</>

  function assign(ids: Set<string>, pageId: string) {
    setPortfolio((current) => ({ ...current, work: current.work.map((item) => ids.has(item.id)
      ? { ...item, pdfWebsitePage: pageId || undefined } : item) }))
  }

  function assignRange() {
    const ranges = range.split(',').map((item) => /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(item))
    if (!ranges.length || ranges.some((match) => !match || Number(match[1]) < 1 || (match[2] && Number(match[2]) < Number(match[1])))) {
      setMessage('Enter page numbers or ranges, like 1-5, 8.')
      return
    }
    const ids = new Set(sheets.filter((item, index) => {
      const number = sheetNumber(item, index)
      return ranges.some((match) => match && number >= Number(match[1]) && number <= Number(match[2] ?? match[1]))
    }).map((item) => item.id))
    if (!ids.size) { setMessage('No imported PDF pages matched that range.'); return }
    assign(ids, destination)
    setMessage(`Moved ${ids.size} PDF ${ids.size === 1 ? 'page' : 'pages'}.`)
  }

  if (!sheets.length) return null
  return <details className="pdf-page-editor" id="pdf-website-pages">
    <summary>Organize PDF into website pages</summary>
    <div className="pdf-page-controls">
      <p>Keep sheets on Home or move them to named pages in the website menu.</p>
      {pages.map((page, index) => <div className="pdf-page-name" key={page.id}>
        <label>Page {index + 1} name<input value={page.title} maxLength={60} onFocus={() => showPage(page.id)} onChange={(event) => {
          const title = event.target.value
          setPortfolio((current) => ({ ...current, pdfWebsitePages: current.pdfWebsitePages?.map((item) => item.id === page.id ? { ...item, title } : item) }))
        }} /></label>
        <button type="button" className="edit-button" onClick={() => {
          if (destination === page.id) setDestination('')
          setPortfolio((current) => removeWebsitePage(current, page.id))
          setMessage('Website page removed. Its PDF sheets are back on Home.')
        }}>Remove page</button>
        <div className="media-caption-format"><TextFormat field={'page:' + page.id} label="Page name" portfolio={portfolio} setPortfolio={setPortfolio} /></div>
      </div>)}
      <button type="button" className="primary import-button" onClick={() => {
        const id = 'pdf-' + crypto.randomUUID().slice(0, 8)
        setPortfolio((current) => ({ ...current, websiteLayout: 'multi', pdfWebsitePages: [...(current.pdfWebsitePages ?? []), { id, title: 'Collection ' + (pages.length + 1) }] }))
        setDestination(id)
      }}>Add website page</button>
      {pages.length > 0 && <>
        <div className="pdf-bulk-controls">
          <label>PDF page numbers<input type="text" value={range} placeholder="1-5, 8" onChange={(event) => setRange(event.target.value)} /></label>
          <label>Move to<select value={destination} onChange={(event) => setDestination(event.target.value)}>{options}</select></label>
          <button type="button" className="edit-button" disabled={!range.trim()} onClick={assignRange}>Move selected numbers</button>
        </div>
        <div className="pdf-sheet-list">{sheets.map((item, index) => <label key={item.id}>
          <img src={item.src} alt="" loading="lazy" /><span>PDF page {sheetNumber(item, index)}</span>
          <select aria-label={'Website page for PDF page ' + sheetNumber(item, index)} value={item.pdfWebsitePage ?? ''} onChange={(event) => assign(new Set([item.id]), event.target.value)}>{options}</select>
        </label>)}</div>
      </>}
      <p className="message" role="status">{message}</p>
    </div>
  </details>
}
