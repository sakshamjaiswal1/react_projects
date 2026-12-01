import { getDocument, GlobalWorkerOptions, OPS } from 'pdfjs-dist'
import type { PDFPageProxy } from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { compressUpload } from './export'
import { extractResume } from './resume'
import type { Media } from './portfolio'

GlobalWorkerOptions.workerSrc = pdfWorker

function canvasFor(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width)
  canvas.height = Math.ceil(height)
  return canvas
}

async function ocrWorker() {
  const [{ createWorker }, { default: workerPath }, { default: corePath }] = await Promise.all([
    import('tesseract.js'),
    import('tesseract.js/dist/worker.min.js?url'),
    import('tesseract.js-core/tesseract-core-lstm.wasm.js?url'),
  ])
  let rejectWorker: (error: unknown) => void = () => {}
  const failed = new Promise<never>((_resolve, reject) => { rejectWorker = reject })
  const timer = window.setTimeout(() => rejectWorker(new Error('OCR initialization timed out')), 25_000)
  try {
    return await Promise.race([createWorker('eng', 1, {
      workerPath, corePath, workerBlobURL: false, langPath: '/ocr', errorHandler: rejectWorker,
    }), failed])
  } finally {
    window.clearTimeout(timer)
  }
}

type PdfImage = { width: number; height: number; bitmap?: ImageBitmap; data?: Uint8Array | Uint8ClampedArray }

async function encodeImage(image: PdfImage) {
  const { width, height, bitmap, data } = image
  if (width < 40 || height < 40 || width * height > 16_000_000) return ''
  const source = canvasFor(width, height)
  const context = source.getContext('2d')
  if (!context) return ''
  if (bitmap) context.drawImage(bitmap, 0, 0)
  else if (data && (data.length === width * height * 3 || data.length === width * height * 4)) {
    const pixels = context.createImageData(width, height)
    if (data.length === pixels.data.length) pixels.data.set(data)
    else for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
      pixels.data[j] = data[i]
      pixels.data[j + 1] = data[i + 1]
      pixels.data[j + 2] = data[i + 2]
      pixels.data[j + 3] = 255
    }
    context.putImageData(pixels, 0, 0)
  } else return ''
  const blob = await new Promise<Blob | null>((resolve) => source.toBlob(resolve, 'image/webp', .78))
  source.width = 0
  if (!blob) return ''
  const compressed = await compressUpload(blob)
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(compressed)
  })
}

function imageObject(page: PDFPageProxy, id: string) {
  return new Promise<PdfImage | undefined>((resolve) => {
    const timer = window.setTimeout(() => resolve(undefined), 2500)
    const objects = id.startsWith('g_') ? page.commonObjs : page.objs
    objects.get(id, (image: PdfImage | undefined) => {
      window.clearTimeout(timer)
      resolve(image)
    })
  })
}

function textLines(content: Awaited<ReturnType<PDFPageProxy['getTextContent']>>) {
  let previousY: number | undefined
  let text = ''
  for (const item of content.items) {
    if (!('str' in item)) continue
    const y = item.transform[5]
    if (previousY !== undefined) text += Math.abs(y - previousY) > 3 ? '\n' : ' '
    text += item.str + (item.hasEOL ? '\n' : '')
    previousY = y
  }
  return text.trim()
}

export async function parsePdf(file: File, progress: (message: string) => void) {
  const source = new Uint8Array(await file.arrayBuffer())
  const loading = getDocument({ data: source, useWasm: false })
  let ocr: Awaited<ReturnType<typeof ocrWorker>> | undefined
  const pages: string[] = []
  const work: Media[] = []
  const seen = new Set<string>()
  let partial = false
  try {
    const documentPdf = await loading.promise
    const pageCount = Math.min(documentPdf.numPages, 24)
    partial = pageCount < documentPdf.numPages
    for (let index = 1; index <= pageCount; index++) {
      progress(`Reading PDF page ${index} of ${pageCount}…`)
      const page = await documentPdf.getPage(index)
      let text = textLines(await page.getTextContent())
      if (text.replace(/[^\p{L}\p{N}]/gu, '').length < 16) {
        try {
          progress(`Reading scanned page ${index} of ${pageCount}…`)
          ocr ??= await ocrWorker()
          const base = page.getViewport({ scale: 1 })
          const viewport = page.getViewport({ scale: Math.min(3, 2100 / Math.max(base.width, base.height)) })
          const canvas = canvasFor(viewport.width, viewport.height)
          await page.render({ canvas, viewport }).promise
          const recognized = (await ocr.recognize(canvas)).data.text.trim()
          if (recognized.length > text.length) text = recognized
          canvas.width = 0
        } catch {
          partial = true
        }
      }
      pages.push(text)
      try {
        const operators = await page.getOperatorList()
        for (let i = 0; i < operators.fnArray.length; i++) {
          const operation = operators.fnArray[i]
          if (operation !== OPS.paintImageXObject && operation !== OPS.paintInlineImageXObject) continue
          if (work.length >= 24) { partial = true; break }
          const argument = operators.argsArray[i]?.[0]
          const image: PdfImage | undefined = typeof argument === 'string' ? await imageObject(page, argument) : argument
          if (!image) continue
          const src = await encodeImage(image).catch(() => '')
          if (!src || seen.has(src)) continue
          seen.add(src)
          work.push({ id: crypto.randomUUID(), kind: 'image', title: 'PDF image ' + (work.length + 1), src })
        }
      } catch {
        partial = true
      }
      page.cleanup()
    }
    const text = pages.join('\n').trim()
    if (!text && !work.length) throw new Error('No usable content')
    return { draft: extractResume(text, work), partial }
  } finally {
    await ocr?.terminate()
    await loading.destroy()
  }
}
