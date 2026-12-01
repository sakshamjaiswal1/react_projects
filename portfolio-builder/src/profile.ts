import { websiteLink } from './portfolio'
import type { Design } from './portfolio'

export function profileFromLink(value: string) {
  const link = websiteLink(value)
  if (!link) return null
  const url = new URL(link)
  const parts = url.pathname.split('/').filter(Boolean)
  const handle = parts.at(-1)?.replace(/^@/, '') ?? ''
  if (!handle || url.username || url.password) return null

  const isInstagram = ['instagram.com', 'www.instagram.com'].includes(url.hostname)
  const isBluesky = url.hostname === 'bsky.app'
  if (isBluesky && (parts.length !== 2 || parts[0] !== 'profile' || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(handle))) return null
  if (isInstagram && (parts.length !== 1 || !/^[a-z0-9._]{1,30}$/i.test(handle)
    || ['accounts', 'explore', 'reels', 'p', 'reel', 'stories', 'direct'].includes(handle.toLowerCase()))) return null

  return {
    link: isInstagram ? 'https://www.instagram.com/' + handle + '/' : link,
    name: handle.replace(/[._-]+/g, ' ').trim().slice(0, 100) || handle,
    instagram: isInstagram ? handle : '',
    bluesky: isBluesky ? handle : '',
  }
}

export function suggestDesign(name: string, bio: string): Design {
  const text = (name + ' ' + bio)
    .replace(/(makeover|nursery|fitness|gym|training|studio)/gi, ' $1 ')
    .toLowerCase()
  const matches = {
    studio: text.match(/\b(makeup|makeovers?|beauty|bridal|salon|fashion)\b/g)?.length ?? 0,
    nursery: text.match(/\b(nursery|plants?|gardens?|botanical|pots|catalogue|shop|products)\b/g)?.length ?? 0,
    athlete: text.match(/\b(strength|fitness|gyms?|lifting|athletes?|workouts?|training|coach)\b/g)?.length ?? 0,
    gallery: text.match(/\b(photography|photographers?|illustrat(?:ion|ors?)|paintings?|visual art|architecture)\b/g)?.length ?? 0,
    services: text.match(/\b(consult(?:ants?|ing)|repair|salon services|clinic|accountant|contractors?)\b/g)?.length ?? 0,
    creator: text.match(/\b(podcasts?|streamers?|vlogs?|content creator|youtubers?|video creator)\b/g)?.length ?? 0,
  }
  return (Object.keys(matches) as Design[]).reduce((best, design) => matches[design] > matches[best] ? design : best, 'studio')
}
