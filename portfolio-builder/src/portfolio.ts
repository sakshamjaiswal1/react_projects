import { parsePhoneNumberFromString } from 'libphonenumber-js/max'
import type { CountryCode } from 'libphonenumber-js'

export const designs = {
  studio: { label: 'Editorial', palette: 'latte', display: 'Playfair Display', body: 'DM Sans' },
  nursery: { label: 'Catalogue', palette: 'sage', display: 'DM Serif Text', body: 'DM Sans' },
  athlete: { label: 'Journal', palette: 'lime', display: 'Barlow Condensed', body: 'Barlow' },
  gallery: { label: 'Gallery', palette: 'porcelain', display: 'Instrument Serif', body: 'Inter' },
  services: { label: 'Services', palette: 'coastal', display: 'Manrope', body: 'Inter' },
  creator: { label: 'Showcase', palette: 'lilac', display: 'Bricolage Grotesque', body: 'DM Sans' },
} as const

export const fonts = {
  'Playfair Display': 'Georgia, serif',
  'DM Serif Text': 'Georgia, serif',
  'Instrument Serif': 'Georgia, serif',
  'Barlow Condensed': 'Impact, sans-serif',
  'Bricolage Grotesque': 'system-ui, sans-serif',
  'DM Sans': 'system-ui, sans-serif',
  Barlow: 'system-ui, sans-serif',
  Inter: 'system-ui, sans-serif',
  Manrope: 'system-ui, sans-serif',
  'IBM Plex Mono': 'monospace',
} as const

export const palettes = {
  latte: { label: 'Cosmic latte', bg: '#fff8e7', panel: '#ecdccc', fg: '#38262d', accent: '#762747' },
  sage: { label: 'Sage garden', bg: '#edf5e6', panel: '#dce9d4', fg: '#233e2c', accent: '#315e46' },
  lime: { label: 'Charcoal & lime', bg: '#171a15', panel: '#242c20', fg: '#fafbf1', accent: '#d7f477' },
  porcelain: { label: 'Warm porcelain', bg: '#f8f7f3', panel: '#edeae2', fg: '#242622', accent: '#41483f' },
  coastal: { label: 'Coastal blue', bg: '#f2f8ff', panel: '#dceaf9', fg: '#172d47', accent: '#194f83' },
  lilac: { label: 'Lilac pop', bg: '#f8f1ff', panel: '#e8dcfa', fg: '#2d1943', accent: '#5c2a8a' },
  clay: { label: 'Terracotta', bg: '#fff3e9', panel: '#f4decd', fg: '#45251d', accent: '#913f2b' },
  midnight: { label: 'Midnight teal', bg: '#101f28', panel: '#1b343f', fg: '#efffff', accent: '#8de1d2' },
  espresso: { label: 'Espresso & blush', bg: '#fff1ec', panel: '#eed5cb', fg: '#34201c', accent: '#743542' },
  citrus: { label: 'Butter & olive', bg: '#fff9db', panel: '#eee9ad', fg: '#2f321a', accent: '#4e582b' },
  ink: { label: 'Ink & lavender', bg: '#17172c', panel: '#272742', fg: '#faf4ff', accent: '#d4b9ff' },
} as const

export const colorCombos = ['latte', 'sage', 'espresso', 'citrus', 'coastal', 'ink', 'midnight'] as const

export const productLayouts = {
  grid: 'Shop grid',
  spotlight: 'Hero product',
  lookbook: 'Lookbook',
  list: 'Price list',
} as const

export type ProductLayout = keyof typeof productLayouts
export const goals = { enquiries: 'Get enquiries', work: 'Show my work', products: 'Show products' } as const
export const productCurrencies = { INR: '₹ INR', USD: '$ USD', EUR: '€ EUR', GBP: '£ GBP' } as const
export type Product = { id: string; name: string; description: string; price: string; currency?: keyof typeof productCurrencies; link: string; photo?: Media }

export function productCurrency(product: Product): keyof typeof productCurrencies {
  if (product.currency) return product.currency
  const price = product.price.trim()
  if (/^(?:\$|USD)/i.test(price)) return 'USD'
  if (/^(?:€|EUR)/i.test(price)) return 'EUR'
  if (/^(?:£|GBP)/i.test(price)) return 'GBP'
  return 'INR'
}

export function productPrice(product: Product) {
  const price = product.price.trim()
  const amount = (product.currency ? price.replace(/^(?:[₹$€£]|Rs\.?|INR|USD|EUR|GBP)\s*/i, '') : price).replace(/,/g, '')
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || !Number.isFinite(Number(amount))) return price
  const currency = product.currency ?? 'INR'
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency, minimumFractionDigits: amount.includes('.') ? 2 : 0,
  }).format(Number(amount))
}

export type Style = {
  palette?: keyof typeof palettes
  display?: keyof typeof fonts
  body?: keyof typeof fonts
  accent?: string
  gallery?: 'layout' | 'grid' | 'wide' | 'list'
  corners?: 'layout' | 'square' | 'rounded'
  fit?: 'contain' | 'cover'
}

export type Design = keyof typeof designs
export type Media = { id: string; kind: 'image' | 'video' | 'text'; src: string; title: string; poster?: string; pdfPage?: number; href?: string; isReel?: boolean; context?: string; videoProvider?: 'YouTube' | 'Google Drive' }
export const resumeSections = { skills: 'Skills', experience: 'Experience', education: 'Education', projects: 'Projects' } as const
export type ResumeSection = keyof typeof resumeSections
export type Portfolio = {
  siteType?: 'personal' | 'business'
  name: string
  headline: string
  bio: string
  link: string
  phone?: string
  phoneCountry?: CountryCode
  email?: string
  address?: string
  booking?: string
  design: Design
  style?: Style
  logo?: Media
  work: Media[]
  products?: Product[]
  productLayout?: ProductLayout
  goal?: keyof typeof goals
  heroId?: string
  hiddenIds?: string[]
  avatar?: Media
  resume?: Partial<Record<ResumeSection, string>>
  projectPhotos?: Media[]
  businessServices?: string
}

export function siteTypeFor(portfolio: Portfolio): Portfolio['siteType'] {
  if (portfolio.siteType) return portfolio.siteType
  if (portfolio.goal === 'products' || portfolio.products?.length) return 'business'
  return isBlankPortfolio(portfolio) ? undefined : 'personal'
}

export function publicLink(value: string) {
  try {
    const url = new URL(value.trim())
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

export function websiteLink(value: string) {
  const text = value.trim()
  if (!text || /[\s\\]/.test(text)) return ''
  const hasScheme = /^https?:\/\//i.test(text)
  try {
    const url = new URL(hasScheme ? text : 'https://' + text)
    return !url.username && !url.password && (hasScheme || url.hostname.includes('.')) ? url.href : ''
  } catch {
    return ''
  }
}

export function linkedVideo(value: string): Pick<Media, 'href' | 'videoProvider'> | null {
  const link = websiteLink(value)
  if (!link) return null
  const url = new URL(link)
  const host = url.hostname.replace(/^www\./, '')
  const parts = url.pathname.split('/').filter(Boolean)
  if (['youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
    const id = host === 'youtu.be' ? parts[0] : url.searchParams.get('v') ?? (['shorts', 'embed', 'live'].includes(parts[0]) ? parts[1] : '')
    return id && /^[\w-]{11}$/.test(id) ? { videoProvider: 'YouTube', href: 'https://www.youtube.com/watch?v=' + id } : null
  }
  if (host === 'drive.google.com') {
    const id = parts[0] === 'file' && parts[1] === 'd' ? parts[2] : url.pathname === '/open' ? url.searchParams.get('id') : ''
    return id && /^[\w-]{10,}$/.test(id) ? { videoProvider: 'Google Drive', href: url.href } : null
  }
  return null
}

export const defaultPhoneCountry: CountryCode = 'IN'

export function parseContactPhone(value: string, country = defaultPhoneCountry) {
  const text = value.trim()
  const phone = parsePhoneNumberFromString(text, { defaultCountry: country, extract: false })
  if (!phone?.isValid() || phone.ext) return undefined
  return text.startsWith('+') || !phone.country || phone.country === country ? phone : undefined
}

export function contactEmail(value: string) {
  const text = value.trim()
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(text) && !text.split('@')[0].match(/^\.|\.\.|\.$/)
    ? text : ''
}

export function businessChannels(portfolio: Portfolio) {
  return {
    phone: parseContactPhone(portfolio.phone ?? '', portfolio.phoneCountry)?.number ?? '',
    email: contactEmail(portfolio.email ?? ''),
    booking: websiteLink(portfolio.booking ?? ''),
  }
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character] ?? character))

function luminance(hex: string) {
  const channels = (hex.slice(1).match(/../g) ?? []).map((channel) => {
    const value = parseInt(channel, 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722
}

function contrast(first: string, second: string) {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b)
  return (high + .05) / (low + .05)
}

const topics: Partial<Record<Design, { title: string; match: RegExp }[]>> = {
  nursery: [
    { title: 'Flowering plants', match: /\b(?:rose|bougainvillea|flowers?|flowering|kamal)\b/i },
    { title: 'Indoor greenery', match: /\b(?:indoor|houseplants?|foliage)\b/i },
    { title: 'Pots & planters', match: /\b(?:terracotta|clay pots?|planters?|ceramic)\b/i },
    { title: 'Garden care', match: /\b(?:fertilizer|watering|soil|pruning|repotting)\b/i },
  ],
  studio: [
    { title: 'Bridal makeup', match: /\b(?:bridal|brides?|wedding)\b/i },
    { title: 'Fashion & occasion', match: /\b(?:fashion|occasion|editorial|evening|party makeup)\b/i },
    { title: 'Makeup education', match: /\b(?:academy|educator|tutorial|students?|masterclass)\b/i },
  ],
  athlete: [
    { title: 'Strength training', match: /\b(?:strength|lifting|chest day|shoulders?|back day|workouts?)\b/i },
    { title: 'Gym life', match: /\b(?:gyms?|gymgirl|transformation)\b/i },
    { title: 'Training style', match: /\b(?:activewear|gymwear|sportswear)\b/i },
  ],
}

function isPdfArtwork(media: Media) {
  return media.kind === 'image' && (Boolean(media.pdfPage) || /^PDF image \d+$/.test(media.title))
}

function renderPdfAbout(text: string) {
  const paragraphs: string[] = []
  const entries: { label: string; description: string }[] = []
  for (const block of text.split(/\r?\n\s*\r?\n/)) {
    let paragraph = ''
    let entry: (typeof entries)[number] | undefined
    for (const line of block.split(/\r?\n/).map((part) => part.trim()).filter(Boolean)) {
      const labeled = /^([\p{L}][\p{L}\p{N} &'’/()-]{1,47}):\s*(.*)$/u.exec(line)
      if (labeled) {
        entry = { label: labeled[1], description: labeled[2] }
        entries.push(entry)
      } else if (entry) {
        entry.description = [entry.description, line].filter(Boolean).join(' ')
      } else {
        paragraph = [paragraph, line].filter(Boolean).join(' ')
      }
    }
    if (paragraph) paragraphs.push(paragraph)
  }
  const notes = entries.filter(({ description }) => description)
  return `${paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}
    ${notes.length ? `<dl class="about-notes">${notes.map(({ label, description }) =>
      `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(description)}</dd></div>`).join('')}</dl>` : ''}`
}

function renderMedia(media: Media) {
  if (media.videoProvider) {
    const video = linkedVideo(media.href ?? '')
    if (!video) return ''
    return `<a class="linked-video" href="${escapeHtml(video.href ?? '')}" target="_blank" rel="noopener noreferrer">Watch on ${video.videoProvider} ↗</a>`
  }
  if (media.kind === 'text') return `<blockquote>${escapeHtml(media.context || media.title)}</blockquote>`
  const source = escapeHtml(media.src)
  const title = escapeHtml(media.title)
  return media.kind === 'image'
    ? `<img src="${source}" alt="${isPdfArtwork(media) ? title : ''}" loading="lazy">`
    : `<video src="${source}"${media.poster ? ` poster="${escapeHtml(media.poster)}"` : ''} controls muted playsinline loop preload="none" aria-label="${title}"></video>`
}

export const portfolioScript = `
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', event => {
    const section = document.getElementById(link.getAttribute('href').slice(1));
    if (!section) return;
    event.preventDefault();
    section.scrollIntoView();
  });
});
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('video').forEach(video => {
  let visible = false;
  let autoplay = true;
  let automaticPause = false;
  const sync = () => {
    if (!visible || document.hidden) {
      if (!video.paused) {
        automaticPause = true;
        video.pause();
      }
    } else if (autoplay && !reducedMotion.matches) video.play().catch(() => {});
  };
  video.addEventListener('pause', () => {
    if (!automaticPause) autoplay = false;
    automaticPause = false;
  });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.55;
    sync();
  }, {threshold: 0.55});
  observer.observe(video);
  document.addEventListener('visibilitychange', sync);
});
`

export function isBlankPortfolio(portfolio: Portfolio) {
  return ![portfolio.name, portfolio.headline, portfolio.bio, portfolio.link, portfolio.phone, portfolio.email, portfolio.address, portfolio.booking]
    .some((field) => field?.trim()) && !portfolio.logo && !portfolio.avatar && !portfolio.work.length
    && !portfolio.products?.some((item) => item.name.trim() || item.description.trim() || item.price.trim() || item.link.trim() || item.photo)
    && !Object.values(portfolio.resume ?? {}).some((value) => value?.trim()) && !portfolio.projectPhotos?.length
}

const sampleProjects = [
  { className: 'coffee', artwork: 'SUNDAY', title: 'Sunday Coffee', detail: 'Brand identity for a neighborhood café' },
  { className: 'ceramics', artwork: 'FORMA', title: 'Forma Ceramics', detail: 'Product photography for a small-batch collection' },
  { className: 'hotel', artwork: 'FIELDNOTES', title: 'Fieldnotes Hotel', detail: 'A website for an independent guesthouse' },
]

export function renderPortfolio(portfolio: Portfolio, offline = false, sample = false) {
  const theme = designs[portfolio.design]
  const style = portfolio.style ?? {}
  const colors = palettes[style.palette ?? theme.palette]
  const accent = style.accent && /^#[\da-f]{6}$/i.test(style.accent) ? style.accent : colors.accent
  const linkColor = [colors.bg, colors.panel].every((surface) => contrast(accent, surface) >= 4.5) ? accent : colors.fg
  const buttonText = contrast(accent, colors.bg) >= 4.5 ? colors.bg : contrast(accent, '#ffffff') >= 4.5 ? '#ffffff' : '#000000'
  const display = style.display ?? theme.display
  const body = style.body ?? theme.body
  const fontQuery = [...new Set([display, body])].sort().map((font) => 'family=' + encodeURIComponent(font).replace(/%20/g, '+')).join('&amp;')
  const classes = [portfolio.design, 'work-' + (style.gallery ?? 'layout'), 'corners-' + (style.corners ?? 'layout'), 'work-fit-' + (style.fit ?? 'contain'), sample ? 'sample-preview' : ''].filter(Boolean).join(' ')
  const name = escapeHtml(portfolio.name.trim() || 'Title')
  const headline = escapeHtml(portfolio.headline.trim() || 'Heading')
  const bio = portfolio.bio.trim()
  const link = websiteLink(portfolio.link)
  const work = portfolio.work.filter((media) => !portfolio.hiddenIds?.includes(media.id))
  const selectedHero = work.find((media) => media.id === portfolio.heroId && media.kind === 'image')
  const hero = selectedHero ?? portfolio.logo ?? portfolio.avatar ?? work.find((media) => media.kind === 'image' && !media.isReel && !isPdfArtwork(media))
    ?? work.find((media) => !isPdfArtwork(media) && (media.kind === 'image' || media.poster))
  const heroSource = hero?.kind === 'video' ? hero.poster : hero?.src
  const labels = {
    athlete: { work: 'Photo journal', motion: 'In motion', contact: 'Get in touch', enquiry: 'Partnerships and enquiries' },
    nursery: { work: 'Highlights', motion: 'Videos', contact: 'Get in touch', enquiry: 'Get in touch with questions or enquiries.' },
    studio: { work: 'Selected work', motion: 'In motion', contact: 'Bookings & enquiries', enquiry: 'Get in touch to discuss your enquiry.' },
    gallery: { work: 'Selected work', motion: 'Film & motion', contact: 'Contact', enquiry: 'Get in touch about commissions or collaborations.' },
    services: { work: 'Recent work', motion: 'See the work in action', contact: 'Request an enquiry', enquiry: 'Get in touch to discuss what you need.' },
    creator: { work: 'Latest work', motion: 'Watch', contact: 'Work with me', enquiry: 'Get in touch about projects and collaborations.' },
  }[portfolio.design]
  const profileLink = link ? `<a class="action" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">Visit profile ↗</a>` : ''
  const instagramHandle = link.match(/^https:\/\/(?:www\.)?instagram\.com\/([a-z0-9._]{1,30})\/?$/i)?.[1]
  const instagramMessage = instagramHandle ? `<a class="action" href="https://ig.me/m/${encodeURIComponent(instagramHandle)}" target="_blank" rel="noopener noreferrer">Message on Instagram ↗</a>` : ''
  const { phone, email, booking } = businessChannels(portfolio)
  const address = portfolio.address?.trim() ?? ''
  const directions = address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address) : ''
  const contactActions = [
    booking ? `<a class="action primary" href="${escapeHtml(booking)}" target="_blank" rel="noopener noreferrer">Book online ↗</a>` : '',
    directions ? `<a class="action primary" href="${escapeHtml(directions)}" target="_blank" rel="noopener noreferrer">Get directions ↗</a>` : '',
    phone ? `<a class="action primary" href="tel:${phone}">Call ${phone}</a>` : '',
    email
      ? `<a class="action" href="mailto:${encodeURIComponent(email).replace('%40', '@')}">Email ${escapeHtml(email)}</a>` : '',
  ].filter(Boolean).join('')
  const photos = work.filter((item) => !item.isReel && item.kind !== 'video')
  const pdfPages = photos.filter(isPdfArtwork)
  const otherPhotos = photos.filter((item) => !isPdfArtwork(item))
  const clips = work.filter((item) => item.isReel || item.kind === 'video')
  const categoryLinks = Object.values(topics).flat().flatMap(({ title, match }) => {
    const example = work.find((item) => match.test(item.context ?? item.title))
    const original = publicLink(example?.href ?? '')
    if (!original || !example) return []
    const image = example.kind === 'video' ? example.poster : example.src
    return [`<a href="${escapeHtml(original)}" target="_blank" rel="noopener noreferrer">
      ${image ? `<img src="${escapeHtml(image)}" alt="" loading="lazy">` : ''}<span>${title} ↗</span></a>`]
  }).join('')
  const focus = categoryLinks ? `<section id="focus" class="section"><h2>Explore by topic</h2><div class="categories">${categoryLinks}</div></section>` : ''
  const cards = (items: Media[]) => items.map((media) => {
    if (isPdfArtwork(media)) {
      const caption = /^PDF (?:page|image) \d+$/.test(media.title) ? '' : media.title.trim()
      return `<figure>${renderMedia(media)}${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ''}</figure>`
    }
    const original = media.videoProvider ? '' : publicLink(media.href ?? '')
    return `<figure><div class="frame">${renderMedia(media)}</div><figcaption>
      ${media.kind === 'text' ? '' : escapeHtml(media.title)}${original ? `<a href="${escapeHtml(original)}" target="_blank" rel="noopener noreferrer">View original ↗</a>` : ''}
      </figcaption></figure>`
  }).join('')
  const heroLink = publicLink(hero?.href ?? '')
  const heroVisual = hero && heroSource
    ? `<div class="hero-art${hero === portfolio.logo || hero === portfolio.avatar ? ' logo' : ''}">${heroLink ? `<a href="${escapeHtml(heroLink)}" target="_blank" rel="noopener noreferrer" aria-label="View the original post">` : ''}
      <img src="${escapeHtml(heroSource)}" alt="${hero === portfolio.logo ? name + ' logo' : escapeHtml(hero.title)}" fetchpriority="high">
      ${heroLink ? '</a>' : ''}</div>` : ''
  const items = siteTypeFor(portfolio) === 'personal' ? [] : (portfolio.products ?? []).filter((product) => product.name.trim())
  const heroActions = [
    items.length ? { goal: 'products', target: 'products', text: 'Explore products' } : null,
    contactActions ? { goal: 'enquiries', target: 'contact', text: 'Make an enquiry' } : null,
    work.length || sample ? { goal: 'work', target: photos.length || sample ? 'work' : 'reels', text: 'Explore the portfolio' } : null,
  ].filter((action) => action !== null).sort((a, b) => Number(b.goal === portfolio.goal) - Number(a.goal === portfolio.goal))
  const heroCopy = headline || heroActions.length ? `<div class="hero-copy">${headline ? `<h1>${headline}</h1>` : ''}
    ${heroActions.length ? `<div class="actions">${heroActions.map(({ target, text }, index) => `<a class="action${index === 0 ? ' primary' : ''}" href="#${target}">${text} ↓</a>`).join('')}</div>` : ''}</div>` : ''
  const gallery = sample ? `<section id="work" class="section"><h2>Selected projects</h2><div class="work sample-work">
    ${sampleProjects.map((item) => `<figure><div class="sample-art ${item.className}" aria-hidden="true">${item.artwork}</div><figcaption><strong>${item.title}</strong><span>${item.detail}</span></figcaption></figure>`).join('')}
    </div></section>` : photos.length ? `<section id="work" class="section"><h2>${labels.work}</h2>${pdfPages.length ? `<div class="pdf-pages">${cards(pdfPages)}</div>` : ''}
    ${otherPhotos.length ? `<div class="work">${cards(otherPhotos)}</div>` : ''}</section>` : ''
  const aboutText = sample ? 'An independent design practice working with small businesses. The studio builds brand identities and websites shaped by the people behind them.' : bio
  const isPdfPortfolio = portfolio.work.some(isPdfArtwork)
  const aboutContent = isPdfPortfolio ? renderPdfAbout(aboutText) : `<p>${escapeHtml(aboutText)}</p>`
  const about = aboutText ? `<section id="about" class="section${isPdfPortfolio ? ' pdf-about' : ''}"><h2>About</h2>${aboutContent}</section>` : ''
  const serviceText = siteTypeFor(portfolio) === 'business' ? portfolio.businessServices?.trim() : ''
  const services = serviceText ? `<section id="services" class="section"><h2>Services</h2><p>${escapeHtml(serviceText)}</p></section>` : ''
  const resume = (Object.keys(resumeSections) as ResumeSection[]).flatMap((key) => {
    const value = portfolio.resume?.[key]?.trim()
    const photos = key === 'projects' ? portfolio.projectPhotos : undefined
    if (!value && !photos?.length) return []
    return [`<section id="${key}" class="section resume-section"><h2>${resumeSections[key]}</h2>
      ${value ? `<p>${escapeHtml(value)}</p>` : ''}${photos?.length ? `<div class="work">${cards(photos)}</div>` : ''}</section>`]
  }).join('')
  const reels = clips.length ? `<section id="reels" class="section"><h2>${labels.motion}</h2><div class="work reels">${cards(clips)}</div></section>` : ''
  const contact = contactActions ? `<section id="contact" class="contact-panel"><h2>${labels.contact}</h2><p>${labels.enquiry}</p>${address ? `<address>${escapeHtml(address)}</address>` : ''}<div class="actions">${contactActions}${instagramMessage}</div></section>` : ''
  const products = items.length ? `<section id="products" class="section"><h2>Products</h2><div class="product-grid product-${portfolio.productLayout ?? 'grid'}">
    ${items.map((product) => {
      const productLink = websiteLink(product.link)
      return `<article>${product.photo ? `<div class="product-image"><img src="${escapeHtml(product.photo.src)}" alt="" loading="lazy"></div>` : ''}
        <div class="product-copy"><div class="product-nameplate"><h3>${escapeHtml(product.name.trim())}</h3>
        ${product.price.trim() ? `<strong>${escapeHtml(productPrice(product))}</strong>` : ''}</div>
        ${product.description.trim() ? `<p>${escapeHtml(product.description.trim())}</p>` : ''}
        ${productLink ? `<a class="action primary" href="${escapeHtml(productLink)}" target="_blank" rel="noopener noreferrer">View product ↗</a>` : ''}</div></article>`
    }).join('')}</div></section>` : ''
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title>
${offline ? '' : `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fontQuery}&amp;display=swap">`}
<style>
:root{--bg:${colors.bg};--panel:${colors.panel};--text:${colors.fg};--accent:${accent};--link:${linkColor};--on-accent:${buttonText};--display:'${display}',${fonts[display]};--body:'${body}',${fonts[body]}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:1rem/1.6 var(--body)}
main{width:min(100% - 2.5rem,68rem);margin:auto}header{padding:1rem 0;border-bottom:1px solid var(--accent);font-weight:650}
.hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.72fr);gap:3rem;align-items:center;padding:clamp(3rem,9vw,7rem) 0}.hero:not(:has(img)){grid-template-columns:1fr}
.hero img{width:100%;max-height:28rem;object-fit:contain}.hero .logo{max-width:15rem;justify-self:center}
h1,h2{font-family:var(--display);font-weight:400;line-height:1.06;margin:0;overflow-wrap:anywhere}h1{font-size:clamp(2.7rem,9vw,6rem)}h2{font-size:clamp(2rem,6vw,3.5rem)}
p{max-width:58ch;white-space:pre-line;overflow-wrap:anywhere}a{color:var(--link);text-underline-offset:.2em}a:focus-visible,video:focus-visible{outline:2px solid var(--link);outline-offset:4px}
section{padding-bottom:3rem}.work{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin-top:1.4rem}
figure{margin:0;background:var(--panel);overflow:hidden}figure :is(img,video){display:block;width:100%;height:auto;aspect-ratio:4/5;object-fit:contain}figure video{aspect-ratio:9/16;max-height:65svh}figcaption{padding:.85rem;overflow-wrap:anywhere}
.nursery .hero{grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center;gap:1.25rem}.nursery .hero .logo{max-width:min(100%,13rem)}.nursery .work{grid-template-columns:1fr}.nursery .work figure{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);align-items:center;border-radius:1rem}
.athlete h1,.athlete h2{text-transform:uppercase;color:var(--link)}.athlete figure{border-top:3px solid var(--accent)}
.studio .work figure:nth-child(even){margin-top:2rem}
@media(max-width:680px){.hero,.work{grid-template-columns:1fr;gap:1.25rem}.studio .work figure:nth-child(even){margin-top:0}.nursery .work figure{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
header,footer{display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;border-bottom:1px solid color-mix(in srgb,var(--text) 25%,transparent)}
header strong{font-family:var(--display);font-size:1.25rem}nav,.actions{display:flex;gap:.75rem 1.15rem;flex-wrap:wrap;align-items:center}
nav a{font-size:.85rem;font-weight:650;text-decoration:none}.hero-art a{display:block}.hero img{display:block}.hero .logo img{max-height:14rem}
.actions{margin-top:1.5rem}.action{display:inline-flex;padding:.65rem .95rem;font-size:.9rem;font-weight:650;text-decoration:none;border:1px solid var(--accent)}
.primary{background:var(--accent);color:var(--on-accent)}.section{padding-block:clamp(2.5rem,6vw,5rem);border-top:1px solid color-mix(in srgb,var(--text) 25%,transparent)}
.frame{background:var(--panel)}figcaption a{display:block;margin-top:.4rem;font-size:.8rem;font-weight:650}
.frame blockquote{margin:0;padding:1.4rem;white-space:pre-wrap;overflow-wrap:anywhere}
.linked-video{display:grid;place-items:center;min-height:8rem;padding:1rem;text-align:center;font-weight:650}
.reels{grid-template-columns:repeat(3,minmax(0,1fr))}.reels .frame :is(img,video){aspect-ratio:9/16;max-height:66svh}
footer{padding:2rem 0;border-top:1px solid color-mix(in srgb,var(--text) 25%,transparent);border-bottom:0}
.categories{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr));gap:1rem;margin-top:1.5rem}.categories a{display:grid;background:var(--panel);text-decoration:none;overflow:hidden}.categories img{width:100%;height:13rem;object-fit:contain}.categories span{padding:1rem;font-weight:700}.nursery .categories a{border-radius:.8rem}.athlete .categories a{border-top:3px solid var(--accent)}
.contact-panel{padding:clamp(1.25rem,5vw,3.5rem);margin-block:1rem 3rem;background:var(--panel);border:1px solid color-mix(in srgb,var(--text) 25%,transparent)}
.contact-panel .action{overflow-wrap:anywhere}.nursery .contact-panel{border-radius:1rem}.studio .contact-panel{text-align:center}.studio .contact-panel p{margin-inline:auto}.studio .contact-panel .actions{justify-content:center}
.studio header strong{font-weight:400}.studio .hero-art{padding:.7rem;border:1px solid var(--accent);background:var(--panel)}
.studio .hero-copy p{font-size:1.15rem}.studio .section h2{text-align:center}.studio .work:not(.reels){gap:clamp(1rem,4vw,3rem)}
.studio figure{background:transparent}.studio figcaption{border-bottom:1px solid color-mix(in srgb,var(--text) 25%,transparent)}
.nursery header strong{font-weight:700}
.nursery .hero-art{grid-row:1;width:auto;max-width:min(100%,29rem)}
.nursery .hero-art img{width:auto;height:auto;max-width:100%;max-height:min(26rem,60svh);border-radius:1rem}
.nursery .hero-art:not(.logo) img{padding:.5rem;background:var(--panel)}
.nursery .hero-art.logo img{max-height:14rem}
.nursery .actions{justify-content:center}.nursery .action{border-radius:999px}
.nursery .work:not(.reels) figure{grid-template-columns:minmax(5rem,10rem) minmax(0,1fr)}
.nursery .work:not(.reels) .frame img{aspect-ratio:1}.nursery .reels{grid-template-columns:repeat(2,minmax(0,1fr))}.nursery .reels figure{display:block}
.athlete .hero-art{padding:.8rem;border:1px solid var(--accent);background:repeating-linear-gradient(135deg,var(--panel) 0 10px,var(--bg) 10px 20px)}
.athlete .hero h1{letter-spacing:.015em}.athlete .action.primary{box-shadow:3px 3px 0 color-mix(in srgb,var(--accent) 55%,var(--bg))}
.athlete .work:not(.reels){grid-template-columns:repeat(3,minmax(0,1fr))}
.gallery main{width:min(100% - 2rem,82rem)}
.gallery .hero{grid-template-columns:1fr;text-align:center;gap:2rem}
.gallery .hero p{margin-inline:auto}.gallery .hero .actions{justify-content:center}
.gallery .hero-art{width:100%;max-width:64rem;margin:auto}.gallery .hero img{max-height:36rem}
.gallery .work:not(.reels){grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(1rem,3vw,2.5rem)}
.gallery figure{background:none}.gallery figcaption{padding-inline:0}
.services .hero{padding-inline:clamp(1rem,5vw,4rem);background:var(--panel);border-radius:1.5rem;margin-block:1.75rem}
.services h1,.services h2{font-weight:700;letter-spacing:-.04em}
.services .action,.services figure{border-radius:.75rem}.services .contact-panel{margin-bottom:2rem}
.services .work:not(.reels) img{aspect-ratio:3/2}
.creator .hero{grid-template-columns:minmax(0,.7fr) minmax(0,1fr)}
.creator .hero-art{grid-column:1;grid-row:1;padding:1rem;border-radius:2rem;background:radial-gradient(ellipse at top left,var(--accent),var(--panel) 75%)}
.creator .hero-copy{grid-column:2}.creator .hero img{max-height:24rem}
.creator h1,.creator h2{letter-spacing:-.045em}.creator figure{border-radius:1.25rem}
.creator .action{border-radius:999px}.creator .reels{gap:clamp(.65rem,2vw,1.5rem)}
@media(max-width:680px){
  header{align-items:baseline}.hero{padding:2.5rem 0}.hero-art{justify-self:center;width:min(100%,24rem)}
  .work.reels,.nursery .work.reels,.athlete .work:not(.reels){grid-template-columns:repeat(2,minmax(0,1fr))}
  .athlete .reels{grid-template-columns:minmax(0,1fr);max-width:min(100%,18rem);margin-inline:auto}
  .gallery .work:not(.reels){grid-template-columns:repeat(2,minmax(0,1fr))}
  .creator .hero{grid-template-columns:1fr}.creator .hero-copy{grid-column:1}.creator .hero-art{grid-row:auto;grid-column:1}
}
.work-fit-cover .work:not(.reels) img{object-fit:cover}
.corners-rounded :is(.work figure,.hero-art,.contact-panel){border-radius:1.25rem;overflow:hidden}
.corners-square :is(.work figure,.hero-art,.contact-panel){border-radius:0}
.nursery.corners-square .hero-art img{border-radius:0}
.work-grid .work:not(.reels){grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr))}
.work-wide .work:not(.reels){grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr))}
.work-wide .work:not(.reels) img{aspect-ratio:3/2}
:is(.work-grid,.work-wide) .work:not(.reels) figure{display:block;margin:0}
.work-list .work:not(.reels){grid-template-columns:1fr}
.work-list .work:not(.reels) figure{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);align-items:center;margin:0}
.work-list .work:not(.reels) img{aspect-ratio:1}
.product-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));align-items:start;gap:1rem;margin-top:1.5rem}
.product-grid article{min-width:0;background:var(--panel);border-radius:1rem;overflow:hidden}
.product-image img{display:block;width:100%;aspect-ratio:1;object-fit:contain}
.product-copy{padding:clamp(1rem,3vw,1.75rem);overflow-wrap:anywhere}
.product-nameplate{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem .85rem}
.product-nameplate>*{min-width:0;display:grid;place-items:center;text-align:center;padding:.45rem .7rem;background:var(--bg);border:1px solid color-mix(in srgb,var(--text) 30%,transparent);border-radius:.55rem}
.product-nameplate>:only-child{grid-column:1/-1}
.product-nameplate strong{color:var(--link);font-variant-numeric:tabular-nums}
.product-copy h3{font:400 clamp(1.35rem,3vw,2.1rem)/1.15 var(--display);margin:0}
.product-lookbook .product-nameplate>*,.product-list .product-nameplate>*{background:var(--panel)}
.corners-square .product-nameplate>*{border-radius:0}
.product-copy .action{display:table;margin-top:.85rem}
.product-spotlight article:first-child{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center}
.product-spotlight article:first-child .product-copy{padding:clamp(1.25rem,5vw,4rem)}
.product-spotlight article:first-child .product-copy:only-child{grid-column:1/-1}
.product-lookbook{grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(1rem,4vw,3rem)}
.product-lookbook article{background:none;border-radius:0;border-bottom:1px solid var(--link)}
.product-lookbook article:nth-child(even){margin-top:2.5rem}.product-lookbook .product-image{background:var(--panel)}
.product-lookbook .product-image img{aspect-ratio:4/5}.product-lookbook .product-copy{padding-inline:0}
.product-list{grid-template-columns:1fr;gap:0}
.product-list article{background:none;border-radius:0;border-bottom:1px solid color-mix(in srgb,var(--text) 25%,transparent);display:flex;align-items:center}
.product-list .product-image{width:clamp(4rem,16vw,8rem);flex:none;background:var(--panel)}
.corners-square .product-grid article{border-radius:0}
@media(max-width:560px){.product-spotlight article:first-child,.product-lookbook{grid-template-columns:1fr}.product-lookbook article:nth-child(even){margin-top:0}}
@media(max-width:520px){
  main,.gallery main{width:calc(100% - 1.5rem)}
  header strong,footer strong,address,.action,.linked-video{min-width:0;max-width:100%;overflow-wrap:anywhere}
  nav a,.action{min-height:44px;align-items:center}
  nav a{display:inline-flex}
  .product-copy .action{display:inline-flex}
  .actions{gap:.5rem}
  .contact-panel{padding-inline:.85rem}
}
.pdf-pages{display:grid;grid-template-columns:minmax(0,1fr);gap:clamp(.375rem,1vw,.75rem);margin:clamp(1rem,3vw,2rem) auto 0;max-width:64rem}
.pdf-pages > figure{display:block;margin:0;background:none;border:0;border-radius:0;overflow:visible}
.pdf-pages img{display:block;width:100%;height:auto;aspect-ratio:auto;border-radius:clamp(.35rem,1vw,.75rem)}
.pdf-pages figcaption{padding:.55rem 0 0;border:0;text-align:center}
.pdf-about{text-align:center}
.pdf-about > p{max-width:62ch;margin:1.25rem auto 0;font-size:clamp(1rem,2vw,1.18rem)}
.about-notes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem;margin:clamp(1.25rem,4vw,2.5rem) auto 0;max-width:64rem;text-align:start}
.about-notes > div{padding:clamp(.9rem,2.4vw,1.5rem);background:color-mix(in srgb,var(--panel) 55%,var(--bg));border-radius:.75rem;overflow-wrap:anywhere}
.about-notes dt{font-weight:700}.about-notes dd{margin:.35rem 0 0}
@media(max-width:600px){.about-notes{grid-template-columns:minmax(0,1fr)}}
${sample ? `
.sample-preview{color:color-mix(in srgb,var(--text) 82%,var(--bg))}
.sample-preview .hero{padding-block:clamp(2rem,6vw,4.5rem)}
.sample-preview h1{font-size:clamp(1.9rem,5.5vw,3.6rem);max-width:19ch;text-wrap:balance}
.sample-preview .section{padding-block:clamp(1.4rem,4vw,3rem)}
.sample-preview .section h2{font-size:clamp(1.55rem,3.7vw,2.65rem);text-align:start}
.sample-preview .work.sample-work{grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(.65rem,2vw,1.1rem)}
.sample-preview .sample-work figure{display:block;margin:0;background:color-mix(in srgb,var(--panel) 60%,var(--bg));border-radius:.65rem;border:1px solid var(--panel)}
.sample-art{aspect-ratio:4/3;display:grid;place-items:center;text-align:center;font:600 clamp(.7rem,2.8vw,1.55rem)/1 var(--display);letter-spacing:.04em}
.sample-art.coffee{background:radial-gradient(circle at center,#f2c68a 0 34%,transparent 35%),#e5a780;color:#532823}
.sample-art.ceramics{background:radial-gradient(ellipse at 50% 77%,#9caa92 0 25%,transparent 26%),#dce4d7;color:#2d493c}
.sample-art.hotel{background:linear-gradient(148deg,#e4d8eb 0 53%,#c4add7 53% 64%,#ac91c3 64%);color:#382447}
.sample-work figcaption span{display:block;margin-top:.25rem;font-size:.83rem}
@media(max-width:550px){.sample-preview .work.sample-work{grid-template-columns:1fr}.sample-art{aspect-ratio:2/1}}
` : ''}
.back-to-top{display:flex;justify-content:flex-end;padding:1rem 0 1.5rem}
.back-to-top .action{display:inline-flex;align-items:center;gap:.5rem;min-height:44px}
</style></head><body class="${classes}"><main id="top" tabindex="-1">
<header><strong>${name}</strong><nav aria-label="Portfolio navigation">${about ? '<a href="#about">About</a>' : ''}${products ? '<a href="#products">Products</a>' : ''}${services ? '<a href="#services">Services</a>' : ''}${focus ? '<a href="#focus">Explore</a>' : ''}${photos.length || sample ? '<a href="#work">Work</a>' : ''}${clips.length ? '<a href="#reels">Reels</a>' : ''}${contactActions ? '<a href="#contact">Contact</a>' : ''}</nav></header>
${heroCopy || heroVisual ? `<section class="hero">${heroCopy}${heroVisual}</section>` : ''}
${about}
${portfolio.goal === 'work' ? '' : products}
${services}
${focus}
${portfolio.design === 'athlete' || portfolio.design === 'creator' ? reels + gallery : gallery + reels}
${portfolio.goal === 'work' ? products : ''}
${resume}
${contact}
${link ? `<footer><strong>${name}</strong><nav aria-label="Profile links">${!contact ? instagramMessage : ''}${profileLink}</nav></footer>` : ''}
<div class="back-to-top"><a class="action" href="#top">Back to top <span aria-hidden="true">↑</span></a></div>
</main><script>${portfolioScript}</script></body></html>`
}
