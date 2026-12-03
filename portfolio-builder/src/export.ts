import { strToU8, zipSync } from 'fflate'
import { buildPortfolioView, renderPortfolio, siteTypeFor } from './portfolio'
import type { Portfolio } from './portfolio'

const extensions: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'image/gif': 'gif', 'image/avif': 'avif', 'video/mp4': 'mp4', 'video/webm': 'webm',
}

export async function compressUpload(file: Blob) {
  const image = await createImageBitmap(file)
  try {
    if (image.width <= 1600 && file.size < 500_000) return file
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Image encoding is unavailable')
    for (const [size, quality] of [[1600, .82], [1600, .6], [1280, .5], [960, .45], [640, .38]]) {
      const scale = Math.min(1, size / Math.max(image.width, image.height))
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const compressed = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
      if (compressed && compressed.size < 500_000) return compressed
    }
    throw new Error('Image could not meet the export size limit')
  } finally {
    image.close()
  }
}

export async function packageWebsite(portfolio: Portfolio) {
  const visibleWork = portfolio.work.filter((item) => !portfolio.hiddenIds?.includes(item.id))
  const products = siteTypeFor(portfolio) === 'personal' ? undefined : portfolio.products
  const customSections = portfolio.customSections?.filter((section) => !portfolio.hiddenSections?.includes(section.id))
  const media = [...visibleWork, ...(portfolio.projectPhotos ?? []), ...(portfolio.logo ? [portfolio.logo] : []), ...(portfolio.avatar ? [portfolio.avatar] : []),
    ...(portfolio.heroImage ? [portfolio.heroImage] : []),
    ...(customSections ?? []).flatMap((section) => section.image ? [section.image] : []),
    ...(products ?? []).flatMap((product) => product.name.trim() && product.photo ? [product.photo] : [])]
  const sources = [...new Set(media.flatMap((item) => [item.src, item.poster]).filter((value): value is string => Boolean(value)))]
  const files: Record<string, Uint8Array> = {}
  const assets = new Map<string, { path: string; bytes: Uint8Array }>()
  for (let offset = 0; offset < sources.length; offset += 3) {
    await Promise.all(sources.slice(offset, offset + 3).map(async (source, index) => {
      try {
        const uploaded = source.startsWith('data:')
        const url = new URL(source, window.location.origin)
        if (!uploaded && (url.origin !== window.location.origin || url.pathname !== '/api/profile' || !url.searchParams.has('media'))) return
        const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
        if (!response.ok || !extensions[response.headers.get('content-type')?.split(';')[0] ?? '']) return
        let file = await response.blob()
        if (uploaded && file.type.startsWith('image/')) file = await compressUpload(file)
        if (!file.size || (file.type.startsWith('image/') && file.size >= 500_000)) return
        const path = 'assets/media-' + (offset + index + 1) + '.' + extensions[file.type]
        assets.set(source, { path, bytes: new Uint8Array(await file.arrayBuffer()) })
      } catch {
        // The item is omitted below if any of its required media is missing.
      }
    }))
  }
  let skipped = 0
  const rewrite = (item: Portfolio['work'][number] | undefined) => {
    if (!item || item.kind === 'text' || item.videoProvider) return item
    if (item.studioDesignId && !item.src) return undefined
    const source = assets.get(item.src)
    const poster = item.poster ? assets.get(item.poster) : undefined
    if (!source || (item.poster && !poster)) {
      skipped++
      return undefined
    }
    files[source.path] = source.bytes
    if (poster) files[poster.path] = poster.bytes
    return { ...item, src: source.path, poster: poster?.path }
  }
  const site = { ...portfolio, work: visibleWork.map(rewrite).filter((item) => item !== undefined),
    projectPhotos: portfolio.projectPhotos?.map(rewrite).filter((item) => item !== undefined),
    customSections: customSections?.map((section) => ({ ...section, image: rewrite(section.image) })),
    products: products?.map((product) => product.name.trim() ? { ...product, photo: rewrite(product.photo) } : product),
    logo: rewrite(portfolio.logo),
    heroImage: rewrite(portfolio.heroImage),
    avatar: rewrite(portfolio.avatar) }
  files['index.html'] = strToU8(renderPortfolio(site, true))
  for (const page of buildPortfolioView(site, true).websitePages) files[page.id + '.html'] = strToU8(renderPortfolio(site, true, false, page.id))
  return { bytes: zipSync(files, { level: 0 }), skipped }
}
