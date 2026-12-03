import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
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

async function encodePage(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', .88))
  if (!blob) throw new Error('PDF page encoding failed')
  const compressed = blob.size < 500_000 ? blob : await compressUpload(blob)
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(compressed)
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

export async function parsePdf(file: File, progress: (message: string) => void, password?: string) {
  const source = new Uint8Array(await file.arrayBuffer())
  const resources = new URL('/pdf-resources/', window.location.href)
  const loading = getDocument({
    data: source, password, cMapUrl: new URL('cmaps/', resources).href, cMapPacked: true,
    standardFontDataUrl: new URL('standard_fonts/', resources).href, wasmUrl: new URL('wasm/', resources).href,
    iccUrl: new URL('iccs/', resources).href,
  })
  let ocr: Awaited<ReturnType<typeof ocrWorker>> | undefined
  const pages: string[] = []
  const work: Media[] = []
  let ocrUnavailable = false
  let partial = false
  try {
    const documentPdf = await loading.promise
    const pageCount = documentPdf.numPages
    for (let index = 1; index <= pageCount; index++) {
      progress('Reading PDF page ' + index + ' of ' + pageCount + '…')
      try {
        const page = await documentPdf.getPage(index)
        const base = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: 1600 / Math.max(base.width, base.height) })
        const canvas = canvasFor(viewport.width, viewport.height)
        let pageText = ''
        try {
          pageText = textLines(await page.getTextContent())
        } catch {
          partial = true
        }
        try {
          await page.render({ canvas, viewport }).promise
          const src = await encodePage(canvas)
          work.push({ id: crypto.randomUUID(), kind: 'image', title: 'PDF page ' + index, src, pdfPage: index })
          if (!ocrUnavailable && pageText.replace(/[^\p{L}\p{N}]/gu, '').length < 16) {
            try {
              progress('Reading scanned page ' + index + ' of ' + pageCount + '…')
              ocr ??= await ocrWorker()
              const recognized = (await ocr.recognize(canvas)).data.text.trim()
              if (recognized.length > pageText.length) pageText = recognized
            } catch {
              ocrUnavailable = !ocr
              partial = true
            }
          }
        } finally {
          pages.push(pageText)
          canvas.width = 0
          page.cleanup()
        }
      } catch {
        partial = true
      }
    }
    const text = pages.join('\n').trim()
    if (!text && !work.length) throw new DOMException('No readable pages or text', 'NotReadableError')
    return { draft: extractResume(text, work), partial }
  } finally {
    await Promise.allSettled([ocr?.terminate(), loading.destroy()])
  }
}
