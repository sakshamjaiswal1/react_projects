import type { Dispatch, SetStateAction } from 'react'
import { fonts } from './portfolio'
import type { Portfolio } from './portfolio'

export default function TextFormat({ field, label, portfolio, setPortfolio }: {
  field: string
  label: string
  portfolio: Portfolio
  setPortfolio: Dispatch<SetStateAction<Portfolio>>
}) {
  const style = portfolio.textStyles?.[field] ?? {}
  function update(changes: typeof style) {
    setPortfolio((current) => ({
      ...current,
      textStyles: { ...current.textStyles, [field]: { ...current.textStyles?.[field], ...changes } },
    }))
  }
  return <details className="text-format">
    <summary aria-label={'Format ' + label}>Text style</summary>
    <div className="text-format-options">
      <label>Font<select value={style.font ?? ''} onChange={(event) => update({ font: event.target.value })}>
        <option value="">Theme default</option>
        {Object.keys(fonts).map((font) => <option key={font}>{font}</option>)}
      </select></label>
      <label>Size<select value={style.size ?? ''} onChange={(event) => update({ size: Number(event.target.value) || undefined })}>
        <option value="">Theme default</option>
        {[10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 84, 96, 120].map((size) =>
          <option key={size} value={size}>{size} px</option>)}
      </select></label>
      <div className="text-format-toggles" role="group" aria-label={label + ' emphasis'}>
        {([['bold', 'Bold'], ['italic', 'Italic'], ['underline', 'Underline']] as const).map(([key, name]) =>
          <button key={key} type="button" aria-pressed={Boolean(style[key])} onClick={() => update({ [key]: !style[key] })}>{name}</button>)}
      </div>
    </div>
  </details>
}
