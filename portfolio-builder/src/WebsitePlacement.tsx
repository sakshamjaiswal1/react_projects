import { useState } from 'react'
import { defaultSectionOrder, sectionLabels } from './portfolio'
import type { Media, Portfolio, SectionImageLayout } from './portfolio'

export default function WebsitePlacement({ portfolio, src, designId, onPlace, onCancel }: {
  portfolio: Portfolio
  src: string
  designId: string
  onPlace: (place: (current: Portfolio) => Portfolio) => void
  onCancel: () => void
}) {
  const [destination, setDestination] = useState('gallery')
  const [galleryBefore, setGalleryBefore] = useState('')
  const [after, setAfter] = useState('')
  const [title, setTitle] = useState('')
  const [layout, setLayout] = useState<SectionImageLayout>({ position: 'below', width: 'full', align: 'center' })
  const sections = portfolio.customSections ?? []
  const order = [...new Set([...(portfolio.sectionOrder ?? []), ...defaultSectionOrder(portfolio), ...sections.map((section) => section.id)])]
  const images = portfolio.work.filter((item) => item.kind === 'image' && !item.isReel && !item.pdfPage &&
    !/^PDF image \d+$/.test(item.title) && !portfolio.hiddenIds?.includes(item.id))

  function submit() {
    const image: Media = { id: crypto.randomUUID(), title: title.trim() || 'Studio design', kind: 'image', src, studioDesignId: designId }
    const newSectionId = 'section-' + crypto.randomUUID()
    onPlace((current) => {
      if (destination === 'hero') return { ...current, heroImage: image, heroId: undefined }
      if (destination === 'gallery') {
        const work = [...current.work]
        const index = work.findIndex((item) => item.id === galleryBefore)
        work.splice(index < 0 ? work.length : index, 0, { ...image, galleryOnly: true })
        return { ...current, work }
      }
      if (destination !== 'new') return { ...current, customSections: current.customSections?.map((section) =>
        section.id === destination ? { ...section, image, imageLayout: layout } : section) }
      const sectionOrder = [...order]
      sectionOrder.splice(after ? Math.max(0, sectionOrder.indexOf(after) + 1) : 0, 0, newSectionId)
      return { ...current, sectionOrder, customSections: [...(current.customSections ?? []),
        { id: newSectionId, title: title.trim(), text: '', image, imageLayout: layout }] }
    })
  }

  return <section className="website-placement" aria-labelledby="placement-heading">
    <img src={src} alt="Design to add" />
    <form onSubmit={(event) => { event.preventDefault(); submit() }}>
      <h2 id="placement-heading">Place your design</h2>
      <label>Where should it go?<select value={destination} onChange={(event) => setDestination(event.target.value)}>
        <option value="gallery">Work gallery</option><option value="hero">Opening banner</option>
        <option value="new">New website section</option>
        {sections.map((section) => <option key={section.id} value={section.id}>
          {section.image ? 'Replace image in ' : 'Add image to '}{section.title || 'Untitled section'}
        </option>)}
      </select></label>
      {destination === 'gallery' && <label>Gallery position<select value={galleryBefore} onChange={(event) => setGalleryBefore(event.target.value)}>
        <option value="">End of gallery</option>
        {images.map((item) => <option key={item.id} value={item.id}>Before {item.title || 'untitled photo'}</option>)}
      </select></label>}
      {destination === 'hero' && portfolio.heroImage && <p>This replaces the current opening banner image.</p>}
      {destination === 'new' && <label>Section position<select value={after} onChange={(event) => setAfter(event.target.value)}>
        <option value="">Immediately after the opening banner</option>
        {order.map((id) => <option key={id} value={id}>After {sections.find((section) => section.id === id)?.title || sectionLabels[id as keyof typeof sectionLabels] || 'untitled section'}</option>)}
      </select></label>}
      <label>{destination === 'new' ? 'Section heading' : 'Image title'}<input value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} /></label>
      {destination !== 'hero' && destination !== 'gallery' && <>
        {destination !== 'new' && <label>Position relative to text<select value={layout.position} onChange={(event) => setLayout({ ...layout, position: event.target.value as SectionImageLayout['position'] })}>
          <option value="above">Above text</option><option value="below">Below text</option><option value="beside">Beside text</option>
        </select></label>}
        <label>Image width<select value={layout.width} onChange={(event) => setLayout({ ...layout, width: event.target.value as SectionImageLayout['width'] })}>
          <option value="small">Small</option><option value="medium">Medium</option><option value="full">Full width</option>
        </select></label>
        <label>Image alignment<select value={layout.align} onChange={(event) => setLayout({ ...layout, align: event.target.value as SectionImageLayout['align'] })}>
          <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
        </select></label>
      </>}
      <div className="canvas-actions"><button type="submit" className="primary">Place design</button><button type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  </section>
}
