import { svg, type Design, type Page } from './design.ts'

export function buildExportSvg(design: Design, page: Page, images: Record<string, string> = {}, transparent = false): string {
  return svg(design, page, images, { export: true, transparent })
}

export const GOOGLE_FONT_FAMILIES = [
  'DM Sans',
  'Inter',
  'JetBrains Mono',
  'Lora',
  'Playfair Display',
  'Space Grotesk',
] as const

const GOOGLE_FONT_SET = new Set<string>(GOOGLE_FONT_FAMILIES)
const fontCssCache = new Map<string, string>()
const imageDataUrlCache = new Map<string, string>()

/**
 * Collect unique Google Font families used by text elements on a page.
 */
export function collectDesignFonts(page: Page): string[] {
  const seen = new Set<string>()
  for (const el of page.elements) {
    if (el.visible !== false && el.type === 'text' && el.font && GOOGLE_FONT_SET.has(el.font)) {
      seen.add(el.font)
    }
  }
  return Array.from(seen).sort()
}

/**
 * Inject a <defs><style> block containing @font-face rules directly after the opening <svg ...> tag.
 */
export function embedFontsInSvg(svgMarkup: string, fontCss: string): string {
  const trimmed = fontCss.trim()
  if (!trimmed) return svgMarkup
  const idx = svgMarkup.indexOf('>')
  if (idx === -1) return svgMarkup
  const safeCss = trimmed.replaceAll(']]>', ']]]]><![CDATA[>')
  const styleBlock = `<defs><style type="text/css"><![CDATA[${safeCss}]]></style></defs>`
  return svgMarkup.slice(0, idx + 1) + styleBlock + svgMarkup.slice(idx + 1)
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error || new Error('Failed to read blob'))
    reader.readAsDataURL(blob)
  })
}

/**
 * Fetch Google Fonts CSS and inline referenced WOFF2 binaries as base64 data URIs
 * so standalone SVG-to-Canvas rasterization renders the exact same typeface as the live page.
 */
export async function buildEmbeddedFontCss(fonts: string[]): Promise<string> {
  const unique = Array.from(new Set(fonts.filter((f) => GOOGLE_FONT_SET.has(f)))).sort()
  if (!unique.length) return ''

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 1500)),
      ])
    } catch {
      // ignore font readiness errors
    }
  }

  const cacheKey = unique.join('|')
  const cached = fontCssCache.get(cacheKey)
  if (cached !== undefined) return cached

  if (typeof fetch !== 'function') return ''

  try {
    const query = unique
      .map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;700`)
      .join('&')
    const cssRes = await fetch(`https://fonts.googleapis.com/css2?${query}&display=swap`)
    if (!cssRes.ok) return ''
    const rawCss = await cssRes.text()

    const urls = Array.from(new Set(Array.from(rawCss.matchAll(/url\((https?:\/\/[^)]+)\)/g), (m) => m[1])))
    const replacements = new Map<string, string>()

    await Promise.all(
      urls.map(async (url) => {
        try {
          const r = await fetch(url)
          if (!r.ok) return
          const blob = await r.blob()
          const dataUrl = await blobToDataUrl(blob)
          if (dataUrl) replacements.set(url, dataUrl)
        } catch {
          // keep fallback if a single font subset fails
        }
      })
    )

    let inlined = rawCss
    for (const [url, dataUrl] of replacements.entries()) {
      inlined = inlined.split(url).join(dataUrl)
    }
    fontCssCache.set(cacheKey, inlined)
    return inlined
  } catch {
    return ''
  }
}

/**
 * Convert any non-data-URI image sources referenced on the page into inline data URIs.
 * Browsers refuse external <image href="..."> inside an SVG drawn onto a 2D canvas.
 */
export async function resolveImagesToDataUrls(
  page: Page,
  images: Record<string, string>
): Promise<Record<string, string>> {
  const result: Record<string, string> = { ...images }
  const fileIds = new Set<string>()
  for (const el of page.elements) {
    if (el.visible !== false && el.type === 'image' && el.fileId) fileIds.add(el.fileId)
  }

  await Promise.all(
    Array.from(fileIds).map(async (fileId) => {
      const src = result[fileId]
      if (!src || src.startsWith('data:')) return
      const cached = imageDataUrlCache.get(src)
      if (cached) {
        result[fileId] = cached
        return
      }
      if (typeof fetch !== 'function') return
      try {
        const res = await fetch(src)
        if (!res.ok) return
        const blob = await res.blob()
        const dataUrl = await blobToDataUrl(blob)
        if (dataUrl) {
          imageDataUrlCache.set(src, dataUrl)
          result[fileId] = dataUrl
        }
      } catch {
        // leave original src if unreachable
      }
    })
  )

  return result
}
