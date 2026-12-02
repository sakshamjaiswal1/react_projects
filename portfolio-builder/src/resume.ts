import { contactEmail, parseContactPhone } from './portfolio'
import type { Media, ResumeSection } from './portfolio'

export type PdfDraft = {
  name: string; headline: string; bio: string; email: string; phone: string; address: string; link: string
  resume: Partial<Record<ResumeSection, string>>
  work: Media[]
}

const headings: Record<string, ResumeSection | 'bio' | 'contact'> = {
  skills: 'skills', 'technical skills': 'skills', competencies: 'skills', tools: 'skills',
  experience: 'experience', 'work experience': 'experience', employment: 'experience', 'professional experience': 'experience',
  education: 'education', qualifications: 'education', 'academic background': 'education',
  projects: 'projects', 'selected projects': 'projects', 'selected work': 'projects', portfolio: 'projects',
  about: 'bio', 'about me': 'bio', bio: 'bio', profile: 'bio', summary: 'bio', 'professional summary': 'bio', objective: 'bio',
  contact: 'contact', 'contact details': 'contact', 'contact information': 'contact',
}

export function extractResume(text: string, work: Media[]): PdfDraft {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const grouped: Partial<Record<ResumeSection | 'bio' | 'contact', string[]>> = {}
  const contactLines: string[] = []
  let current: keyof typeof grouped | undefined
  for (const line of lines) {
    const [head, ...remaining] = line.split(':')
    const section = headings[head.toLowerCase().trim()]
    if (section) {
      current = section
      const first = remaining.join(':').trim()
      if (first) (grouped[current] ??= []).push(first)
    } else if (current) {
      (grouped[current] ??= []).push(line)
    }
    if (current === 'contact' || !current || /^(?:email|phone|mobile|tel|address|location|website)\s*:/i.test(line)) contactLines.push(line)
  }

  const name = (lines.map((line) => /^(?:name|website title|portfolio title)\s*:\s*(.+)$/i.exec(line)?.[1]).find(Boolean) ?? '').slice(0, 100)
  const headline = (lines.map((line) => /^(?:heading|headline|title|role)\s*:\s*(.+)$/i.exec(line)?.[1]).find(Boolean) ?? '').slice(0, 140)
  const contact = contactLines.join('\n')
  const email = contactEmail(text.match(/[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0] ?? '')
  const phone = [...contact.matchAll(/(?:\+\d{1,3}[ .-]?)?(?:\(?\d[\d ().-]{6,}\d)/g)]
    .map((match) => parseContactPhone(match[0])?.number).find(Boolean) ?? ''
  const address = contactLines.find((line) => /^(?:address|location)\s*:/i.test(line))?.replace(/^(?:address|location)\s*:\s*/i, '').slice(0, 180) ?? ''
  const link = contact.match(/https?:\/\/[^\s<>"']+|(?:www\.|linkedin\.com\/in\/)[^\s<>"']+/i)?.[0]?.replace(/[),.;]+$/, '') ?? ''
  const resume: PdfDraft['resume'] = {}
  for (const section of ['skills', 'experience', 'education', 'projects'] as const) {
    if (grouped[section]?.length) resume[section] = grouped[section].join('\n').slice(0, 6000)
  }
  return { name, headline, bio: grouped.bio?.join('\n').slice(0, 1200) ?? '', email, phone, address, link, resume, work }
}
