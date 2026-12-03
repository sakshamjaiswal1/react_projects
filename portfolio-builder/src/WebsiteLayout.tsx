import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { isPdfArtwork, populatedPdfPages } from './portfolio'
import type { Portfolio, WebsitePage } from './portfolio'

export default function WebsiteLayout({ portfolio, setPortfolio, sections, showPage, children }: {
  portfolio: Portfolio
  setPortfolio: Dispatch<SetStateAction<Portfolio>>
  sections: string[]
  showPage: (id: string) => void
  children?: ReactNode
}) {
  const pages = portfolio.pdfWebsitePages ?? []
  const pdf = portfolio.importSource === 'pdf' || portfolio.work.some(isPdfArtwork)
  const recommended = pages.length || sections.length >= 4 || (pdf && portfolio.work.filter(isPdfArtwork).length >= 4) ? 'multi' : 'one'
  const layout = portfolio.websiteLayout ?? (pages.length ? 'multi' : 'one')
  function choose(next: 'one' | 'multi') {
    setPortfolio((current) => {
      const existing = current.pdfWebsitePages ?? []
      if (next === 'one' || existing.some((page) => page.sectionIds)) return { ...current, websiteLayout: next }
      const groups: WebsitePage[] = [
        { id: 'pdf-work', title: pdf ? 'Collections' : 'Work', sectionIds: populatedPdfPages(current).length ? ['projects'] : ['work', 'projects', 'focus'] },
        { id: 'pdf-videos', title: 'Videos', sectionIds: ['reels'] },
        { id: 'pdf-about', title: 'About', sectionIds: ['about', 'skills', 'experience', 'education'] },
        { id: 'pdf-products', title: 'Products', sectionIds: ['products'] },
        { id: 'pdf-services', title: 'Services', sectionIds: ['services'] },
        { id: 'pdf-contact', title: 'Contact', sectionIds: ['contact'] },
      ]
      return { ...current, websiteLayout: next, pdfWebsitePages: [...existing, ...groups.filter((page) =>
        !existing.some(({ id }) => id === page.id) && page.sectionIds?.some((id) => sections.includes(id)))] }
    })
    showPage('site-home')
  }

  return <div className="website-layout">
    <h3>Website layout</h3>
    <p className="message">{recommended === 'multi'
      ? 'Suggested: Separate pages so visitors can jump to each part.'
      : 'Suggested: One page so visitors can browse in one scroll.'}</p>
    <div className="section-picker" role="group" aria-label="Website layout">
      <button type="button" className="edit-button" aria-pressed={layout === 'one'} onClick={() => choose('one')}>One page</button>
      <button type="button" className="edit-button" aria-pressed={layout === 'multi'} onClick={() => choose('multi')}>Separate pages</button>
    </div>
    {children && <div className="website-layout-actions">{children}</div>}
  </div>
}
