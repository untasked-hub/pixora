import { exportSpec, type ExportFormat, type ExportScale } from './design'

export type PublishFormat = ExportFormat | 'pdf'
export const formatHints: Record<PublishFormat, string> = {
  png: 'Lossless + transparency',
  jpeg: 'Smaller photo file',
  webp: 'Modern web format',
  svg: 'Editable vector',
  pdf: 'Print-ready document',
}

export function publishSpec(format: PublishFormat, quality = 90, scale: ExportScale = 1) {
  if (format === 'pdf') return { label: 'PDF', ext: 'pdf', scale, lossy: false, vector: false, transparent: false }
  return { ...exportSpec(format, Math.max(60, quality), scale), transparent: format !== 'jpeg' }
}

export function exportFilename(value: string): string {
  return value.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 80).replace(/-+$/, '') || 'pixora-design'
}

export function parsePageRange(value: string, total: number): number[] {
  const pages = new Set<number>()
  for (const part of value.split(',')) {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part.trim())
    if (!match) throw new Error('Enter page numbers or ranges such as 1-2,4.')
    const first = Number(match[1])
    const last = Number(match[2] ?? match[1])
    if (first < 1 || first > last || last > total) throw new Error(`Enter ascending ranges between 1 and ${total}.`)
    for (let page = first; page <= last; page++) pages.add(page - 1)
  }
  return [...pages].sort((a, b) => a - b)
}
