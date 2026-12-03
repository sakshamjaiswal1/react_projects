import { useEffect, useRef, useState } from 'react'
import type { Dispatch, PointerEvent, SetStateAction } from 'react'
import { Blend, Image as ImageIcon, LayoutTemplate, Layers, Shapes, Trash2, Type } from 'lucide-react'
import type { Media } from './portfolio'
import { compressUpload } from './export'

const sizes = {
  Landscape: [1200, 800], Square: [1000, 1000], Portrait: [800, 1200],
  'Instagram post': [1080, 1350], 'Story / Reel cover': [1080, 1920],
  'Pinterest pin': [1000, 1500], 'YouTube thumbnail': [1280, 720],
  'LinkedIn banner': [1584, 396], 'Website banner': [1600, 600],
  'Presentation slide': [1600, 900], 'A4 portrait': [1240, 1754],
  'A4 landscape': [1754, 1240], 'US Letter': [1275, 1650],
  'Postcard': [1200, 840], 'Business card': [1050, 600],
} as const
const blendModes = {
  'source-over': 'Normal', multiply: 'Multiply', screen: 'Screen', overlay: 'Overlay',
  'soft-light': 'Soft light', 'hard-light': 'Hard light', darken: 'Darken', lighten: 'Lighten',
  'color-burn': 'Color burn', 'color-dodge': 'Color dodge', luminosity: 'Luminosity',
} as const
const fadeEdges = { all: 'All edges', left: 'Left edge', right: 'Right edge', top: 'Top edge', bottom: 'Bottom edge' } as const
const typefaces = { Editorial: 'Georgia', Modern: 'Arial', Mono: 'monospace' } as const
type Layer = { id: string; text: string; src?: string; originalSrc?: string; shape?: boolean | 'circle' | 'triangle'; contrast?: number; saturation?: number; frame?: [number, number]; font?: keyof typeof typefaces; bold?: boolean; italic?: boolean; underline?: boolean; blend?: keyof typeof blendModes; feather?: number; fadeEdge?: keyof typeof fadeEdges; color: string; x: number; y: number; scale: number; stretchX?: number; stretchY?: number; rotation: number; opacity: number; brightness: number }
const resizeHandles = [
  ['Top left', -1, -1], ['Top', 0, -1], ['Top right', 1, -1], ['Right', 1, 0],
  ['Bottom right', 1, 1], ['Bottom', 0, 1], ['Bottom left', -1, 1], ['Left', -1, 0],
] as const
type ResizeDrag = { layer: Layer; width: number; height: number; startX: number; startY: number; directionX: number; directionY: number }
type CanvasDesign = { format: keyof typeof sizes; background: string; layers: Layer[] }
export type CanvasDraft = CanvasDesign & { activeTemplate?: string; savedDesigns?: Record<string, CanvasDesign> }
export const emptyCanvas: CanvasDraft = { format: 'Landscape', background: '#fff6ed', layers: [] }
export const blankTemplate = 'Blank design'
type Preset = { name: string; format: CanvasDraft['format']; background: string; layers: Pick<Layer, 'text' | 'x' | 'y' | 'scale' | 'frame' | 'color' | 'font'>[] }
const customMoodboard: Preset = { name: 'Custom moodboard', format: 'Landscape', background: '#fff6ed', layers: [] }
const title = (text: string, x: number, y: number, scale = .6): Preset['layers'][number] => ({ text, x, y, scale, color: '#782141' })
const frame = (number: number, x: number, y: number, width: number, height: number): Preset['layers'][number] =>
  ({ text: 'Photo ' + number, x, y, scale: 1, color: '#dfb8bc', frame: [width, height] })
const presets: Preset[] = [
  { name: 'Editorial moodboard', format: 'Landscape', background: '#fff2e5', layers: [
    title('Moodboard', 50, 12), frame(1, 26, 55, .38, .66), frame(2, 72, 40, .44, .36), frame(3, 72, 74, .44, .25),
  ] },
  { name: 'Photo collage', format: 'Square', background: '#f6ecdf', layers: [
    frame(1, 26, 26, .43, .43), frame(2, 74, 26, .43, .43), frame(3, 26, 74, .43, .43), frame(4, 74, 74, .43, .43),
  ] },
  { name: 'Portfolio cover', format: 'Landscape', background: '#f7e4e8', layers: [
    title('Selected work', 26, 49, .54), { ...title('PORTFOLIO', 26, 61, .19), font: 'Modern' }, frame(1, 72, 50, .44, .83),
  ] },
  { name: 'Social announcement', format: 'Square', background: '#fff5ed', layers: [
    frame(1, 50, 37, .78, .57), title('Something new', 50, 78, .65), { ...title('A NEW PROJECT BY YOUR STUDIO', 50, 88, .2), font: 'Modern' },
  ] },
  { name: 'Color study moodboard', format: 'Landscape', background: '#eef1e7', layers: [
    title('Color study', 50, 13), frame(1, 20, 56, .26, .64), frame(2, 50, 56, .26, .64), frame(3, 80, 56, .26, .64),
  ] },
  { name: 'Textile swatch board', format: 'A4 landscape', background: '#ede5d7', layers: [
    title('Material archive', 50, 11), frame(1, 20, 40, .26, .32), frame(2, 50, 40, .26, .32), frame(3, 80, 40, .26, .32),
    frame(4, 20, 76, .26, .32), frame(5, 50, 76, .26, .32), frame(6, 80, 76, .26, .32),
  ] },
  { name: 'Film strip collage', format: 'Landscape', background: '#f3e1d6', layers: [
    title('In frames', 50, 16), frame(1, 18, 56, .28, .52), frame(2, 50, 56, .28, .52), frame(3, 82, 56, .28, .52),
  ] },
  { name: 'Photo story collage', format: 'Instagram post', background: '#f6e9ed', layers: [
    frame(1, 50, 30, .88, .49), frame(2, 27, 68, .42, .22), frame(3, 73, 68, .42, .22), title('A day in photographs', 50, 89, .51),
  ] },
  { name: 'Minimal portfolio title page', format: 'A4 portrait', background: '#fcf7ee', layers: [
    title('Portfolio', 50, 15, .95), frame(1, 50, 50, .8, .53), title('Design and visual work', 50, 84, .46),
  ] },
  { name: 'Project case study', format: 'Presentation slide', background: '#f0e9e2', layers: [
    title('Case study', 26, 36, .65), title('Project overview', 26, 53, .34), frame(1, 71, 50, .48, .76),
  ] },
  { name: 'Studio website banner', format: 'Website banner', background: '#f6e0e4', layers: [
    title('The studio', 27, 43, .6), title('Selected projects', 27, 66, .3), frame(1, 73, 50, .43, .8),
  ] },
  { name: 'Creative profile banner', format: 'LinkedIn banner', background: '#ece1e7', layers: [
    frame(1, 25, 50, .29, .74), title('Your name', 65, 41, .57), title('Independent creative', 65, 71, .28),
  ] },
  { name: 'Product launch story', format: 'Story / Reel cover', background: '#fae9dc', layers: [
    title('Just launched', 50, 15, .73), frame(1, 50, 49, .84, .53), title('Discover the collection', 50, 84, .42),
  ] },
  { name: 'Video thumbnail', format: 'YouTube thumbnail', background: '#efddd8', layers: [
    frame(1, 73, 50, .44, .91), title('Behind the work', 26, 43, .55), title('Studio diary', 26, 61, .3),
  ] },
  { name: 'Event postcard', format: 'Postcard', background: '#eaece2', layers: [
    frame(1, 25, 50, .4, .82), title('Save the date', 73, 42, .55), title('Add the details', 73, 62, .3),
  ] },
  { name: 'Personal brand card', format: 'Business card', background: '#fff2e7', layers: [
    title('Your name', 50, 41, 1), title('Creative professional', 50, 66, .37),
  ] },
]

async function loadImage(src: string) {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.src = src
  await image.decode()
  return image
}

function drawPhoto(context: CanvasRenderingContext2D, image: HTMLImageElement, item: Layer, w: number, h: number, scratch: HTMLCanvasElement) {
  const cover = Math.max(w / image.width, h / image.height)
  const sourceW = item.frame ? w / cover : image.width
  const sourceH = item.frame ? h / cover : image.height
  const sx = (image.width - sourceW) / 2
  const sy = (image.height - sourceH) / 2
  const filter = 'brightness(' + item.brightness + ') contrast(' + (item.contrast ?? 1) + ') saturate(' + (item.saturation ?? 1) + ')'
  context.globalCompositeOperation = item.blend ?? 'source-over'
  const feather = item.feather ?? 0
  if (!feather) {
    context.filter = filter
    context.drawImage(image, sx, sy, sourceW, sourceH, -w / 2, -h / 2, w, h)
    return
  }
  const scale = Math.min(1, 1920 / Math.max(w, h))
  scratch.width = Math.max(1, Math.round(w * scale))
  scratch.height = Math.max(1, Math.round(h * scale))
  const mask = scratch.getContext('2d')
  if (!mask) return
  mask.filter = filter
  mask.drawImage(image, sx, sy, sourceW, sourceH, 0, 0, scratch.width, scratch.height)
  mask.filter = 'none'
  mask.globalCompositeOperation = 'destination-in'
  const edge = item.fadeEdge ?? 'all'
  for (const vertical of [false, true]) {
    const start = edge === 'all' || edge === (vertical ? 'top' : 'left')
    const end = edge === 'all' || edge === (vertical ? 'bottom' : 'right')
    if (!start && !end) continue
    const ramp = mask.createLinearGradient(0, 0, vertical ? 0 : scratch.width, vertical ? scratch.height : 0)
    ramp.addColorStop(0, start ? 'transparent' : '#fff')
    ramp.addColorStop(feather, '#fff')
    ramp.addColorStop(1 - feather, '#fff')
    ramp.addColorStop(1, end ? 'transparent' : '#fff')
    mask.fillStyle = ramp
    mask.fillRect(0, 0, scratch.width, scratch.height)
  }
  context.drawImage(scratch, -w / 2, -h / 2, w, h)
}

function dataUrl(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

type Props = { draft: CanvasDraft; onChange: Dispatch<SetStateAction<CanvasDraft>>; media: Media[]; onUse: (src: string) => void; syncWebsite?: (designId: string, src: string) => void }

export default function CanvasEditor({ draft, onChange, media, onUse, syncWebsite }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const photoScratch = useRef<HTMLCanvasElement | null>(null)
  const [selected, setSelected] = useState('')
  const [showGuides, setShowGuides] = useState(true)
  const [tool, setTool] = useState('Templates')
  const [templateQuery, setTemplateQuery] = useState('')
  const [blendSelection, setBlendSelection] = useState<string[]>([])
  const [groupBlend, setGroupBlend] = useState<NonNullable<Layer['blend']>>('source-over')
  const [groupFeather, setGroupFeather] = useState(.23)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [drawnDraft, setDrawnDraft] = useState<CanvasDraft | null>(null)
  const layer = draft.layers.find((item) => item.id === selected)
  const photos = draft.layers.filter((item) => item.src)
  const selectedPhotos = photos.filter((item) => blendSelection.includes(item.id))
  const missingFrames = draft.layers.some((item) => item.frame && !item.src)
  const [width, height] = sizes[draft.format]
  const drag = useRef<{ id: string; x: number; y: number } | null>(null)
  const resize = useRef<ResizeDrag | null>(null)
  const bounds = useRef<{ layer: Layer; width: number; height: number }[]>([])
  const images = useRef(new Map<string, Promise<HTMLImageElement | null>>())
  useEffect(() => {
    if (!syncWebsite || !canvas.current || drawnDraft !== draft) return
    syncWebsite(draft.activeTemplate ?? blankTemplate, draft.layers.length ? canvas.current.toDataURL('image/webp', .88) : '')
  }, [draft, drawnDraft, syncWebsite])

  useEffect(() => {
    let active = true
    const surface = canvas.current
    const context = surface?.getContext('2d')
    if (!context) return
    const scratch = photoScratch.current ??= document.createElement('canvas')
    const sources = new Set(draft.layers.flatMap((item) => item.src ? [item.src] : []))
    for (const src of images.current.keys()) if (!sources.has(src)) images.current.delete(src)
    for (const src of sources) if (!images.current.has(src)) images.current.set(src, loadImage(src).catch(() => null))
    void Promise.all(draft.layers.map(async (item) => ({
      item, image: item.src ? await images.current.get(item.src) : null,
    }))).then((layers) => {
      if (!active) return
      context.fillStyle = draft.background
      context.fillRect(0, 0, width, height)
      let missing = false
      bounds.current = []
      for (const { item, image } of layers) {
        if (item.src && !image) { missing = true; continue }
        context.save()
        context.translate(item.x * width / 100, item.y * height / 100)
        context.rotate(item.rotation * Math.PI / 180)
        context.globalAlpha = item.opacity
        if (item.frame) {
          const w = width * item.frame[0] * item.scale * (item.stretchX ?? 1)
          const h = height * item.frame[1] * item.scale * (item.stretchY ?? 1)
          if (image) {
            drawPhoto(context, image, item, w, h, scratch)
          } else {
            context.fillStyle = item.color
            context.fillRect(-w / 2, -h / 2, w, h)
            context.fillStyle = '#63243a'
            context.font = 'bold ' + Math.round(width * .022) + 'px Arial'
            context.textAlign = 'center'
            context.textBaseline = 'middle'
            context.fillText(item.text, 0, 0, w * .85)
          }
          bounds.current.push({ layer: item, width: w, height: h })
        } else if (image) {
          const scale = Math.min(width / image.width, height / image.height) * item.scale
          const w = image.width * scale * (item.stretchX ?? 1)
          const h = image.height * scale * (item.stretchY ?? 1)
          drawPhoto(context, image, item, w, h, scratch)
          bounds.current.push({ layer: item, width: w, height: h })
        } else if (item.shape) {
          const side = Math.min(width, height) * .4 * item.scale
          context.fillStyle = item.color
          if (item.shape === 'circle') {
            context.beginPath()
            context.arc(0, 0, side / 2, 0, 2 * Math.PI)
            context.fill()
          } else if (item.shape === 'triangle') {
            context.beginPath()
            context.moveTo(0, -side / 2)
            context.lineTo(side / 2, side / 2)
            context.lineTo(-side / 2, side / 2)
            context.closePath()
            context.fill()
          } else context.fillRect(-side / 2, -side / 2, side, side)
          bounds.current.push({ layer: item, width: side, height: side })
        } else {
          const size = Math.max(1, Math.round(width * .085 * item.scale))
          context.font = `${item.italic ? 'italic ' : ''}${item.bold === false ? '400' : '700'} ${size}px ${typefaces[item.font ?? 'Editorial']}`
          context.fillStyle = item.color
          context.textAlign = 'center'
          context.textBaseline = 'middle'
          context.fillText(item.text, 0, 0, width * .95)
          const textWidth = Math.min(width * .95, context.measureText(item.text).width)
          if (item.underline) context.fillRect(-textWidth / 2, size * .43, textWidth, Math.max(1, size * .055))
          bounds.current.push({ layer: item, width: textWidth, height: size })
        }
        context.restore()
      }
      setDrawnDraft(missing ? null : draft)
      if (missing) setMessage('An image could not load. Replace or remove that layer before exporting.')
    })
    return () => { active = false }
  }, [draft, height, width])

  function updateLayers(edit: (layers: Layer[]) => Layer[]) {
    const key = draft.activeTemplate ?? blankTemplate
    onChange((current) => {
      if ((current.activeTemplate ?? blankTemplate) === key) return { ...current, layers: edit(current.layers) }
      const previous = current.savedDesigns?.[key]
      if (!previous) return current
      return { ...current, savedDesigns: { ...current.savedDesigns, [key]: { ...previous, layers: edit(previous.layers) } } }
    })
  }

  function updateLayer(id: string, update: Partial<Layer>) {
    updateLayers((layers) => layers.map((item) => item.id === id ? { ...item, ...update } : item))
  }

  function resizeImage(event: PointerEvent<HTMLButtonElement>) {
    const start = resize.current
    const rect = canvas.current?.getBoundingClientRect()
    if (!start || !rect?.width || !rect.height) return
    const dx = (event.clientX - start.startX) * width / rect.width
    const dy = (event.clientY - start.startY) * height / rect.height
    const angle = start.layer.rotation * Math.PI / 180
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const localX = dx * cos + dy * sin
    const localY = -dx * sin + dy * cos
    const { directionX, directionY } = start
    let nextWidth = start.width + localX * directionX
    let nextHeight = start.height + localY * directionY
    if (directionX && directionY) {
      const projection = (localX * directionX * start.width + localY * directionY * start.height) /
        (start.width ** 2 + start.height ** 2)
      const factor = Math.max(Math.min(1, Math.max(8 / start.width, 8 / start.height)),
        Math.min(3 * Math.max(width / start.width, height / start.height), 1 + projection))
      nextWidth = start.width * factor
      nextHeight = start.height * factor
    } else {
      nextWidth = Math.max(Math.min(8, start.width), Math.min(Math.max(start.width, width * 3), nextWidth))
      nextHeight = Math.max(Math.min(8, start.height), Math.min(Math.max(start.height, height * 3), nextHeight))
    }
    const moveX = (nextWidth - start.width) * directionX / 2
    const moveY = (nextHeight - start.height) * directionY / 2
    updateLayer(start.layer.id, {
      stretchX: (start.layer.stretchX ?? 1) * nextWidth / start.width,
      stretchY: (start.layer.stretchY ?? 1) * nextHeight / start.height,
      x: start.layer.x + (moveX * cos - moveY * sin) * 100 / width,
      y: start.layer.y + (moveX * sin + moveY * cos) * 100 / height,
    })
  }

  function deleteLayer(id: string) {
    updateLayers((layers) => layers.filter((item) => item.id !== id))
    if (draft.layers.length === 1) syncWebsite?.(draft.activeTemplate ?? blankTemplate, '')
    setSelected('')
    setBlendSelection((current) => current.filter((item) => item !== id))
  }

  function addLayer(src?: string, text = 'Your text', shape: Layer['shape'] = false) {
    const id = crypto.randomUUID()
    updateLayers((layers) => [...layers, { id, src, text, shape, x: 50, y: 50, scale: src ? .6 : 1, rotation: 0, opacity: 1, brightness: 1, color: '#782141' }])
    setSelected(id)
    setShowGuides(true)
  }

  function openDesign(preset?: Preset) {
    const name = preset?.name ?? blankTemplate
    if (name === (draft.activeTemplate ?? blankTemplate)) return
    const design = draft.savedDesigns?.[name] ?? (preset ? {
      format: preset.format, background: preset.background,
      layers: preset.layers.map((item) => ({ ...item, id: crypto.randomUUID(), rotation: 0, opacity: 1, brightness: 1 })),
    } : emptyCanvas)
    onChange((current) => {
      const { format, background, layers, activeTemplate, savedDesigns } = current
      const designs = { ...savedDesigns, [activeTemplate ?? blankTemplate]: { format, background, layers } }
      delete designs[name]
      return { ...design, activeTemplate: name, savedDesigns: designs }
    })
    setSelected(design.layers.find((item) => item.frame)?.id ?? design.layers[0]?.id ?? '')
    setShowGuides(true)
    resize.current = null
    setBlendSelection([])
    setMessage('')
  }

  function useImage(src: string, text: string, replace = layer?.frame ? layer.id : undefined) {
    if (replace) updateLayer(replace, { src, originalSrc: undefined })
    else addLayer(src, text)
  }

  async function upload(files: File[], replace?: string) {
    if (!files.length) return
    setUploading(true)
    setMessage('')
    const additions: Layer[] = []
    let skipped = 0
    try {
      for (const file of files) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5_000_000) { skipped++; continue }
        try {
          const src = await dataUrl(await compressUpload(file))
          additions.push({ id: crypto.randomUUID(), src, text: file.name, x: 50, y: 50, scale: .6, rotation: 0, opacity: 1, brightness: 1, color: '#782141' })
        } catch { skipped++ }
      }
      if (replace && additions[0]) updateLayer(replace, { src: additions[0].src, originalSrc: undefined })
      else if (additions.length) {
        updateLayers((layers) => {
          if (additions.length === 1) return [...layers, additions[0]]
          const columns = Math.ceil(Math.sqrt(additions.length))
          const rows = Math.ceil(additions.length / columns)
          return [...layers, ...additions.map((item, index) => ({ ...item, x: (index % columns + .5) * 100 / columns,
            y: (Math.floor(index / columns) + .5) * 100 / rows, scale: .85 / Math.max(columns, rows) }))]
        })
        setSelected(additions[0].id)
      }
      if (skipped) setMessage(`${skipped} image(s) could not be opened. Use JPG, PNG, or WebP files up to 5 MB each.`)
    } finally { setUploading(false) }
  }

  function blendPhotos() {
    if (selectedPhotos.length < 2) return
    const positions = new Map(selectedPhotos.map((photo, index) => [photo.id, index]))
    const count = selectedPhotos.length
    updateLayers((layers) => layers.map((item) => {
      const index = positions.get(item.id)
      if (index === undefined) return item
      return {
        ...item, x: (index + .5) * 100 / count, y: 50, scale: 1, stretchX: undefined, stretchY: undefined, rotation: 0, opacity: 1,
        frame: [Math.min(.82, 1.55 / count + .12), .82],
        blend: index === 0 ? 'source-over' : groupBlend,
        feather: groupFeather, fadeEdge: index === 0 ? 'right' : index === count - 1 ? 'left' : 'all',
      }
    }))
    setSelected('')
    setMessage(`Blended ${count} photos. Drag them or adjust individual layers to refine the overlap.`)
  }

  async function removeWhite() {
    if (!layer?.src) return
    const id = layer.id
    try {
      const image = await loadImage(layer.src)
      const surface = document.createElement('canvas')
      surface.width = image.width
      surface.height = image.height
      const context = surface.getContext('2d', { willReadFrequently: true })
      if (!context) throw new Error()
      context.drawImage(image, 0, 0)
      const pixels = context.getImageData(0, 0, surface.width, surface.height)
      for (let index = 0; index < pixels.data.length; index += 4) {
        const white = Math.min(pixels.data[index], pixels.data[index + 1], pixels.data[index + 2])
        if (white >= 235) pixels.data[index + 3] *= (255 - white) / 20
      }
      context.putImageData(pixels, 0, 0)
      const src = surface.toDataURL('image/webp', .92)
      updateLayers((layers) => layers.map((item) => item.id === id && item.src === layer.src
        ? { ...item, originalSrc: item.originalSrc ?? item.src, src } : item))
      setMessage('Near-white pixels removed from this layer.')
    } catch { setMessage('This image could not be edited.') }
  }

  function exportCanvas(addToWebsite: boolean) {
    if (!canvas.current || drawnDraft !== draft) return
    try {
      const src = canvas.current.toDataURL('image/webp', .88)
      if (addToWebsite) onUse(src)
      else {
        const link = document.createElement('a')
        link.href = src
        link.download = 'sifoliaa-canvas.webp'
        link.click()
      }
    } catch { setMessage('Could not export this design. Try using uploaded copies of the images.') }
  }

  const activeBounds = bounds.current.find((item) => item.layer.id === selected)
  const tools = [['Templates', LayoutTemplate], ['Uploads', ImageIcon], ['Blend photos', Blend], ['Text', Type], ['Elements', Shapes], ['Layers', Layers]] as const
  return <section className="canvas-workspace studio-shell" aria-label="Design Studio">
    <header className="studio-toolbar">
      <strong>{draft.activeTemplate ?? blankTemplate}</strong>
      <label>Format<select value={draft.format} onChange={(event) => onChange({ ...draft, format: event.target.value as CanvasDraft['format'] })}>
        {Object.entries(sizes).map(([format, [w, h]]) => <option key={format} value={format}>{format} · {w} × {h}</option>)}
      </select></label>
      <label>Background<input type="color" value={draft.background} onChange={(event) => onChange({ ...draft, background: event.target.value })} /></label>
      <div className="canvas-actions">
        {layer && <button type="button" aria-pressed={!showGuides} onClick={() => setShowGuides((current) => !current)}>{showGuides ? 'Hide guides' : 'Show guides'}</button>}
        <button type="button" disabled={drawnDraft !== draft || !draft.layers.length} onClick={() => exportCanvas(false)}>Download image</button>
        <button type="button" className="primary" disabled={drawnDraft !== draft || !draft.layers.length} onClick={() => exportCanvas(true)}>Add to website</button>
      </div>
    </header>
    <nav className="studio-rail" aria-label="Design tools">
      {tools.map(([name, Icon]) => <button type="button" key={name} aria-pressed={tool === name} onClick={() => setTool(name)}>
        <Icon size={19} aria-hidden="true" /><span>{name}</span>
      </button>)}
    </nav>
    <aside className="canvas-controls studio-library" aria-label={tool}>
      <h2>{tool}</h2>
      {tool === 'Templates' && <>
        <label>Search designs<input type="search" value={templateQuery} onChange={(event) => setTemplateQuery(event.target.value)} /></label>
        <button type="button" aria-pressed={(draft.activeTemplate ?? blankTemplate) === blankTemplate} onClick={() => openDesign()}>{blankTemplate}</button>
        <button type="button" aria-pressed={draft.activeTemplate === customMoodboard.name} onClick={() => {
          openDesign(customMoodboard)
          setTool('Uploads')
        }}>Custom moodboard</button>
      <div className="canvas-preset-list">
        {presets.filter((preset) => preset.name.toLowerCase().includes(templateQuery.trim().toLowerCase())).map((preset) => <button type="button" key={preset.name}
          aria-pressed={draft.activeTemplate === preset.name} onClick={() => openDesign(preset)}>
          <span className="canvas-preset-art" aria-hidden="true" style={{ backgroundColor: preset.background }}>
            {preset.layers.map((item) => <span key={item.text} className={item.frame ? undefined : 'template-type-mark'}
              style={{ left: item.x + '%', top: item.y + '%',
                width: (item.frame ? item.frame[0] * 100 : Math.min(item.scale * 43, 2 * Math.min(item.x, 100 - item.x) - 4)) + '%',
                height: item.frame ? item.frame[1] * 100 + '%' : undefined,
                backgroundColor: item.color }} />)}
          </span>
          <strong>{preset.name}</strong>
          {draft.savedDesigns?.[preset.name] && <small>Saved design</small>}
        </button>)}
      </div>
        {!presets.some((preset) => preset.name.toLowerCase().includes(templateQuery.trim().toLowerCase())) && <p>No designs match your search.</p>}
      </>}
      {tool === 'Uploads' && <>
      <label>Upload photos<input type="file" multiple disabled={uploading} accept="image/jpeg,image/png,image/webp" onChange={(event) => {
        const files = Array.from(event.target.files ?? [])
        event.target.value = ''
        void upload(files)
      }} /></label>
      {layer?.frame && <label>{'Upload photo for ' + layer.text}<input type="file" disabled={uploading} accept="image/jpeg,image/png,image/webp" onChange={(event) => {
        const files = Array.from(event.target.files ?? [])
        event.target.value = ''
        void upload(files, layer.id)
      }} /></label>}
      {uploading && <p role="status">Adding photos…</p>}
      {media.length > 0 && <label>Add from website media<select value="" onChange={(event) => {
        const item = media.find((entry) => entry.id === event.target.value)
        if (item) useImage(item.src, item.title)
      }}><option value="">Choose an image</option>{media.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>}
      </>}
      {tool === 'Blend photos' && <>
        <p>Select two or more photos. Their layer order sets the left-to-right blend.</p>
        {!photos.length && <button type="button" onClick={() => setTool('Uploads')}>Upload photos first</button>}
        {photos.length > 0 && <div className="blend-photo-list">
          {photos.map((item) => <label key={item.id}>
            <input type="checkbox" checked={blendSelection.includes(item.id)} onChange={(event) => {
              const checked = event.target.checked
              setBlendSelection((current) => checked ? [...current, item.id] : current.filter((id) => id !== item.id))
            }} />
            <img src={item.src} alt="" />
            <span>{item.text}</span>
          </label>)}
        </div>}
        <label>Blend style<select value={groupBlend} onChange={(event) => setGroupBlend(event.target.value as typeof groupBlend)}>
          {Object.entries(blendModes).map(([key, label]) => <option key={key} value={key}>{key === 'source-over' ? 'Crossfade' : label}</option>)}
        </select></label>
        <label>Transition softness<input type="range" min=".05" max=".45" step=".01" value={groupFeather} onChange={(event) => setGroupFeather(Number(event.target.value))} /></label>
        <button className="primary" type="button" disabled={selectedPhotos.length < 2} onClick={blendPhotos}>Blend selected photos</button>
      </>}
      {tool === 'Text' && <>
        <button type="button" onClick={() => addLayer(undefined, 'Your heading')}>Add a heading</button>
        <button type="button" onClick={() => addLayer(undefined, 'Your text')}>Add text</button>
      </>}
      {tool === 'Elements' && <>
        <button type="button" onClick={() => addLayer(undefined, 'Square', true)}>Square</button>
        <button type="button" onClick={() => addLayer(undefined, 'Circle', 'circle')}>Circle</button>
        <button type="button" onClick={() => addLayer(undefined, 'Triangle', 'triangle')}>Triangle</button>
      <button type="button" disabled={draft.layers.length < 2} onClick={() => {
        const columns = Math.ceil(Math.sqrt(draft.layers.length))
        const rows = Math.ceil(draft.layers.length / columns)
        onChange({ ...draft, layers: draft.layers.map((item, i) => ({ ...item, x: (i % columns + .5) * 100 / columns,
          y: (Math.floor(i / columns) + .5) * 100 / rows, scale: .9 / Math.max(columns, rows), rotation: 0 })) })
      }}>Arrange as collage</button>
      </>}
      {tool === 'Layers' && <>
        {!draft.layers.length && <p>Add something to see its layer here.</p>}
        {[...draft.layers].reverse().map((item) => <button key={item.id} type="button" aria-pressed={item.id === selected}
          onClick={() => { setSelected(item.id); setShowGuides(true) }}>{item.text || 'Text layer'}</button>)}
      </>}
    </aside>
    <div className="canvas-stage" onPointerDown={(event) => {
      if (!(event.target instanceof Element) || event.target.closest('canvas, button')) return
      setSelected('')
    }}>
      <div className="studio-artboard">
      <canvas ref={canvas} width={width} height={height} aria-label="Design preview" tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'Delete' && layer?.src) { event.preventDefault(); deleteLayer(layer.id) }
        }}
        onPointerDown={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          const x = (event.clientX - rect.left) / rect.width * width
          const y = (event.clientY - rect.top) / rect.height * height
          const containsPoint = ({ layer: item, width: w, height: h }: NonNullable<typeof activeBounds>) => {
            const dx = x - item.x * width / 100
            const dy = y - item.y * height / 100
            const angle = item.rotation * Math.PI / 180
            return Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle)) <= w / 2 &&
              Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle)) <= h / 2
          }
          const hit = bounds.current.findLast(containsPoint)
          if (!hit) { setSelected(''); return }
          setSelected(hit.layer.id)
          setShowGuides(true)
          drag.current = { id: hit.layer.id, x: x / width * 100 - hit.layer.x, y: y / height * 100 - hit.layer.y }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          if (!drag.current) return
          const rect = event.currentTarget.getBoundingClientRect()
          const clamp = (value: number) => Math.min(100, Math.max(0, value))
          updateLayer(drag.current.id, { x: clamp((event.clientX - rect.left) / rect.width * 100 - drag.current.x),
            y: clamp((event.clientY - rect.top) / rect.height * 100 - drag.current.y) })
        }}
        onLostPointerCapture={() => { drag.current = null }} />
      {showGuides && layer && activeBounds && <div className="studio-selection"
        style={{ left: layer.x + '%', top: layer.y + '%', width: activeBounds.width / width * 100 + '%',
          height: activeBounds.height / height * 100 + '%', transform: 'translate(-50%, -50%) rotate(' + layer.rotation + 'deg)' }}>
        {(layer.src || layer.frame) && resizeHandles.map(([label, directionX, directionY]) => <button type="button" key={label}
          className="studio-resize-handle" aria-label={'Resize from ' + label.toLowerCase()} tabIndex={-1}
          style={{ left: (directionX + 1) * 50 + '%', top: (directionY + 1) * 50 + '%',
            cursor: !directionY ? 'ew-resize' : !directionX ? 'ns-resize' : directionX === directionY ? 'nwse-resize' : 'nesw-resize' }}
          onPointerDown={(event) => {
            event.preventDefault()
            resize.current = { layer, width: activeBounds.width, height: activeBounds.height, startX: event.clientX, startY: event.clientY, directionX, directionY }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={resizeImage}
          onLostPointerCapture={() => { resize.current = null }} />)}
        {layer.src && <button className="studio-frame-delete" type="button" aria-label="Delete image" onClick={() => deleteLayer(layer.id)}>
          <Trash2 size={15} aria-hidden="true" /><span>Delete</span>
        </button>}
      </div>}
      </div>
      {missingFrames && <button type="button" className="edit-button" onClick={() => setTool('Uploads')}>Open Uploads to fill photo frames</button>}
      <p role="status">{message}</p>
    </div>
    <aside className="canvas-controls studio-inspector" aria-labelledby="studio-inspector-heading">
      <h2 id="studio-inspector-heading">{layer?.src ? 'Edit photo' : layer?.frame ? 'Edit frame' : layer ? 'Edit layer' : 'Properties'}</h2>
      {!layer && <p>Select an item on your design to edit it.</p>}
      {layer?.frame && <button type="button" onClick={() => setTool('Uploads')}>Replace photo</button>}
      {layer && <>
        {!layer.src && !layer.shape && !layer.frame && <>
          <label>Text<input value={layer.text} maxLength={100} onChange={(event) => updateLayer(layer.id, { text: event.target.value })} /></label>
          <label>Typeface<select value={layer.font ?? 'Editorial'} onChange={(event) => updateLayer(layer.id, { font: event.target.value as Layer['font'] })}>
            {Object.keys(typefaces).map((font) => <option key={font}>{font}</option>)}
          </select></label>
          <label>Font size (px)<input type="number" min="1" max={width} value={Math.max(1, Math.round(width * .085 * layer.scale))}
            onChange={(event) => {
              const size = event.target.valueAsNumber
              if (Number.isFinite(size)) updateLayer(layer.id, { scale: Math.min(width, Math.max(1, size)) / (width * .085) })
            }} /></label>
          <div className="text-format-toggles" role="group" aria-label="Text emphasis">
            {([['bold', 'Bold'], ['italic', 'Italic'], ['underline', 'Underline']] as const).map(([key, name]) => {
              const active = layer[key] ?? (key === 'bold')
              return <button key={key} type="button" aria-pressed={active} onClick={() => updateLayer(layer.id, { [key]: !active })}>{name}</button>
            })}
          </div>
        </>}
        {!layer.src && <label>Layer color<input type="color" value={layer.color} onChange={(event) => updateLayer(layer.id, { color: event.target.value })} /></label>}
        {(layer.src || layer.frame) && <div className="studio-resize-fields">
          {(['stretchX', 'stretchY'] as const).map((key) => <label key={key}>{key === 'stretchX' ? 'Width %' : 'Height %'}
            <input type="number" min="1" max="10000" step="1" value={Math.max(1, Math.round((layer[key] ?? 1) * 100))}
              onChange={(event) => {
                const size = event.target.valueAsNumber
                if (Number.isFinite(size)) updateLayer(layer.id, { [key]: Math.min(10000, Math.max(1, size)) / 100 })
              }} />
          </label>)}
        </div>}
        {layer.src && <div className="photo-blending">
          <h3>Photo blending</h3>
          <label>Blend mode<select value={layer.blend ?? 'source-over'} onChange={(event) => {
            setShowGuides(false)
            updateLayer(layer.id, { blend: event.target.value as Layer['blend'] })
          }}>
            {Object.entries(blendModes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Soft edges<input type="range" min="0" max=".45" step=".01" value={layer.feather ?? 0}
            onChange={(event) => {
              setShowGuides(false)
              updateLayer(layer.id, { feather: Number(event.target.value) })
            }} /></label>
          <label>Fade direction<select value={layer.fadeEdge ?? 'all'} onChange={(event) => {
            setShowGuides(false)
            updateLayer(layer.id, { fadeEdge: event.target.value as Layer['fadeEdge'] })
          }}>
            {Object.entries(fadeEdges).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </div>}
        {([
          ['x', 'Horizontal position', 0, 100, 1], ['y', 'Vertical position', 0, 100, 1],
          ['scale', 'Size', .1, 2, .01], ['rotation', 'Rotate', -180, 180, 1],
          ['opacity', 'Opacity', .05, 1, .01], ...(layer.src ? [['brightness', 'Brightness', .3, 2, .01] as const, ['contrast', 'Contrast', .3, 2, .01] as const, ['saturation', 'Saturation', 0, 2, .01] as const] : []),
        ] as const).map(([key, label, min, max, step]) => <label key={key}>{label}<input type="range" min={min} max={max} step={step} value={layer[key] ?? 1}
          onChange={(event) => updateLayer(layer.id, { [key]: Number(event.target.value) })} /></label>)}
        {layer.src && <button type="button" onClick={() => void removeWhite()}>Remove near-white pixels</button>}
        {layer.originalSrc && <button type="button" onClick={() => updateLayer(layer.id, { src: layer.originalSrc, originalSrc: undefined })}>Restore original image</button>}
        <button type="button" onClick={() => onChange({ ...draft, layers: [...draft.layers.filter((item) => item.id !== layer.id), layer] })}>Bring to front</button>
        {!layer.src && <button className="studio-delete" type="button" onClick={() => deleteLayer(layer.id)}>{layer.frame ? 'Delete photo frame' : 'Remove layer'}</button>}
      </>}
    </aside>
  </section>
}
