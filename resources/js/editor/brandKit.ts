import type {Design} from '../design'
import {contrastRatioRaw} from '../contrast'

export type BrandStyle = {
  colors: {name:string; hex:string}[]
  fonts: {heading:string; body:string; accent?:string|null}
}

export type BrandKitInput = BrandStyle & {
  name:string
  logo_asset_ids:string[]
  is_default:boolean
}

export type BrandKit = BrandKitInput & {id:string}

export function applyBrandKit(document:Design, kit:BrandStyle, pageId?:string):Design {
  const [background, accent = background, preferred = accent] = kit.colors.map(color => color.hex)
  let text: string | undefined
  if (background && preferred) {
    const white = contrastRatioRaw('#ffffff', background) ?? 1
    const black = contrastRatioRaw('#000000', background) ?? 1
    text = (contrastRatioRaw(preferred, background) ?? 1) >= 4.5
      ? preferred : white >= black ? '#ffffff' : '#000000'
  }

  return {...document, pages:document.pages.map(page => {
    if (pageId !== undefined && page.id !== pageId) return page
    return {
      ...page,
      ...(background ? {bg:background, gradient:false, pattern:'none' as const} : {}),
      elements:page.elements.map(element => {
        if (element.locked) return element
        if (element.type === 'text') {
          const font = (element.size ?? 16) >= 32 ? kit.fonts.heading : kit.fonts.body
          return {...element, font, fill:text ?? element.fill}
        }
        return element.type !== 'image' && accent ? {...element, fill:accent} : element
      }),
    }
  })}
}
