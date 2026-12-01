import { createHash, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getStore } from '@netlify/blobs'
import sharp from 'sharp'

const assetKey = /^[a-f0-9]{64}\.(webp|mp4|webm)$/
const assetType = (key: string) => key.endsWith('.webp') ? 'image/webp' : key.endsWith('.mp4') ? 'video/mp4' : 'video/webm'
let localDirectory: Promise<string> | undefined

function store(local: boolean) {
  if (!local) return getStore({ name: 'portfolio-imports-v1', consistency: 'strong' })
  const path = async (key: string) => join(await (localDirectory ??= mkdtemp(join(tmpdir(), 'portfolio-imports-'))), key)
  return {
    async get(key: string, options: { type: 'stream' | 'blob' }) {
      try {
        const blob = new Blob([await readFile(await path(key))])
        return options.type === 'stream' ? blob.stream() : blob
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
        return null
      }
    },
    async getMetadata(key: string) {
      try {
        await stat(await path(key))
        return true
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
        return null
      }
    },
    async set(key: string, file: Blob, _options: { onlyIfNew: boolean }) {
      const temporary = await path(randomUUID())
      await writeFile(temporary, new Uint8Array(await file.arrayBuffer()))
      await rename(temporary, await path(key))
    },
  }
}

export async function compressImage(input: Uint8Array) {
  for (const [size, quality] of [[1600, 82], [1600, 62], [1280, 52], [960, 45], [640, 38]]) {
    const image = await sharp(input, { limitInputPixels: 40_000_000 })
      .autoOrient().resize(size, size, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality }).toBuffer()
    if (image.length < 500_000) return image
  }
  throw new Error('Image could not meet the export size limit')
}

export async function saveImportedMedia(source: string, kind: 'image' | 'video', local: boolean) {
  if (!source) return ''
  try {
    const url = new URL(source)
    const extension = kind === 'image' ? 'webp' : url.pathname.endsWith('.webm') ? 'webm' : 'mp4'
    const key = createHash('sha256').update(url.origin + url.pathname).digest('hex') + '.' + extension
    const assets = store(local)
    const path = '/api/profile?media=' + key
    if (await assets.getMetadata(key)) return path
    const limit = kind === 'image' ? 12_000_000 : 19_000_000
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12_000) })
    const type = response.headers.get('content-type')?.split(';')[0] ?? ''
    const supported = kind === 'image' ? /^image\/(jpeg|png|webp|gif|avif)$/.test(type) : type === assetType(key)
    if (!response.ok || !response.body || !supported || Number(response.headers.get('content-length')) > limit) {
      await response.body?.cancel()
      return ''
    }
    const reader = response.body.getReader()
    const chunks: Uint8Array<ArrayBuffer>[] = []
    let size = 0
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.length
      if (size > limit) {
        await reader.cancel()
        return ''
      }
      chunks.push(new Uint8Array(value))
    }
    if (!size) return ''
    const file = new Blob(chunks, { type })
    const asset = kind === 'image'
      ? new Blob([new Uint8Array(await compressImage(new Uint8Array(await file.arrayBuffer())))], { type: assetType(key) })
      : file
    await assets.set(key, asset, { onlyIfNew: true })
    return path
  } catch {
    return ''
  }
}

export async function serveImportedMedia(key: string, range: string | null, local: boolean) {
  if (!assetKey.test(key)) return new Response(null, { status: 404 })
  const assets = store(local)
  const headers = new Headers({ 'Content-Type': assetType(key), 'Cache-Control': 'public, max-age=86400',
    'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff' })
  try {
    if (range) {
      const file = await assets.get(key, { type: 'blob' })
      if (!(file instanceof Blob)) return new Response(null, { status: 404 })
      const match = /^bytes=(\d*)-(\d*)$/.exec(range)
      const start = match?.[1] ? Number(match[1]) : Math.max(0, file.size - Number(match?.[2]))
      const end = Math.min(file.size - 1, match?.[1] && match[2] ? Number(match[2]) : file.size - 1)
      if (!match || (!match[1] && !match[2]) || start > end) {
        return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + file.size } })
      }
      headers.set('Content-Range', `bytes ${start}-${end}/${file.size}`)
      headers.set('Content-Length', String(end - start + 1))
      return new Response(file.slice(start, end + 1).stream(), { status: 206, headers })
    }
    const stream = await assets.get(key, { type: 'stream' })
    return stream instanceof ReadableStream ? new Response(stream, { headers }) : new Response(null, { status: 404 })
  } catch {
    return new Response(null, { status: 502 })
  }
}
