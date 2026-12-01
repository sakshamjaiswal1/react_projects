import { FileText, ImagePlus } from 'lucide-react'
import { useId, useState } from 'react'

export const imageTypes = 'image/jpeg,image/png,image/webp'
export const videoTypes = 'video/mp4,video/webm'

export default function UploadBox({ label, onFiles, disabled, multiple = false, videos = false, pdf = false }: {
  label: string
  onFiles: (files: File[]) => void
  disabled: boolean
  multiple?: boolean
  videos?: boolean
  pdf?: boolean
}) {
  const helpId = useId()
  const [dragOver, setDragOver] = useState(false)
  const formats = pdf ? 'PDF up to 10 MB.' : 'JPG, PNG, or WebP up to 5 MB.' + (videos ? ' MP4 or WebM up to 20 MB.' : '')
  const help = 'Browse for files or drop them here. ' + formats
  const receive = (files: FileList | null) => {
    if (disabled || !files?.length) return
    onFiles(Array.from(files).slice(0, multiple ? undefined : 1))
  }
  return <label className="upload-box" data-drag-over={dragOver && !disabled} title={help} onDragOver={(event) => {
    if (disabled || !event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setDragOver(true)
  }} onDragLeave={(event) => {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragOver(false)
  }} onDrop={(event) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setDragOver(false)
    receive(event.dataTransfer.files)
  }}>
    <input className="sr-only" type="file" aria-label={label} aria-describedby={helpId} multiple={multiple} disabled={disabled}
      accept={pdf ? '.pdf,application/pdf' : videos ? imageTypes + ',' + videoTypes : imageTypes} onChange={(event) => {
        receive(event.target.files)
        event.target.value = ''
      }} />
    {pdf ? <FileText size={16} aria-hidden="true" /> : <ImagePlus size={16} aria-hidden="true" />}
    <span>{label}</span><span id={helpId} className="sr-only">{help}</span>
  </label>
}
