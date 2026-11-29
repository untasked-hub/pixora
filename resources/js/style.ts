import type {Element} from './design'
export type ElementStyle={source:Element['type'];fill:string;opacity:number;shadow:boolean;shadowBlur?:number;shadowOffsetX?:number;shadowOffsetY?:number;shadowColor?:string;radius?:number;strokeWidth?:number;strokeColor?:string;font?:string;weight?:number;size?:number;align?:string;letterSpacing?:number;lineHeight?:number;textTransform?:Element['textTransform']}
const SHADOW_KEYS=['shadowBlur','shadowOffsetX','shadowOffsetY','shadowColor'] as const
const TEXT_KEYS=['font','weight','size','align','letterSpacing','lineHeight','textTransform'] as const
/** Capture the look of a layer. Content, geometry, rotation and lock state are never part of a style. */
export function extractStyle(e:Element):ElementStyle{
 const style:ElementStyle={source:e.type,fill:e.fill,opacity:e.opacity,shadow:!!e.shadow}
 for(const key of SHADOW_KEYS)if(e[key]!==undefined)(style as any)[key]=e[key]
 if(e.type==='rect')style.radius=e.radius??0
 if(e.type==='rect'||e.type==='ellipse'){style.strokeWidth=e.strokeWidth??0;if(e.strokeColor!==undefined)style.strokeColor=e.strokeColor}
 if(e.type==='text')for(const key of TEXT_KEYS)if(e[key]!==undefined)(style as any)[key]=e[key]
 return style
}
/** Apply a captured style to a layer, keeping only the properties that layer type supports. Returns false when the layer is locked. */
export function applyStyle(target:Element,style:ElementStyle):boolean{
 if(target.locked)return false
 target.opacity=style.opacity
 // An image has no fill of its own, and an image's placeholder fill should not recolor other layers.
 if(target.type!=='image'&&style.source!=='image')target.fill=style.fill
 target.shadow=style.shadow
 for(const key of SHADOW_KEYS){if(style[key]!==undefined)(target as any)[key]=style[key];else delete target[key]}
 if(target.type==='rect'&&style.radius!==undefined)target.radius=style.radius
 // Outlines only exist on shapes, and only another shape can say whether there is one.
 if((target.type==='rect'||target.type==='ellipse')&&style.strokeWidth!==undefined){if(style.strokeWidth>0)target.strokeWidth=style.strokeWidth;else delete target.strokeWidth;if(style.strokeColor!==undefined)target.strokeColor=style.strokeColor;else delete target.strokeColor}
 if(target.type==='text'&&style.source==='text')for(const key of TEXT_KEYS){if(style[key]!==undefined)(target as any)[key]=style[key];else if(key==='letterSpacing'||key==='lineHeight'||key==='textTransform')delete target[key]}
 return true
}
