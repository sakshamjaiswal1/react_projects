import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { getCountries, getCountryCallingCode } from 'libphonenumber-js/max'
import type { CountryCode } from 'libphonenumber-js'

const flags = import.meta.glob('/node_modules/flag-icons/flags/4x3/*.svg', {
  eager: true,
  import: 'default',
  query: '?url&no-inline',
}) as Record<string, string>

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })
const searchable = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const flagAliases: Partial<Record<CountryCode, string>> = { AC: 'sh-ac', TA: 'sh-ta' }
const countries = getCountries().map((country) => ({
  country,
  name: regionNames.of(country) ?? country,
  code: getCountryCallingCode(country),
  flag: flags['/node_modules/flag-icons/flags/4x3/' + (flagAliases[country] ?? country.toLowerCase()) + '.svg'],
})).sort((first, second) => first.name.localeCompare(second.name, 'en'))

export default function CountryCodePicker({ value, onChange }: { value: CountryCode; onChange: (country: CountryCode) => void }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const selected = countries.findIndex((item) => item.country === value)
  const query = searchable(search.trim())
  const visible = countries.filter(({ country, name, code }) => searchable(name).includes(query)
    || country.toLowerCase() === query || (query && ('+' + code).includes(query)))

  function showPicker() {
    setSearch('')
    setOpen(true)
  }

  function focusOption(index: number) {
    const option = list.current?.children[index] as HTMLButtonElement | undefined
    if (!option || !list.current) return
    option.focus({ preventScroll: true })
    const top = option.offsetTop
    const bottom = top + option.offsetHeight
    if (top < list.current.scrollTop) list.current.scrollTop = top
    else if (bottom > list.current.scrollTop + list.current.clientHeight) list.current.scrollTop = bottom - list.current.clientHeight
  }

  useEffect(() => {
    if (!open) return
    searchInput.current?.focus({ preventScroll: true })
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
      trigger.current?.focus()
    } else if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      showPicker()
    } else if (open && visible.length && (
      event.key === 'ArrowDown' || event.key === 'ArrowUp'
      || (event.target !== searchInput.current && ['Home', 'End'].includes(event.key))
    )) {
      const current = list.current ? Array.from(list.current.children).indexOf(event.target as Element) : -1
      if (current === 0 && event.key === 'ArrowUp') {
        event.preventDefault()
        searchInput.current?.focus()
        return
      }
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? visible.length - 1
        : current < 0 ? (event.key === 'ArrowUp' ? visible.length - 1 : 0)
          : current + (event.key === 'ArrowUp' ? -1 : 1)
      event.preventDefault()
      focusOption(Math.max(0, Math.min(visible.length - 1, next)))
    }
  }

  return <div className="country-picker" ref={root} onKeyDown={handleKeys} onBlur={(event) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
  }}>
    <button type="button" ref={trigger} className="country-trigger"
      aria-label={'Country calling code, ' + countries[selected]?.name + ', +' + getCountryCallingCode(value)}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? 'country-calling-codes' : undefined}
      onClick={() => open ? setOpen(false) : showPicker()}>+{getCountryCallingCode(value)}</button>
    {open && <div className="country-popover">
      <input ref={searchInput} type="search" aria-label="Search countries or dial codes" placeholder="Search countries or dial codes"
        autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div id="country-calling-codes" role="listbox" aria-label="Country calling codes" className="country-list" ref={list}>
      {visible.map(({ country, name, code, flag }) => <button key={country} type="button" role="option" tabIndex={-1}
        aria-selected={country === value} onClick={() => {
          onChange(country)
          setOpen(false)
          trigger.current?.focus()
        }}>
        {flag ? <img src={flag} alt="" width="20" height="15" loading="lazy" /> : <span aria-hidden="true" />}
        <span>{name}</span><span>+{code}</span>
      </button>)}
      </div>
      {!visible.length && <p className="country-empty" role="status">No matching countries.</p>}
    </div>}
  </div>
}
