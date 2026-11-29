import { contrastRatio, isLargeText, readableTextColor } from './contrast'
import { type Design, type Element, type Page } from './design'

export type ColorTheme = {
  id: string
  label: string
  bg: string
  surface: string
  accent: string
  accentAlt: string
  ink: string
  muted: string
}

export const COLOR_THEMES: ColorTheme[] = [
  {
    id: 'midnight-slate',
    label: 'Midnight Slate',
    bg: '#141b2d',
    surface: '#24314f',
    accent: '#ff9e7d',
    accentAlt: '#82b1ff',
    ink: '#f8fafc',
    muted: '#cbd5e1',
  },
  {
    id: 'editorial-cream',
    label: 'Editorial Cream',
    bg: '#f7f2e8',
    surface: '#e8decb',
    accent: '#c85a3b',
    accentAlt: '#3b6b5c',
    ink: '#221f1d',
    muted: '#524b45',
  },
  {
    id: 'forest-canopy',
    label: 'Forest Canopy',
    bg: '#1c2d24',
    surface: '#2b4437',
    accent: '#e8b878',
    accentAlt: '#95c7a8',
    ink: '#f4f7f2',
    muted: '#c5d4cb',
  },
  {
    id: 'studio-plum',
    label: 'Studio Plum',
    bg: '#241b35',
    surface: '#382a52',
    accent: '#f4a27e',
    accentAlt: '#b79ef5',
    ink: '#faf7ff',
    muted: '#d6cde8',
  },
  {
    id: 'terracotta-sun',
    label: 'Terracotta Sun',
    bg: '#f6e7d8',
    surface: '#ebd0b7',
    accent: '#a94038',
    accentAlt: '#d67e45',
    ink: '#3f1e19',
    muted: '#693c33',
  },
  {
    id: 'coastal-mist',
    label: 'Coastal Mist',
    bg: '#eaf3f6',
    surface: '#cfe3ea',
    accent: '#d9654c',
    accentAlt: '#3b7c91',
    ink: '#12303b',
    muted: '#385864',
  },
]

export function themeById(id: string): ColorTheme | undefined {
  return COLOR_THEMES.find(t => t.id === id)
}

function normalizeHex(value?: string): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim())
    ? value.trim().toLowerCase()
    : ''
}

function ensureReadableInk(preferred: string, bg: string, el: Element): string {
  const minRatio = isLargeText(el.size ?? 16, el.weight ?? 400) ? 3 : 4.5
  const ratio = contrastRatio(preferred, bg)
  if (ratio !== null && ratio >= minRatio) return preferred
  return readableTextColor(bg) ?? preferred
}

function isDividerOrFrame(el: Element): boolean {
  if (el.type !== 'rect' && el.type !== 'ellipse') return false
  return el.w <= 12 || el.h <= 12
}

function isCutoutShape(el: Element, oldBg: string): boolean {
  if (el.type !== 'rect' && el.type !== 'ellipse') return false
  return oldBg !== '' && normalizeHex(el.fill) === oldBg
}

function underlyingColorForText(el: Element, page: Page): string {
  const cx = el.x + el.w / 2
  const cy = el.y + el.h / 2
  let backdrop = page.bg
  for (const item of page.elements) {
    if (item.id === el.id) break
    if (item.type !== 'rect' && item.type !== 'ellipse') continue
    if ((item.opacity ?? 1) < 0.5) continue
    if (cx >= item.x && cx <= item.x + item.w && cy >= item.y && cy <= item.y + item.h) {
      if (normalizeHex(item.fill)) backdrop = item.fill
    }
  }
  return backdrop
}

/**
 * Apply a curated color theme to a single page.
 * Unlocked text, shape, and sticker layers are recolored coherently while
 * preserving hierarchy (headlines vs secondary copy, primary surfaces vs accents,
 * background cutouts, and thin dividers). Locked and image layers stay untouched.
 */
export function applyThemeToPage(
  page: Page,
  theme: ColorTheme,
  canvasWidth = 1080,
  canvasHeight = 1080,
): void {
  const oldBg = normalizeHex(page.bg)
  const canvasArea = Math.max(1, canvasWidth * canvasHeight)

  page.bg = theme.bg
  page.gradient = false
  delete page.bg2

  if (page.pattern && page.pattern !== 'none') {
    page.patternColor = theme.muted
  }

  // Group unlocked non-cutout, non-divider shapes by original fill in layer order.
  // Large backdrop cards (>= 25% of canvas) receive `surface`; smaller accent shapes cycle surface/accent/accentAlt.
  const shapeSlots = new Map<string, string>()
  const accentCycle = [theme.surface, theme.accent, theme.accentAlt]
  let cycleIdx = 0
  for (const el of page.elements) {
    if (el.locked) continue
    if (el.type !== 'rect' && el.type !== 'ellipse') continue
    if (isCutoutShape(el, oldBg) || isDividerOrFrame(el)) continue
    const key = normalizeHex(el.fill) || el.fill
    if (!shapeSlots.has(key)) {
      const areaRatio = (el.w * el.h) / canvasArea
      if (areaRatio >= 0.25 && cycleIdx === 0) {
        shapeSlots.set(key, theme.surface)
        cycleIdx = 1
      } else {
        shapeSlots.set(key, accentCycle[cycleIdx % accentCycle.length])
        cycleIdx++
      }
    }
  }

  // First pass: shapes and stickers so text contrast can inspect updated underlying surfaces
  for (const el of page.elements) {
    if (el.locked || el.type === 'image' || el.type === 'text') continue
    if (el.type === 'sticker') {
      const ratio = contrastRatio(theme.accent, theme.bg) ?? 1
      el.fill = ratio >= 2 ? theme.accent : theme.ink
    } else if (el.type === 'rect' || el.type === 'ellipse') {
      if (isCutoutShape(el, oldBg)) {
        el.fill = theme.bg
      } else if (isDividerOrFrame(el)) {
        el.fill = theme.ink
      } else {
        const key = normalizeHex(el.fill) || el.fill
        el.fill = shapeSlots.get(key) ?? theme.surface
      }
      if (typeof el.strokeWidth === 'number' && el.strokeWidth > 0) {
        el.strokeColor = theme.ink
      }
    }
    if (el.shadow) {
      el.shadowColor = '#0f172a'
    }
  }

  // Second pass: text elements, guaranteeing contrast against both underlying card and page bg
  for (const el of page.elements) {
    if (el.locked || el.type !== 'text') continue
    const isHeadline = (el.size ?? 16) >= 48 || (el.weight ?? 400) >= 700
    const preferred = isHeadline ? theme.ink : theme.muted
    const under = underlyingColorForText(el, page)
    let chosen = ensureReadableInk(preferred, under, el)
    // Also ensure at least 3:1 against page.bg so partial overlaps stay legible
    if ((contrastRatio(chosen, theme.bg) ?? 0) < 3) {
      chosen = ensureReadableInk(theme.ink, theme.bg, el)
    }
    el.fill = chosen
    if (el.shadow) {
      el.shadowColor = '#0f172a'
    }
  }
}

export function applyThemeToDesign(design: Design, theme: ColorTheme): void {
  for (const page of design.pages) {
    applyThemeToPage(page, theme, design.width, design.height)
  }
}
