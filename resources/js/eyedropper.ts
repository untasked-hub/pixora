import type {Element} from './design'

/** The eyedropper applies a sampled colour to whatever colour a layer actually shows. */
export type EyedropperTarget = 'fill'

/** Normalise any CSS colour to a lowercase #rrggbb hex, or null when it cannot be read. */
export function toHexColor(value: string | null | undefined): string | null {
  if (!value) return null
  const v = value.trim().toLowerCase()
  const named: Record<string, string> = {black: '#000000', white: '#ffffff', transparent: '#00000000'}
  const raw = named[v] ?? v
  let m = raw.match(/^#([0-9a-f]{3,4})$/)
  if (m) {
    const h = m[1]
    return '#' + h.split('').map(c => c + c).join('').slice(0, 6)
  }
  m = raw.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/)
  if (m) return '#' + m[1]
  m = raw.match(/^rgba?\(\s*(\d{1,3})\D+(\d{1,3})\D+(\d{1,3})(?:\D+[\d.]+)?\s*\)$/)
  if (m) {
    const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])]
    if ([r, g, b].every(n => n >= 0 && n <= 255)) {
      return '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('')
    }
  }
  return null
}

/** Sample the pixel under a client point from already-rasterised canvas data. */
export function pixelToHex(data: Uint8ClampedArray, offset: number): string | null {
  if (offset < 0 || offset + 2 >= data.length) return null
  const [r, g, b] = [data[offset], data[offset + 1], data[offset + 2]]
  return '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('')
}

/** Convert a pointer position over the rendered artboard into design-space coordinates. */
export function designPoint(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }, designWidth: number, designHeight: number): { x: number; y: number } | null {
  if (rect.width <= 0 || rect.height <= 0) return null
  const px = (clientX - rect.left) * (designWidth / rect.width)
  const py = (clientY - rect.top) * (designHeight / rect.height)
  if (px < 0 || py < 0 || px >= designWidth || py >= designHeight) return null
  return { x: px, y: py }
}

/**
 * Apply a sampled colour to a layer. Images have no fill of their own, so they are
 * never recoloured (the same rule copy/paste style follows). Locked layers are left alone.
 * Returns true when a colour was applied.
 */
export function applyEyedropperColor(element: Element, hex: string): boolean {
  const color = toHexColor(hex)
  if (!color || element.locked || element.type === 'image') return false
  element.fill = color
  return true
}

export function eyedropperTargetFor(element: Element): EyedropperTarget | null {
  if (element.type === 'image' || element.locked) return null
  return 'fill'
}
