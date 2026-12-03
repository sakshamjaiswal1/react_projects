import { saveImportedMedia, serveImportedMedia } from '../media.mts'
import { getStore } from '@netlify/blobs'

function metadata(html: string, property: string) {
  for (const tag of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attributes = new Map(Array.from(tag[0].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g),
      ([, key, double, single]) => [key.toLowerCase(), double ?? single]))
    if ((attributes.get('property') ?? attributes.get('name')) === property) {
      const entities: Record<string, string> = { amp: '&', quot: '"', apos: "'", '#39': "'", lt: '<', gt: '>' }
      return (attributes.get('content') ?? '').replace(/&([\w#]+);/g, (match, key: string) => {
        if (entities[key]) return entities[key]
        const numeric = key.match(/^#(x[0-9a-f]+|[0-9]+)$/i)?.[1]
        if (!numeric) return match
        const code = /^x/i.test(numeric) ? Number.parseInt(numeric.slice(1), 16) : Number(numeric)
        return code <= 0x10ffff && code > 0 ? String.fromCodePoint(code) : match
      })
    }
  }
  return ''
}

function json(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

const profileTtl = 24 * 60 * 60 * 1000
type CachedProfile = { expiresAt: number; data: { available?: boolean } }
const localProfiles = new Map<string, CachedProfile>()
const pendingProfiles = new Map<string, Promise<CachedProfile>>()

async function cachedProfile(key: string, local: boolean, load: () => Promise<Response>) {
  const existing = pendingProfiles.get(key)
  if (existing) return json((await existing).data)
  const pending = (async () => {
    let cache: ReturnType<typeof getStore> | undefined
    try {
      cache = local ? undefined : getStore({ name: 'portfolio-profile-cache-v1', consistency: 'strong' })
      const cached = local ? localProfiles.get(key) : await cache?.get(key, { type: 'json' }) as CachedProfile | null
      if (cached && cached.expiresAt > Date.now() && cached.data?.available) return cached
      if (local) localProfiles.delete(key)
    } catch {
      // A storage miss should still allow a fresh import.
    }
    const data = await (await load()).json() as CachedProfile['data']
    const result = { expiresAt: Date.now() + profileTtl, data }
    if (data.available) {
      try {
        if (local) localProfiles.set(key, result)
        else await cache?.setJSON(key, result)
      } catch {
        // Preserve the result even if it could not be cached.
      }
    }
    return result
  })()
  pendingProfiles.set(key, pending)
  try {
    return json((await pending).data)
  } finally {
    pendingProfiles.delete(key)
  }
}

type PublicPost = {
  shortcode?: string
  owner?: { username?: string }
  is_video?: boolean
  __typename?: string
  display_url?: string
  edge_media_to_caption?: { edges?: { node?: { text?: string } }[] }
}

function businessContact(bio: string, captions: string[]) {
  const details = [bio, ...captions.flatMap((caption) => caption.split('\n')
    .filter((line) => /📞|☎|\b(?:call|phone|contact|bookings?|enquir(?:y|ies)|email|whatsapp)\b/i.test(line)))]
  const text = details.join('\n')
  const email = text.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)?.[0] ?? ''
  const phone = text.match(/(?:^|[^\w])((?:\+\d{1,3}[ .-]?)?(?:\(?\d{2,4}\)?[ .-]?){1,3}\d{3,5})(?!\d)/gm)
    ?.map((number) => number.trim().replace(/^[^+\d]+/, '').replace(/[^+\d]/g, ''))
    .find((number) => /^\+?\d{10,15}$/.test(number)) ?? ''
  const address = [bio, ...captions].flatMap((item) => item.split('\n'))
    .map((line) => line.trim())
    .find((line) => /^(?:📍|address\s*:|visit us at\b)/i.test(line)
      && /\b(?:road|street|sector|avenue|expressway|suite|floor|near|shop|building)\b/i.test(line))
    ?.replace(/^(?:📍|address\s*:|visit us at\b)\s*/i, '').slice(0, 180) ?? ''
  const booking = details.flatMap((line) => line.match(/https:\/\/[^\s<>"']+/g) ?? [])
    .map((url) => url.replace(/[),.!]+$/, ''))
    .find((url) => /^https:\/\/(?:www\.)?(?:calendly\.com|fresha\.com|booksy\.com|square\.site)\//i.test(url)) ?? ''
  return { email, phone, address, booking }
}

function embedContext(html: string) {
  for (const token of html.matchAll(/"(?:\\.|[^"\\])*"/g)) {
    if (!token[0].includes('graphql_media') || !token[0].startsWith('"{')) continue
    try {
      const record = JSON.parse(JSON.parse(token[0]))
      if (record?.context?.graphql_media) return record.context as {
        username?: string
        full_name?: string
        biography?: string
        profile_pic_url?: string
        graphql_media: { shortcode_media?: PublicPost }[]
      }
    } catch {
      continue
    }
  }
  return null
}

async function publicHtml(url: string) {
  try {
    const response = await fetch(url, {
      redirect: 'error', signal: AbortSignal.timeout(5000), headers: { Accept: 'text/html' },
    })
    return response.ok ? (await response.text()).slice(0, 800000) : ''
  } catch {
    return ''
  }
}

function cdnUrl(input?: string) {
  try {
    const url = new URL(input ?? '')
    return url.protocol === 'https:' && !url.port && !url.username && !url.password
      && /(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname) ? url.href : ''
  } catch {
    return ''
  }
}

async function reelSource(code: string) {
  const html = await publicHtml('https://www.instagram.com/reel/' + code + '/embed/')
  const poster = cdnUrl(metadata(html, 'og:image'))
  const title = metadata(html, 'og:title').slice(0, 120)
  const metaVideo = cdnUrl(metadata(html, 'og:video:secure_url') || metadata(html, 'og:video'))
  if (metaVideo && new URL(metaVideo).pathname.endsWith('.mp4')) return { src: metaVideo, poster, title }
  for (const token of html.matchAll(/"(?:\\.|[^"\\])*"/g)) {
    if (!token[0].includes('video_url') || !token[0].startsWith('"{')) continue
    try {
      const decoded = JSON.parse(token[0]) as string
      const value = decoded.match(/"video_url"\s*:\s*("(?:\\.|[^"\\])*")/)?.[1]
      const url = value ? cdnUrl(JSON.parse(value)) : ''
      if (url && new URL(url).pathname.endsWith('.mp4')) {
        const image = decoded.match(/"display_url"\s*:\s*("(?:\\.|[^"\\])*")/)?.[1]
        return { src: url, poster: poster || (image ? cdnUrl(JSON.parse(image)) : ''), title }
      }
    } catch {
      continue
    }
  }
  return { src: '', poster, title }
}

function publicReels(context: ReturnType<typeof embedContext>, handle: string) {
  if (context?.username?.toLowerCase() !== handle) return []
  const candidates = new Map<string, { id: string; title: string; href: string; thumbnail: string }>()
  for (const { shortcode_media: post } of context.graphql_media) {
    const id = post?.shortcode ?? ''
    if (!post || !(post.is_video || post.__typename === 'GraphVideo') || !/^[\w-]{5,20}$/.test(id)) continue
    if (post.owner?.username && post.owner.username.toLowerCase() !== handle) continue
    const caption = post.edge_media_to_caption?.edges?.[0]?.node?.text ?? ''
    const title = caption.split('\n').find((line) => line.trim() && !line.trim().startsWith('#'))?.trim().slice(0, 120) || 'Instagram video'
    candidates.set(id, { id, title, href: 'https://www.instagram.com/reel/' + id + '/', thumbnail: cdnUrl(post.display_url) })
  }
  return [...candidates.values()]
}

async function instagramVideoList(handle: string) {
  const html = await publicHtml('https://www.instagram.com/' + handle + '/embed/')
  const candidates = publicReels(embedContext(html), handle)
  return json({ available: Boolean(candidates.length), candidates })
}

async function importReel(code: string, local: boolean) {
  const source = await reelSource(code)
  if (!source.src) return json({ available: false })
  const [src, poster] = await Promise.all([
    saveImportedMedia(source.src, 'video', local),
    saveImportedMedia(source.poster, 'image', local),
  ])
  if (!src) return json({ available: false })
  return json({ available: true, video: { id: code, kind: 'video', title: source.title || 'Instagram video',
    src, poster: poster || undefined, isReel: true, href: 'https://www.instagram.com/reel/' + code + '/' } })
}

async function blueskyProfile(handle: string, local: boolean) {
  const request = async <T,>(route: string, params: Record<string, string>) => {
    const response = await fetch('https://public.api.bsky.app/xrpc/' + route + '?' + new URLSearchParams(params), {
      redirect: 'error', signal: AbortSignal.timeout(6500),
    })
    if (!response.ok) throw new Error('Bluesky profile unavailable')
    return await response.json() as T
  }
  type FeedEntry = { reason?: object; reply?: object; post?: {
    author?: { did?: string; handle?: string }; uri?: string; record?: { text?: string };
    embed?: { images?: { fullsize?: string; alt?: string }[] }
  } }
  try {
    const [account, feed] = await Promise.all([
      request<{ handle?: string; did?: string; displayName?: string; description?: string; avatar?: string }>('app.bsky.actor.getProfile', { actor: handle }).catch(() => null),
      request<{ feed?: FeedEntry[] }>('app.bsky.feed.getAuthorFeed', { actor: handle, limit: '20', filter: 'posts_no_replies' }).catch(() => null),
    ])
    const verified = account?.did && account.handle?.toLowerCase() === handle ? account : null
    const posts = (feed?.feed ?? []).flatMap(({ post, reason, reply }) => {
      const id = post?.uri?.split('/').at(-1) ?? ''
      const ownsPost = verified ? post?.author?.did === verified.did : post?.author?.handle?.toLowerCase() === handle
      if (reason || reply || !ownsPost || !/^[a-zA-Z0-9._:-]+$/.test(id)) return []
      const context = String(post?.record?.text ?? '').slice(0, 800)
      const image = post?.embed?.images?.[0]
      const src = image?.fullsize?.startsWith('https://cdn.bsky.app/') ? image.fullsize : ''
      if (!context && !src) return []
      return [{ id, title: context.split('\n')[0].slice(0, 120) || image?.alt || 'Bluesky post', context,
        kind: src ? 'image' : 'text', src, href: 'https://bsky.app/profile/' + handle + '/post/' + id }]
    }).slice(0, 6)
    if (!verified && !posts.length) return json({ available: false })
    const bio = String(verified?.description ?? '').slice(0, 1200)
    const [avatar, downloaded] = await Promise.all([
      saveImportedMedia(verified?.avatar?.startsWith('https://cdn.bsky.app/') ? verified.avatar : '', 'image', local),
      Promise.all(posts.map(async (post) => {
        if (!post.src) return post
        const src = await saveImportedMedia(post.src, 'image', local)
        return src ? { ...post, src } : null
      })),
    ])
    const work = downloaded.filter((post) => post !== null)
    return json({ available: true, name: String(verified?.displayName ?? '').slice(0, 100), bio, avatar, work,
      skipped: posts.length - work.length,
      ...businessContact(bio, work.map((post) => post.context)) })
  } catch {
    return json({ available: false })
  }
}

async function instagramProfile(handle: string, local: boolean) {
  try {
    const base = 'https://www.instagram.com/' + handle + '/'
    const [html, embed] = await Promise.all([publicHtml(base), publicHtml(base + 'embed/')])
    const context = embedContext(embed)
    const title = metadata(html, 'og:title')
    const name = title.match(/^(.+?)\s*\(@([\w.]+)\)/)
    const verifiedContext = context?.username?.toLowerCase() === handle.toLowerCase() ? context : null
    const verifiedTitle = name?.[2].toLowerCase() === handle ? name : null
    if (!verifiedContext && !verifiedTitle) return json({ available: false })
    const displayName = verifiedContext?.full_name || verifiedTitle?.[1] || ''
    const description = metadata(html, 'og:description')
    const bio = verifiedContext?.biography || description.match(/on Instagram:\s*"([^"]+)"/i)?.[1] || ''
    const posts = (verifiedContext?.graphql_media ?? []).flatMap(({ shortcode_media: post }) => {
      const code = post?.shortcode ?? ''
      const poster = cdnUrl(post?.display_url)
      return post && /^[\w-]{5,20}$/.test(code) ? [{ post, code, poster }] : []
    }).slice(0, 6)
    const avatarSource = cdnUrl(verifiedContext?.profile_pic_url)
      || (verifiedTitle ? cdnUrl(metadata(html, 'og:image')) : '')
    const [avatar, downloaded] = await Promise.all([
      saveImportedMedia(avatarSource, 'image', local),
      Promise.all(posts.map(async ({ post, code, poster }) => {
        const caption = post.edge_media_to_caption?.edges?.[0]?.node?.text ?? ''
        const title = caption.split('\n').find((line) => line.trim() && !line.startsWith('#'))?.trim().slice(0, 120) || 'Instagram post'
        const [image, video] = await Promise.all([
          saveImportedMedia(poster, 'image', local),
          post.is_video ? reelSource(code).then((source) => saveImportedMedia(source.src, 'video', local)) : '',
        ])
        if (!image || (post.is_video && !video)) return null
        return { id: code, title, context: caption.slice(0, 800), kind: video ? 'video' : 'image', src: video || image,
          poster: video ? image : undefined, isReel: Boolean(post.is_video), href: 'https://www.instagram.com/' + (post.is_video ? 'reel/' : 'p/') + code + '/' }
      })),
    ])
    const work = downloaded.filter((post) => post !== null)
    const ownCaptions = posts.filter(({ post }) => post.owner?.username?.toLowerCase() === handle.toLowerCase())
      .map(({ post }) => post.edge_media_to_caption?.edges?.[0]?.node?.text ?? '')
    return json({ available: true, name: displayName.trim().slice(0, 100), bio: bio.slice(0, 1200), avatar, work,
      skipped: posts.length - work.length,
      ...businessContact(bio, ownCaptions) })
  } catch {
    return json({ available: false })
  }
}

async function profile(request: Request, local: boolean) {
  const params = new URL(request.url).searchParams
  const media = params.get('media')
  if (media !== null) return serveImportedMedia(media, request.headers.get('range'), local)
  const reel = params.get('reel')
  if (reel !== null) {
    if (!/^[\w-]{5,20}$/.test(reel)) return json({ error: 'Enter a public Instagram Reel link.' }, 400)
    return cachedProfile('reel/' + reel, local, () => importReel(reel, local))
  }
  const bluesky = params.get('bluesky')?.toLowerCase()
  if (bluesky !== undefined) {
    if (bluesky.length > 253 || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(bluesky)) {
      return json({ error: 'Enter a Bluesky profile link.' }, 400)
    }
    return cachedProfile('bluesky/' + bluesky, local, () => blueskyProfile(bluesky, local))
  }
  const handle = params.get('instagram')?.toLowerCase() ?? ''
  if (!/^[a-z0-9._]{1,30}$/.test(handle) || ['accounts', 'explore', 'reels', 'p', 'reel', 'stories'].includes(handle)) {
    return json({ error: 'Enter an Instagram profile link.' }, 400)
  }
  if (params.get('videos') === '1') return cachedProfile('instagram-videos/' + handle, local, () => instagramVideoList(handle))
  return cachedProfile('instagram/' + handle, local, () => instagramProfile(handle, local))
}

export const config = { path: '/api/profile', method: 'GET' }
export default (request: Request) => profile(request, false)
export const localProfile = (request: Request) => profile(request, true)
