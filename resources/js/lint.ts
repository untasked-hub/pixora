import { fitTextSize, wrapTextLines, type Design, type Element } from './design'
import { contrastRatioRaw } from './contrast'

type Fix = { op: 'move_element'; x: number; y: number } |
  { op: 'resize_element'; width: number; height: number } |
  { op: 'set_text_color'; color: string }

export type LintFix = Fix & { element_id: string }

export type LintIssue = {
  code: 'low_contrast' | 'text_clipped' | 'out_of_bounds' | 'safe_margin'
  severity: 'error' | 'warning'
  page_id: string
  page_index: number
  element_id: string
  message: string
  metrics: Record<string, number | string>
  suggested_fix: LintFix
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0

function covers(shape: Element, x: number, y: number): boolean {
  if (shape.visible === false || shape.opacity !== 1 || !['rect', 'ellipse'].includes(shape.type)) return false
  const angle = shape.rotation * Math.PI / 180
  const dx = x - shape.x - shape.w / 2, dy = y - shape.y - shape.h / 2
  const u = Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle))
  const v = Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle))
  const a = shape.w / 2, b = shape.h / 2
  if (shape.type === 'ellipse') return (u / a) ** 2 + (v / b) ** 2 <= 1
  const r = Math.min(shape.radius ?? 0, a, b)
  return u <= a && v <= b && Math.max(0, u - a + r) ** 2 + Math.max(0, v - b + r) ** 2 <= r ** 2
}

export function lintDesign(design: Design, pageIndex?: number): LintIssue[] {
  const issues: LintIssue[] = []
  const { width, height } = design
  const margin = clamp(Math.round(Math.min(width, height) * 0.04), 16, 48)
  design.pages.forEach((page, index) => {
    if (pageIndex !== undefined && pageIndex !== index) return
    page.elements.forEach((element, layer) => {
      if (element.visible === false) return
      const { id, x, y, w, h } = element
      const add = (code: LintIssue['code'], severity: LintIssue['severity'], message: string,
        metrics: LintIssue['metrics'], fix: Fix) => {
        issues.push({ code, severity, page_id: page.id, page_index: index, element_id: id, message,
          metrics, suggested_fix: { ...fix, element_id: id } })
      }
      const outside = x < -0.5 || y < -0.5 || x + w > width + 0.5 || y + h > height + 0.5
      if (outside) {
        add('out_of_bounds', 'error', 'Layer extends beyond the canvas.', { x, y, width: w, height: h },
          w > width || h > height ? { op: 'resize_element', width: Math.min(w, width), height: Math.min(h, height) } :
            { op: 'move_element', x: clamp(x, 0, width - w), y: clamp(y, 0, height - h) })
      }
      if (element.type !== 'text') return
      let background = page.bg
      for (let i = layer - 1; i >= 0; i--) {
        const shape = page.elements[i]
        if (covers(shape, x + w / 2, y + h / 2)) { background = shape.fill; break }
      }
      const ratio = contrastRatioRaw(element.fill, background) ?? 1
      const size = fitTextSize(element)
      const threshold = size >= 24 || (size >= 18.67 && (element.weight ?? 400) >= 700) ? 3 : 4.5
      if (ratio < threshold) {
        const white = contrastRatioRaw('#ffffff', background) ?? 1
        const dark = contrastRatioRaw('#0f172a', background) ?? 1
        add('low_contrast', ratio < 3 ? 'error' : 'warning', 'Text contrast is below the WCAG AA threshold.',
          { ratio: Math.round(ratio * 100) / 100, threshold, background },
          { op: 'set_text_color', color: dark >= white ? '#0f172a' : '#ffffff' })
      }
      const lines = wrapTextLines(element, size).length
      const required = size + (lines - 1) * size * (element.lineHeight ?? 1.2)
      if (required > h + 2) {
        const requiredHeight = Math.ceil(required)
        add('text_clipped', 'warning', 'Wrapped text is taller than its layer.', { lines, required_height: requiredHeight },
          { op: 'resize_element', width: w, height: Math.min(requiredHeight, Math.max(1, height - Math.max(0, y))) })
      }
      if (!outside && (x < margin || y < margin || x + w > width - margin || y + h > height - margin)) {
        const inset = (value: number, available: number) => clamp(value, Math.min(margin, available / 2), Math.max(available - margin, available / 2))
        add('safe_margin', 'warning', 'Text is close to the canvas edge.', { margin },
          { op: 'move_element', x: inset(x, width - w), y: inset(y, height - h) })
      }
    })
  })
  return issues.sort((a, b) => a.page_index - b.page_index || compare(a.severity, b.severity) ||
    compare(a.element_id, b.element_id) || compare(a.code, b.code))
}
