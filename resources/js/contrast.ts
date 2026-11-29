// Approximate WCAG 2.x contrast helpers for Pixora text elements.
// Results are estimates for the solid colour behind text. Gradients, patterns,
// images and overlapping layers are not evaluated, so the UI must label them as approximate.

export type ContrastLevel = 'pass-aa' | 'pass-aa-large' | 'fail'

export function parseHexColor(value: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim())
  if (!m) return null
  let hex = m[1].toLowerCase()
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('')
  return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
}

function channel(v: number): number {
  const s = v / 255
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}

export function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map(channel)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// Returns a ratio between 1 and 21. Unparseable colours return null.
export function contrastRatioRaw(foreground: string, background: string): number | null {
  const a = parseHexColor(foreground)
  const b = parseHexColor(background)
  if (!a || !b) return null
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const hi = Math.max(la, lb)
  const lo = Math.min(la, lb)
  return (hi + 0.05) / (lo + 0.05)
}

export function contrastRatio(foreground: string, background: string): number | null {
  const ratio = contrastRatioRaw(foreground, background)
  return ratio === null ? null : Math.round(ratio * 100) / 100
}

// Text is "large" when it is at least 24px, or 18.66px and bold (weight >= 700).
export function isLargeText(sizePx: number, weight = 400): boolean {
  return sizePx >= 24 || (sizePx >= 18.66 && weight >= 700)
}

export function classify(ratio: number, large: boolean): ContrastLevel {
  if (ratio >= (large ? 3 : 4.5)) return large ? 'pass-aa-large' : 'pass-aa'
  return 'fail'
}

// Suggest the higher-contrast of black or white against a background colour.
export function readableTextColor(background: string): string | null {
  const bg = parseHexColor(background)
  if (!bg) return null
  const onWhite = contrastRatio('#ffffff', background) ?? 1
  const onBlack = contrastRatio('#000000', background) ?? 1
  return onWhite >= onBlack ? '#ffffff' : '#000000'
}

export type ContrastReport = {
  ratio: number | null
  level: ContrastLevel | null
  approximate: boolean
  suggestion: string | null
}

// Build a report for a text fill against the page background.
// approximate is true when the background is a gradient or patterned page.
export function contrastReport(
  textFill: string,
  pageBg: string,
  opts: { size: number; weight?: number; gradient?: boolean; pattern?: boolean } = { size: 16 }
): ContrastReport {
  const ratio = contrastRatio(textFill, pageBg)
  if (ratio === null) return { ratio: null, level: null, approximate: false, suggestion: null }
  const level = classify(ratio, isLargeText(opts.size, opts.weight ?? 400))
  const approximate = !!(opts.gradient || opts.pattern)
  const suggestion = level === 'fail' ? readableTextColor(pageBg) : null
  return { ratio, level, approximate, suggestion }
}
