import stickerCatalog from '../stickers.json' with { type: 'json' }

export type FontOption = {id:string;label:string;category:'Sans'|'Serif'|'Mono'}
export const CURATED_FONTS:FontOption[]=[
 {id:'Inter',label:'Inter',category:'Sans'},
 {id:'DM Sans',label:'DM Sans',category:'Sans'},
 {id:'Space Grotesk',label:'Space Grotesk',category:'Sans'},
 {id:'Playfair Display',label:'Playfair Display',category:'Serif'},
 {id:'Lora',label:'Lora',category:'Serif'},
 {id:'JetBrains Mono',label:'JetBrains Mono',category:'Mono'},
 {id:'Arial',label:'Arial (System)',category:'Sans'},
 {id:'Georgia',label:'Georgia (System)',category:'Serif'},
 {id:'Verdana',label:'Verdana (System)',category:'Sans'},
 {id:'monospace',label:'Monospace (System)',category:'Mono'},
]
export const ALLOWED_FONTS=CURATED_FONTS.map(f=>f.id)
export const PALETTE_SWATCHES=['#29263d','#ffffff','#7461bf','#f5eee5','#eee9dc','#242d40','#e7a77c','#a94038','#6b7852','#f3df74','#eb795e','#0f172a']
export type GradientPreset = {id:string;label:string;bg:string;bg2:string}
export const GRADIENT_PRESETS:GradientPreset[]=[
 {id:'lavender',label:'Lavender Mist',bg:'#e0c3fc',bg2:'#8ec5fc'},
 {id:'sunset',label:'Warm Sunset',bg:'#f6d365',bg2:'#fda085'},
 {id:'midnight',label:'Midnight',bg:'#242d40',bg2:'#0f172a'},
 {id:'sage',label:'Sage Cream',bg:'#eee9dc',bg2:'#c7d2b3'},
 {id:'rose',label:'Blush Rose',bg:'#ff9a9e',bg2:'#fecfef'},
 {id:'ocean',label:'Deep Ocean',bg:'#4facfe',bg2:'#00f2fe'},
]
export type TextTransform = 'none'|'uppercase'|'lowercase'|'capitalize'
export type Element = {id:string;name?:string;visible?:boolean;type:'text'|'rect'|'ellipse'|'image'|'sticker';x:number;y:number;w:number;h:number;rotation:number;fill:string;opacity:number;text?:string;size?:number;font?:string;weight?:number;align?:string;letterSpacing?:number;lineHeight?:number;textTransform?:TextTransform;fitText?:boolean;radius?:number;fileId?:string;cropX?:number;cropY?:number;cropW?:number;cropH?:number;iconId?:string;locked?:boolean;shadow?:boolean;shadowBlur?:number;shadowOffsetX?:number;shadowOffsetY?:number;shadowColor?:string;strokeWidth?:number;strokeColor?:string;flipX?:boolean;flipY?:boolean}
export type StickerCategory = 'Icons'|'Badges'|'Symbols'|'Arrows'
export type Sticker = {id:string;label:string;category:StickerCategory;paths:string[];viewBox?:string}
export const STICKERS = stickerCatalog as Sticker[]
export const STICKER_CATEGORIES:StickerCategory[]=['Icons','Badges','Symbols','Arrows']
export const STICKER_IDS=STICKERS.map(s=>s.id)
export function stickerById(id:string):Sticker|undefined{return STICKERS.find(s=>s.id===id)}
export function searchStickers(query:string,category?:StickerCategory):Sticker[]{
 const q=(query||'').trim().toLowerCase()
 return STICKERS.filter(s=>(!category||s.category===category)&&(!q||s.label.toLowerCase().includes(q)||s.id.includes(q)))
}
export function sticker(x:number,y:number,size:number,fill:string,iconId:string,rotation=0):Element{
 return{id:uid(),type:'sticker',x,y,w:size,h:size,rotation,fill,opacity:1,iconId}
}

export type PagePattern = 'none'|'dots'|'grid'|'blueprint'|'diagonal'|'crosshatch'|'waves'
export const PAGE_PATTERNS:{id:PagePattern;label:string}[]=[
 {id:'none',label:'None'},
 {id:'dots',label:'Dots'},
 {id:'grid',label:'Grid'},
 {id:'blueprint',label:'Blueprint'},
 {id:'diagonal',label:'Diagonal'},
 {id:'crosshatch',label:'Cross'},
 {id:'waves',label:'Waves'},
]
export type Page = {id:string;bg:string;bg2?:string;gradient?:boolean;pattern?:PagePattern;patternColor?:string;patternOpacity?:number;patternScale?:number;patternExport?:boolean;elements:Element[]}
export type Design = {version?:1|2;name:string;width:number;height:number;pages:Page[]}
export type CanvasPreset = {id:string;label:string;width:number;height:number}
export const CANVAS_PRESETS:CanvasPreset[]=[
 {id:'square',label:'Square (1:1)',width:1080,height:1080},
 {id:'portrait',label:'Social Portrait (4:5)',width:1080,height:1350},
 {id:'story',label:'Story / Reel (9:16)',width:1080,height:1920},
 {id:'slide',label:'Slide / Widescreen (16:9)',width:1600,height:900},
 {id:'landscape',label:'Social Landscape (1.91:1)',width:1200,height:628},
 {id:'poster',label:'Poster (5:7)',width:800,height:1120},
 {id:'card',label:'Invitation (3:4)',width:900,height:1200},
]
export type PlatformPreset = {id:string;label:string;platform:string;width:number;height:number}
export const PLATFORM_PRESETS:PlatformPreset[]=[
 {id:'instagram-feed',label:'Instagram Feed',platform:'Instagram',width:1080,height:1080},
 {id:'instagram-portrait',label:'Instagram Portrait',platform:'Instagram',width:1080,height:1350},
 {id:'instagram-story',label:'Instagram Story / Reel',platform:'Instagram',width:1080,height:1920},
 {id:'x-post',label:'X / Twitter Post',platform:'X',width:1600,height:900},
 {id:'linkedin-post',label:'LinkedIn Post',platform:'LinkedIn',width:1200,height:627},
 {id:'facebook-post',label:'Facebook Post',platform:'Facebook',width:1200,height:630},
 {id:'youtube-thumb',label:'YouTube Thumbnail',platform:'YouTube',width:1280,height:720},
 {id:'pinterest-pin',label:'Pinterest Pin',platform:'Pinterest',width:1000,height:1500},
]
export type SafeZoneOcclusion = {x:number;y:number;w:number;h:number;label:string}
export type PlatformSafeZone = {id:string;label:string;hint:string;x:number;y:number;w:number;h:number;occlusions:SafeZoneOcclusion[]}
/**
 * Smart platform safe-zone overlay bounds for the active canvas size.
 * Pure editor overlay — never saved in Design JSON and never rendered in exports.
 */
export function platformSafeZone(width:number,height:number):PlatformSafeZone{
 const w=Math.max(100,Math.round(width||1080)),h=Math.max(100,Math.round(height||1080)),ratio=w/h
 if(Math.abs(ratio-9/16)<0.03){
  const top=Math.round(h*(250/1920)),bottom=Math.round(h*(420/1920)),side=Math.round(w*(90/1080)),railW=Math.round(w*(140/1080))
  return {
   id:'story-reel',
   label:'Story / Reel Safe Zone',
   hint:'Keep titles & logos clear of header, caption & action rail',
   x:side,y:top,w:Math.max(20,w-side*2),h:Math.max(20,h-top-bottom),
   occlusions:[
    {x:0,y:0,w,h:top,label:'Header UI'},
    {x:0,y:h-bottom,w,h:bottom,label:'Caption & CTA'},
    {x:w-railW,y:top,w:railW,h:Math.max(20,h-top-bottom),label:'Action rail'},
   ],
  }
 }
 if(w===1280&&h===720){
  const padX=Math.round(w*0.07),padY=Math.round(h*0.08),badgeW=210,badgeH=76
  return {
   id:'youtube-thumb',
   label:'YouTube Thumbnail Safe Zone',
   hint:'Avoid bottom-right duration badge & outer frame crop',
   x:padX,y:padY,w:w-padX*2,h:h-padY*2,
   occlusions:[{x:w-badgeW-24,y:h-badgeH-20,w:badgeW,h:badgeH,label:'Duration badge'}],
  }
 }
 if(Math.abs(ratio-2/3)<0.03){
  const padX=Math.round(w*0.08),top=Math.round(h*(110/1500)),bottom=Math.round(h*(200/1500))
  return {
   id:'pinterest-pin',
   label:'Pinterest Pin Safe Zone',
   hint:'Keep key copy inside pin feed margins & clear of bottom action pills',
   x:padX,y:top,w:w-padX*2,h:Math.max(20,h-top-bottom),
   occlusions:[{x:0,y:h-bottom,w,h:bottom,label:'Pin actions'}],
  }
 }
 if(Math.abs(ratio-4/5)<0.03){
  const padX=Math.round(w*(90/1080)),padY=Math.round(h*(120/1350))
  return {
   id:'instagram-portrait',
   label:'Instagram Portrait Safe Zone',
   hint:'4:5 feed margin & profile grid preview safety',
   x:padX,y:padY,w:w-padX*2,h:h-padY*2,
   occlusions:[],
  }
 }
 if(Math.abs(ratio-1)<0.02){
  const padX=Math.round(w*(90/1080)),padY=Math.round(h*(90/1080))
  return {
   id:'instagram-feed',
   label:'Instagram Feed Safe Zone',
   hint:'Balanced 1:1 feed breathing margin',
   x:padX,y:padY,w:w-padX*2,h:h-padY*2,
   occlusions:[],
  }
 }
 if(Math.abs(ratio-16/9)<0.03){
  const padX=Math.round(w*(120/1600)),padY=Math.round(h*(80/900))
  return {
   id:'x-post',
   label:'X / Widescreen Safe Zone',
   hint:'16:9 timeline preview & corner overlay safety',
   x:padX,y:padY,w:w-padX*2,h:h-padY*2,
   occlusions:[],
  }
 }
 if(ratio>1.85&&ratio<1.96){
  const padX=Math.round(w*(96/1200)),padY=Math.round(h*(64/628))
  return {
   id:'social-link',
   label:'LinkedIn / Facebook Safe Zone',
   hint:'Link-card & feed preview safe margin',
   x:padX,y:padY,w:w-padX*2,h:h-padY*2,
   occlusions:[],
  }
 }
 const padX=Math.max(16,Math.round(w*0.08)),padY=Math.max(16,Math.round(h*0.08))
 return {
  id:'custom',
  label:'Print & Social Margin (8%)',
  hint:'8% breathing margin around canvas edges',
  x:padX,y:padY,w:Math.max(20,w-padX*2),h:Math.max(20,h-padY*2),
  occlusions:[],
 }
}
export function safeZoneSvg(width:number,height:number,scale=1):string{
 const s=Math.max(0.08,Number.isFinite(scale)&&scale>0?scale:1)
 const z=platformSafeZone(width,height)
 const sw=+(1.4/s).toFixed(2),dash=`${+(6/s).toFixed(1)} ${+(4/s).toFixed(1)}`,fs=+(11/s).toFixed(2),pad=+(6/s).toFixed(2),pillH=+(18/s).toFixed(2),rx=+(4/s).toFixed(2)
 const maskPath=`M0 0H${width}V${height}H0ZM${z.x} ${z.y}V${z.y+z.h}H${z.x+z.w}V${z.y}Z`
 const occ=z.occlusions.map(o=>{
  const lx=+(o.x+pad).toFixed(1),ly=+(o.y+pad+fs).toFixed(1)
  return `<g class="safe-zone-occlusion"><rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="#f43f5e" fill-opacity="0.11" stroke="#fb7185" stroke-opacity="0.55" stroke-width="${+(1/s).toFixed(2)}" stroke-dasharray="${dash}"/><text x="${lx}" y="${ly}" fill="#fda4af" font-family="Inter,system-ui,sans-serif" font-size="${+(10/s).toFixed(2)}" font-weight="600">${xml(o.label)}</text></g>`
 }).join('')
 const pillW=+(Math.min(width-z.x,Math.max(110/s,(z.label.length*6.4+16)/s))).toFixed(1)
 const pillY=+(Math.max(2/s,z.y-pillH-3/s)).toFixed(1)
 return `<g class="safe-zone-overlay" pointer-events="none"><path d="${maskPath}" fill="#0f172a" fill-opacity="0.14" fill-rule="evenodd"/>${occ}<rect class="safe-zone-box" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="none" stroke="#38bdf8" stroke-width="${sw}" stroke-dasharray="${dash}"/><rect x="${z.x}" y="${pillY}" width="${pillW}" height="${pillH}" rx="${rx}" fill="#0c4a6e" fill-opacity="0.88"/><text x="${+(z.x+pad).toFixed(1)}" y="${+(pillY+pillH*0.72).toFixed(1)}" fill="#e0f2fe" font-family="Inter,system-ui,sans-serif" font-size="${fs}" font-weight="600">${xml(z.label)}</text></g>`
}
export function duplicateToPlatform(source:Design,platformId:string):Design{
 const target=PLATFORM_PRESETS.find(p=>p.id===platformId)
 if(!target)throw new Error('Unknown platform preset.')
 const dup=copy(source)
 dup.pages=dup.pages.map(p=>({...p,id:uid(),elements:p.elements.map(e=>({...e,id:uid()}))}))
 resizeDesign(dup,target.width,target.height,true)
 let base=(source.name||'').trim()||'Untitled design'
 for(const p of PLATFORM_PRESETS){
  const tag=` (${p.label})`
  if(base.endsWith(tag)&&base.length>tag.length){base=base.slice(0,-tag.length).trimEnd();break}
 }
 const suffix=` (${target.label})`
 const maxBase=Math.max(1,120-suffix.length)
 dup.name=(base.slice(0,maxBase).trimEnd()+suffix).slice(0,120)
 return dup
}
export function resizeDesign(d:Design,targetWidth:number,targetHeight:number,smart=true):void{
 if(!Number.isFinite(targetWidth)||!Number.isFinite(targetHeight))return
 const w=Math.round(Math.max(100,Math.min(4096,targetWidth))),h=Math.round(Math.max(100,Math.min(4096,targetHeight)))
 if(w===d.width&&h===d.height)return
 if(smart&&d.width>0&&d.height>0){
  const s=Math.min(w/d.width,h/d.height),dx=(w-d.width*s)/2,dy=(h-d.height*s)/2
  const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n)),round1=(n:number)=>Math.round(n*10)/10
  for(const p of d.pages)for(const e of p.elements){
   e.x=clamp(round1(e.x*s+dx),-10000,10000);e.y=clamp(round1(e.y*s+dy),-10000,10000)
   e.w=clamp(round1(e.w*s),1,10000);e.h=clamp(round1(e.h*s),1,10000)
   if(e.type==='text'&&typeof e.size==='number')e.size=clamp(Math.round(e.size*s),8,500)
   if(typeof e.radius==='number'&&e.radius>0)e.radius=clamp(Math.round(e.radius*s),0,5000)
   if(typeof e.strokeWidth==='number'&&e.strokeWidth>0)e.strokeWidth=clamp(Math.round(e.strokeWidth*s),1,40)
  }
 }
 d.width=w;d.height=h
}
export type AlignMode = 'left'|'center'|'right'|'top'|'middle'|'bottom'
export type DistributeAxis = 'horizontal'|'vertical'
export function alignElements(elements:Element[],mode:AlignMode,canvasWidth:number,canvasHeight:number):void{
 if(!elements.length)return
 const single=elements.length===1
 const minX=single?0:Math.min(...elements.map(e=>e.x))
 const maxX=single?canvasWidth:Math.max(...elements.map(e=>e.x+e.w))
 const minY=single?0:Math.min(...elements.map(e=>e.y))
 const maxY=single?canvasHeight:Math.max(...elements.map(e=>e.y+e.h))
 const midX=(minX+maxX)/2,midY=(minY+maxY)/2
 const round1=(n:number)=>Math.round(n*10)/10
 for(const e of elements){
  if(mode==='left')e.x=round1(minX)
  else if(mode==='center')e.x=round1(midX-e.w/2)
  else if(mode==='right')e.x=round1(maxX-e.w)
  else if(mode==='top')e.y=round1(minY)
  else if(mode==='middle')e.y=round1(midY-e.h/2)
  else if(mode==='bottom')e.y=round1(maxY-e.h)
 }
}
export function distributeElements(elements:Element[],axis:DistributeAxis):void{
 if(elements.length<3)return
 const round1=(n:number)=>Math.round(n*10)/10
 if(axis==='horizontal'){
  const sorted=[...elements].sort((a,b)=>(a.x+a.w/2)-(b.x+b.w/2))
  const span=(sorted[sorted.length-1].x+sorted[sorted.length-1].w)-sorted[0].x
  const total=sorted.reduce((s,e)=>s+e.w,0)
  const gap=(span-total)/(sorted.length-1)
  for(let i=1;i<sorted.length-1;i++)sorted[i].x=round1(sorted[i-1].x+sorted[i-1].w+gap)
 }else{
  const sorted=[...elements].sort((a,b)=>(a.y+a.h/2)-(b.y+b.h/2))
  const span=(sorted[sorted.length-1].y+sorted[sorted.length-1].h)-sorted[0].y
  const total=sorted.reduce((s,e)=>s+e.h,0)
  const gap=(span-total)/(sorted.length-1)
  for(let i=1;i<sorted.length-1;i++)sorted[i].y=round1(sorted[i-1].y+sorted[i-1].h+gap)
 }
}
export type ExportFormat = 'png'|'jpeg'|'webp'|'svg'
export type ExportScale = 1|2|3
export const EXPORT_SCALES:ExportScale[]=[1,2,3]
export const EXPORT_FORMATS:Record<ExportFormat,{mime:string;ext:string;label:string;lossy:boolean;vector:boolean}>={png:{mime:'image/png',ext:'png',label:'PNG',lossy:false,vector:false},jpeg:{mime:'image/jpeg',ext:'jpg',label:'JPEG',lossy:true,vector:false},webp:{mime:'image/webp',ext:'webp',label:'WebP',lossy:true,vector:false},svg:{mime:'image/svg+xml',ext:'svg',label:'SVG',lossy:false,vector:true}}
export function exportSpec(format:ExportFormat,quality=90,scale=1){
 const f=EXPORT_FORMATS[format]||EXPORT_FORMATS.png,q=Math.min(100,Math.max(10,Math.round(Number.isFinite(quality)?quality:90)))
 const s:ExportScale=scale===2?2:scale===3?3:1
 return {...f,quality:f.lossy?q/100:undefined,qualityPercent:q,scale:f.vector?1:s}
}
export const uid=()=>crypto.randomUUID()
export const copy=<T>(v:T):T=>JSON.parse(JSON.stringify(v))
export function shape(x:number,y:number,w:number,h:number,fill:string,type:'rect'|'ellipse'='rect',rotation=0):Element{return{id:uid(),type,x,y,w,h,fill,rotation,opacity:1,radius:0}}
export function text(value:string,x:number,y:number,w:number,size:number,fill:string,weight=700,font='Inter'):Element{return{...shape(x,y,w,size*1.2*value.split('\n').length,fill),type:'text',text:value,size,font,weight,align:'left',letterSpacing:0,lineHeight:1.2}}
type StartingPoint = Pick<Design,'name'|'width'|'height'>
 & Omit<Page,'id'>
 & {id:string;category:'Social'|'Presentation'|'Poster'|'Invitation'}

function display(value:string,x:number,y:number,w:number,size:number,fill:string,font:string,style:{align?:'center'|'right';weight?:400|700;spacing?:number}={}):Element {
 const lineHeight=1.1
 return {...text(value,x,y,w,size,fill,style.weight??700,font),align:style.align??'left',
  letterSpacing:style.spacing??-size*0.025,lineHeight,h:Math.ceil(size*lineHeight*value.split('\n').length)}
}
function label(value:string,x:number,y:number,w:number,size:number,fill:string,font='JetBrains Mono'):Element {
 return {...text(value,x,y,w,size,fill,700,font),letterSpacing:size*0.085}
}

export const templates:StartingPoint[]=[
 // An editorial cover with a narrow running index and a generous masthead.
 {id:'make-room-for-wonder',name:'Make room for wonder',category:'Social',width:1080,height:1080,bg:'#f5e9dc',elements:[
  shape(72,76,936,3,'#762c45'),
  label('THE WONDER ISSUE',72,106,600,24,'#762c45'),
  display('01',840,98,166,54,'#762c45','Lora',{align:'right',weight:400}),
  shape(779,212,2,647,'#b7798b'),
  sticker(822,462,154,'#a04466','sparkle'),
  display('Make room\nfor wonder.',70,292,692,116,'#40202f','Playfair Display'),
  text('A field guide to paying attention.',76,708,658,31,'#653a4c',400,'DM Sans'),
  shape(72,908,936,3,'#762c45'),
  label('FIELD NOTES',72,951,500,24,'#762c45'),
  display('SPRING EDITION',643,955,365,22,'#762c45','DM Sans',{align:'right',spacing:2}),
 ]},
 // A presentation opener built around a stepping chapter index.
 {id:'the-next-chapter',name:'The next chapter',category:'Presentation',width:1600,height:900,bg:'#0b1730',bg2:'#272151',gradient:true,pattern:'grid',patternColor:'#b0bbef',patternOpacity:0.22,patternScale:48,patternExport:true,elements:[
  label('STRATEGY BRIEFING',98,110,800,24,'#bdccff','DM Sans'),
  display('The next\nchapter.',94,260,800,148,'#f6f3ff','Space Grotesk'),
  text('Where we go from here.',104,690,760,36,'#cccbed',400,'Lora'),
  {...shape(926,128,570,610,'#a4b0fa'),radius:36,opacity:0.12},
  {...shape(926,128,570,610,'#292b59'),radius:36,strokeColor:'#6469a3',strokeWidth:2,shadow:true},
  shape(990,204,158,136,'#383e75'),
  shape(1100,340,230,142,'#535b9f'),
  shape(1210,482,222,158,'#c0caff'),
  label('01',1016,248,100,30,'#e1e5ff'),
  label('02',1130,389,120,30,'#ffffff'),
  label('03',1242,534,120,40,'#15193c'),
  sticker(1353,533,48,'#15193c','arrow-right'),
  label('PART 03  /  DIRECTION',960,792,540,24,'#bdccff','DM Sans'),
 ]},
 // A café event poster with a Swiss grid and an oversized time block.
 {id:'slow-sunday',name:'Slow Sunday',category:'Poster',width:800,height:1120,bg:'#e8eddd',elements:[
  label('THE SUNDAY COFFEE CLUB',58,65,680,21,'#304024','DM Sans'),
  shape(58,124,684,3,'#304024'),
  display('SLOW\nSUNDAY',51,168,705,164,'#24351d','Arial'),
  shape(58,574,684,330,'#354a28'),
  display('10—2',84,610,500,152,'#edf5d6','Space Grotesk'),
  sticker(572,657,122,'#d9f38e','cup'),
  label('COFFEE • RECORDS • GOOD COMPANY',91,828,610,18,'#e7f3d6'),
  shape(58,958,684,3,'#304024'),
  text('Every Sunday at the corner café.',58,1000,680,28,'#304024',400,'Space Grotesk'),
 ]},
 // An optimistic typographic print with a diagonal headline.
 {id:'good-things-ahead',name:'Good things ahead',category:'Social',width:1080,height:1080,bg:'#ffbe74',bg2:'#ff8c66',gradient:true,elements:[
  {...shape(76,82,928,909,'#ffd3a1'),radius:64,strokeWidth:3,strokeColor:'#742c24'},
  {...shape(128,250,792,440,'#ffb588'),radius:42,rotation:-8},
  {...display('Good things\nahead.',130,301,820,119,'#55201b','DM Sans',{align:'center'}),rotation:-8},
  label('A NOTE TO YOUR FUTURE SELF',125,145,690,24,'#682922','Arial'),
  sticker(788,692,120,'#742c24','arrow-curve',-10),
  shape(126,845,828,2,'#a45441'),
  text('Start with one good thing today.',128,890,740,32,'#55201b',400,'Arial'),
 ]},
 // A formal invitation with fine rules and centered event details.
 {id:'gather-grow',name:'Gather & grow',category:'Invitation',width:900,height:1200,bg:'#153e37',bg2:'#102924',gradient:true,elements:[
  {...shape(45,45,810,1110,'#153a32'),strokeWidth:2,strokeColor:'#baad76'},
  {...shape(60,60,780,1080,'#153a32'),strokeWidth:1,strokeColor:'#baad76'},
  sticker(395,155,110,'#e1cb8b','leaf'),
  display('YOU ARE INVITED',100,306,700,24,'#e1cb8b','Arial',{align:'center',spacing:4}),
  display('Gather\n& grow',96,380,708,116,'#f5ebd2','Lora',{align:'center',weight:400}),
  display('An evening of ideas and good company.',100,720,700,28,'#f5ebd2','Arial',{align:'center',weight:400,spacing:0}),
  shape(335,821,230,2,'#baad76'),
  display('SATURDAY, 12 SEPTEMBER',100,880,700,26,'#e1cb8b','Arial',{align:'center',spacing:2}),
  display('6 PM  •  THE GLASSHOUSE',100,951,700,22,'#f5ebd2','Arial',{align:'center',spacing:2}),
 ]},
 // A workshop slide that doubles as a three-step process diagram.
 {id:'ideas-in-motion',name:'Ideas in motion',category:'Presentation',width:1600,height:900,bg:'#e8f3ff',elements:[
  label('CREATIVE WORKSHOP',85,72,1000,24,'#1c4081','Inter'),
  display('Ideas in motion',79,153,1440,140,'#142d5f','Inter'),
  text('Give a promising idea somewhere to go.',88,344,1250,34,'#224a87',400,'Space Grotesk'),
  shape(0,458,1600,442,'#143777'),
  ...[
   {x:86,n:'01',title:'Notice',detail:'Find the tension.'},
   {x:592,n:'02',title:'Make',detail:'Try the smallest version.'},
   {x:1098,n:'03',title:'Share',detail:'See what changes.'},
  ].flatMap(({x,n,title,detail})=>[
   shape(x,532,416,3,'#9bc3ff'),
   label(n,x,574,350,24,'#b6d4ff','Space Grotesk'),
   display(title,x,639,416,64,'#ffffff','Inter'),
   text(detail,x,745,416,27,'#dbe9ff',400,'Space Grotesk'),
  ]),
  sticker(514,663,56,'#a6cbff','arrow-right'),
  sticker(1020,663,56,'#a6cbff','arrow-right'),
 ]},
 // A small, swipe-friendly recipe card with a dominant ingredient grid.
 {id:'instagram-feed',name:'Instagram feed',category:'Social',width:1080,height:1080,bg:'#f4edaa',elements:[
  label('THE 15-MINUTE TABLE',62,66,800,22,'#34351b','Lora'),
  display('Lunch, sorted.',59,144,962,110,'#2b2d18','Georgia'),
  ...[
   {x:62,w:290,bg:'#f9b191',name:'Tomatoes',icon:'sun'},
   {x:365,w:350,bg:'#ced406',name:'Basil',icon:'leaf'},
   {x:728,w:290,bg:'#fff8d1',name:'Toast',icon:'sparkle'},
  ].flatMap(({x,w,bg,name,icon})=>[
   {...shape(x,348,w,433,bg),radius:40},
   sticker(x+(w-140)/2,450,140,'#35361a',icon),
   display(name,x+16,684,w-32,32,'#35361a','Lora',{align:'center'}),
  ]),
  text('Tomato toast with torn basil and sea salt.',64,850,942,33,'#35361a',400,'Lora'),
  shape(63,950,953,2,'#7e7a3c'),
  label('SAVE FOR LUNCH',64,984,760,22,'#35361a','Lora'),
  sticker(963,976,46,'#35361a','bookmark'),
 ]},
 // A nightlife story with a stacked title and a thumb-friendly CTA.
 {id:'instagram-story',name:'Instagram story',category:'Social',width:1080,height:1920,bg:'#23145c',bg2:'#771369',gradient:true,pattern:'dots',patternColor:'#ffb6ef',patternOpacity:0.11,patternScale:54,patternExport:true,elements:[
  {...shape(123,884,823,626,'#ff7bbf','ellipse',-14),opacity:0.12},
  {...shape(236,930,608,470,'#de78ff','ellipse',-14),opacity:0.13},
  label('AFTER DARK RADIO',108,280,780,30,'#ffc6f0','Space Grotesk'),
  shape(108,355,800,3,'#f695d0'),
  display('Tune in\nafter\ndark.',103,427,805,175,'#fff3fa','Space Grotesk'),
  sticker(343,1010,350,'#f5a4ec','music',-12),
  text('Friday at 9 PM  /  Live DJ set',111,1387,792,36,'#fff3fa',400,'Georgia'),
  {...shape(108,1500,594,111,'#ffe4f5'),radius:55.5,shadow:true,shadowColor:'#300d49'},
  label('SET A REMINDER',151,1536,456,29,'#4e1852','Space Grotesk'),
  sticker(603,1530,50,'#4e1852','bell'),
 ]},
 // A single quotable idea in a monochrome message card.
 {id:'x-post',name:'X post',category:'Social',width:1600,height:900,bg:'#17191c',elements:[
  label('PRODUCT NOTES  /  08',102,103,1000,26,'#e2e3e7','Inter'),
  {...shape(100,218,1400,465,'#24272c'),radius:54,strokeWidth:2,strokeColor:'#6a6e79'},
  sticker(155,271,106,'#b9bdc6','quote'),
  display('Make the useful thing\nobvious.',315,295,1115,100,'#fafafb','Inter'),
  shape(100,768,1400,2,'#6a6e79'),
  text('A principle for clearer product decisions.',102,795,1240,30,'#e2e3e7',400,'Arial'),
 ]},
 // A thought-leadership quote with a warm index rail.
 {id:'linkedin-post',name:'LinkedIn post',category:'Social',width:1200,height:627,bg:'#f2ece3',elements:[
  shape(0,0,230,627,'#963c25'),
  label('A NOTE ON TEAM CULTURE',288,69,848,20,'#813321','JetBrains Mono'),
  display('Make feedback\na daily habit.',286,158,843,91,'#322319','Lora'),
  label('THE WORK',36,64,168,19,'#fff1e4','JetBrains Mono'),
  sticker(50,208,125,'#ffd4bc','chat'),
  label('ISSUE 04',36,542,168,19,'#fff1e4','JetBrains Mono'),
  shape(288,434,836,2,'#bd8c74'),
  text('Small conversations make big reviews easier.',288,473,832,30,'#593c2b',400,'DM Sans'),
 ]},
 // A community event flyer with a perforated-style date stub.
 {id:'facebook-post',name:'Facebook post',category:'Social',width:1200,height:630,bg:'#c4e2da',pattern:'diagonal',patternColor:'#3d6663',patternOpacity:0.28,patternScale:24,patternExport:true,elements:[
  {...shape(58,59,1084,512,'#f0fff9'),radius:38,shadow:true,shadowColor:'#365c58',shadowBlur:20},
  {...shape(801,59,341,512,'#245451'),radius:38},
  shape(799,62,53,506,'#245451'),
  ...Array.from({length:11},(_,i)=>shape(788,84+i*44,18,18,'#a4cfc2','ellipse')),
  label('NEIGHBORHOOD EVENT',113,111,642,22,'#285752','Georgia'),
  display('Swap\n& share',108,190,630,103,'#133d3a','DM Sans'),
  text('Bring a book. Take a book.',114,463,610,30,'#285752',400,'Georgia'),
  display('17',833,150,275,151,'#effff5','DM Sans',{align:'center'}),
  display('OCTOBER',833,352,275,29,'#effff5','Georgia',{align:'center',spacing:3}),
  display('10 AM  /  TOWN HALL',823,442,295,20,'#effff5','Georgia',{align:'center',spacing:1}),
 ]},
 // A creator thumbnail where the viewfinder frames a large play cue.
 {id:'youtube-thumbnail',name:'YouTube thumbnail',category:'Social',width:1280,height:720,bg:'#1535cb',bg2:'#161763',gradient:true,elements:[
  {...shape(762,99,403,473,'#a7c5ff'),radius:38,rotation:10,opacity:0.22},
  {...shape(793,126,404,420,'#eefbff'),radius:38,rotation:-7,shadow:true},
  {...shape(855,212,275,246,'#d2ff43'),radius:48,rotation:-7},
  display('▶',902,236,181,155,'#131a59','Arial',{align:'center'}),
  {...shape(64,72,346,66,'#d2ff43'),radius:33},
  label('EDITING GUIDE',90,89,296,28,'#131a59','Arial'),
  display('Edit faster.\nCut cleaner.',59,210,707,115,'#ffffff','Arial'),
  text('Five editing shortcuts',66,547,690,34,'#eefbff',700,'JetBrains Mono'),
 ]},
 // A botanical print with a block-printed leaf trio and a catalog footer.
 {id:'pinterest-pin',name:'Pinterest pin',category:'Social',width:1000,height:1500,bg:'#fbf4e5',elements:[
  label('THE WINDOWSILL GARDEN',78,82,844,24,'#5a3c65','Lora'),
  {...shape(76,161,848,670,'#e5d6ed'),radius:316},
  {...sticker(170,405,240,'#6d4b79','leaf',-76),opacity:0.82},
  sticker(317,233,367,'#583862','leaf',-22),
  sticker(588,453,220,'#7d5a8d','leaf',53),
  display('Herbs for\nsmall spaces',78,885,838,107,'#47304f','Lora'),
  text('Basil, mint & thyme on a sunny sill.',80,1166,838,35,'#5a3c65',400,'Inter'),
  shape(78,1280,844,2,'#9879a2'),
  label('GROWING GUIDE',80,1327,779,25,'#5a3c65','Lora'),
  sticker(866,1318,54,'#5a3c65','arrow-right'),
 ]},
 // A bold sale ticket with a barcode and deliberately oversized numerals.
 {id:'weekend-sale',name:'Weekend sale',category:'Social',width:1080,height:1920,bg:'#a91539',bg2:'#d92c48',gradient:true,elements:[
  label('FRIDAY—SUNDAY ONLY',108,275,780,29,'#fff0e1','Inter'),
  display('Weekend\nsale',102,391,852,146,'#fff0e1','DM Sans'),
  {...shape(104,807,872,622,'#ffeddb'),radius:46,shadow:true,shadowColor:'#720826',shadowBlur:24},
  display('30%',135,844,810,292,'#a91539','DM Sans',{align:'center'}),
  display('OFF SELECT STYLES',135,1194,810,40,'#72152b','Inter',{align:'center',spacing:3}),
  ...[5,13,7,18,6,12,5,16,9,6,18,7,13,6,8].map((w,i)=>shape(357+i*25,1300,w,57,'#9c1a38')),
  display('Shop the weekend edit',105,1514,870,40,'#fff0e1','Inter',{align:'center',spacing:0}),
 ]},
 // A dark product release with an editable glass status panel.
 {id:'launch-day',name:'Launch day',category:'Social',width:1080,height:1350,bg:'#092926',bg2:'#10463d',gradient:true,pattern:'grid',patternColor:'#87ffcc',patternOpacity:0.23,patternScale:50,patternExport:true,elements:[
  {...shape(76,101,268,64,'#adffd5'),radius:32},
  label('RELEASE 1.0',102,116,218,22,'#123b31','JetBrains Mono'),
  sticker(854,102,124,'#9dffca','rocket',12),
  display('Now\nboarding.',72,252,920,147,'#eefff8','Space Grotesk'),
  text('A calmer way to plan your week.',79,640,910,35,'#d3f6e6',400,'JetBrains Mono'),
  {...shape(75,787,930,343,'#acfbd9'),radius:42,opacity:0.12},
  {...shape(81,797,918,324,'#18473e'),radius:38,strokeWidth:2,strokeColor:'#569887',shadow:true,shadowColor:'#061f1c'},
  sticker(122,849,67,'#a8ffca','badge-certified'),
  display('Early access is open',215,863,740,49,'#eefff8','Space Grotesk'),
  shape(126,969,828,2,'#569887'),
  label('JOIN THE FIRST COHORT',127,1010,690,22,'#adffd5'),
  sticker(889,1000,57,'#adffd5','arrow-right'),
  label('PRODUCT RELEASE',79,1226,800,22,'#adffd5'),
 ]},
 // A celebratory invitation styled as an oversized greeting stamp.
 {id:'birthday-wishes',name:'Birthday wishes',category:'Invitation',width:900,height:1200,bg:'#f4c7da',elements:[
  {...shape(66,87,768,806,'#fff0f5'),radius:36,rotation:-4,shadow:true,shadowColor:'#95456b',shadowBlur:18},
  sticker(100,128,106,'#b64072','sparkle',-12),
  sticker(698,673,86,'#b64072','star',12),
  display('You’re invited',110,238,680,30,'#7a2350','Arial',{align:'center',spacing:2}),
  display('Make\na wish!',104,345,692,152,'#82214e','Georgia',{align:'center'}),
  sticker(387,699,126,'#ad3469','gift'),
  shape(66,944,768,2,'#ab5982'),
  display('CAKE AT FOUR',67,980,766,33,'#6a1f46','Arial',{align:'center',spacing:2}),
  display('Saturday, 24 October  •  Rose Room',67,1053,766,31,'#6a1f46','Arial',{align:'center',weight:400,spacing:0}),
 ]},
 // A reporting slide with a bento layout and an editable bar chart.
 {id:'quarterly-review',name:'Quarterly review',category:'Presentation',width:1600,height:900,bg:'#e7eaf2',elements:[
  label('PERFORMANCE BRIEF  /  Q3',70,64,1000,22,'#344377','JetBrains Mono'),
  display('Quarterly review',67,126,1440,101,'#202949','Inter'),
  {...shape(69,300,824,496,'#282c66'),radius:32,shadow:true,shadowColor:'#656b9e'},
  label('ACTIVE ACCOUNTS',113,342,720,22,'#d1d4ff','JetBrains Mono'),
  shape(118,695,720,2,'#a9a7e5'),
  ...[92,138,164,216].flatMap((h,i)=>[
   {...shape(144+i*175,694-h,104,h,i===3?'#d8deff':'#9b93e5'),radius:12},
   display(['JUN','JUL','AUG','SEP'][i],127+i*175,725,138,20,'#ffffff','JetBrains Mono',{align:'center',spacing:1}),
  ]),
  {...shape(925,300,604,235,'#dcd8ff'),radius:32,strokeWidth:2,strokeColor:'#a9a2df'},
  label('REVENUE GROWTH',968,337,500,22,'#373471','JetBrains Mono'),
  display('+24%',962,388,495,102,'#29265e','Inter'),
  {...shape(925,558,604,238,'#f8f9ff'),radius:32,strokeWidth:2,strokeColor:'#b1b8d6'},
  label('CUSTOMER RETENTION',968,594,503,22,'#373471','JetBrains Mono'),
  display('96%',962,646,490,101,'#29265e','Inter'),
  label('JUNE–SEPTEMBER 2026',69,836,800,18,'#344377','JetBrains Mono'),
 ]},
 // A printed café price list with distinct espresso and filter offerings.
 {id:'coffee-menu',name:'Coffee menu',category:'Poster',width:800,height:1120,bg:'#3b210f',bg2:'#25160d',gradient:true,elements:[
  label('COUNTER SERVICE',58,68,570,19,'#f4cb93','Space Grotesk'),
  sticker(643,50,92,'#f4cb93','cup'),
  display('Coffee\nmenu',53,164,689,127,'#fff0d9','Playfair Display'),
  shape(59,480,682,2,'#c08754'),
  ...[
   {name:'Espresso',price:'3.00'},
   {name:'Flat white',price:'4.25'},
   {name:'Batch brew',price:'3.75'},
   {name:'Cold brew',price:'4.50'},
  ].flatMap(({name,price},i)=>[
   text(name,60,530+i*103,493,37,'#fff0d9',400,'Space Grotesk'),
   display(price,553,530+i*103,187,37,'#f4cb93','Space Grotesk',{align:'right',spacing:1}),
   shape(59,603+i*103,682,1,'#a46e45'),
  ]),
  label('HOUSE ROAST  /  SERVED DAILY',60,1003,681,20,'#f4cb93','Space Grotesk'),
 ]},
]

export const templateCatalog = templates.map(({id,name,category,width,height})=>({
 id,name,category,width,height,aspectRatio:width/height,tags:[category.toLowerCase()],
}))

const layerLabels = {text:'Text',rect:'Rectangle',ellipse:'Circle',image:'Image',sticker:'Sticker'}
export const defaultLayerName = (type:Element['type'], index:number) => layerLabels[type]+' '+(index+1)
export function normalizeLayers(design:Design):void {
 design.version=2
 for(const page of design.pages)page.elements.forEach((element,index)=>{
  element.name=element.name?.trim()||defaultLayerName(element.type,index)
  element.visible??=true
 })
}

export function fromTemplate(t=templates[0]):Design {
 const {name,width,height,bg,bg2,gradient=false,pattern,patternColor,patternOpacity,patternScale,patternExport,elements}=t
 const design:Design={version:2,name,width,height,pages:[{
  id:uid(),bg,gradient,
  ...(bg2!==undefined?{bg2}:{}),
  ...(pattern&&pattern!=='none'?{pattern}:{}),
  ...(patternColor!==undefined?{patternColor}:{}),
  ...(patternOpacity!==undefined?{patternOpacity}:{}),
  ...(patternScale!==undefined?{patternScale}:{}),
  ...(patternExport!==undefined?{patternExport}:{}),
  elements:copy(elements).map(e=>({...e,id:uid()})),
 }]}
 normalizeLayers(design)
 return design
}
export function blank():Design{return{version:2,name:'Untitled design',width:1080,height:1080,pages:[{id:uid(),bg:'#ffffff',elements:[]}]}}
export function presetForSize(width?:number|null,height?:number|null):CanvasPreset|undefined{return CANVAS_PRESETS.find(p=>p.width===width&&p.height===height)}
export function blankWithPreset(id:string):Design{const d=blank(),p=CANVAS_PRESETS.find(x=>x.id===id)||CANVAS_PRESETS[0];d.width=p.width;d.height=p.height;return d}
export function blankWithSize(width?:number|null,height?:number|null):Design{const d=blank();if(typeof width==='number'&&typeof height==='number'&&Number.isFinite(width)&&Number.isFinite(height)&&width>=100&&width<=4096&&height>=100&&height<=4096){d.width=Math.round(width);d.height=Math.round(height)}return d}
export const xml=(s:string)=>s.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]!))
function applyTextTransform(value:string,mode?:TextTransform):string{
 if(mode==='uppercase')return value.toUpperCase()
 if(mode==='lowercase')return value.toLowerCase()
 if(mode==='capitalize')return value.replace(/\b\w/g,c=>c.toUpperCase())
 return value
}
function estimateCharFactor(ch:string,font:string):number{
 if(font==='JetBrains Mono'||font==='monospace')return 0.6
 if(ch===' '||ch==='\t')return 0.26
 if(('iIl1|!.,;:\'"' + '`').includes(ch))return 0.3
 if('fjrt()[]{}-/'.includes(ch)||ch===String.fromCharCode(92))return 0.38
 if('mwMWGOQD@#%&'.includes(ch))return 0.78
 if(/[A-Z]/.test(ch))return 0.66
 return 0.54
}
function estimateTextWidth(value:string,fontSize:number,weight=400,letterSpacing=0,font='Inter'):number{
 const chars=[...value]
 if(chars.length===0)return 0
 const bold=weight>=700?1.06:1
 let width=0
 for(let i=0;i<chars.length;i++){
  width+=fontSize*estimateCharFactor(chars[i],font)*bold
  if(i<chars.length-1)width+=letterSpacing
 }
 return Math.max(0,width)
}
/**
 * Word-wraps a text element inside its box width (`e.w`) after applying `textTransform`.
 * Preserves explicit newlines (including blank lines) and breaks overlong tokens by character.
 */
export function wrapTextLines(e:Element,fontSizeOverride?:number):string[]{
 if(e.type!=='text')return []
 const fs=fontSizeOverride??fitTextSize(e)
 const ls=typeof e.letterSpacing==='number'&&Number.isFinite(e.letterSpacing)?e.letterSpacing:0
 const weight=e.weight||400
 const font=e.font||'Inter'
 const advance=(ch:string)=>fs*estimateCharFactor(ch,font)*(weight>=700?1.06:1)
 const out:string[]=[]
 for(const paragraph of applyTextTransform(e.text||'',e.textTransform).split('\n')){
  if(!(e.w>0)){out.push(paragraph);continue}
  const words=paragraph.trim().split(/\s+/).filter(Boolean)
  let line='',lineWidth=0
  for(const word of words){
   const chars=[...word]
   const wordWidth=chars.reduce((sum,ch)=>sum+advance(ch),0)+(chars.length-1)*ls
   const candidate=lineWidth+advance(' ')+2*ls+wordWidth
   if(line&&candidate<=e.w){line+=' '+word;lineWidth=candidate;continue}
   if(line)out.push(line)
   line='';lineWidth=0
   if(wordWidth<=e.w){line=word;lineWidth=wordWidth;continue}
   for(const ch of chars){
    let next=advance(ch)+(line?lineWidth+ls:0)
    if(line&&next>e.w){out.push(line);line='';next=advance(ch)}
    line+=ch;lineWidth=next
   }
  }
  out.push(line)
 }
 return out.length?out:['']
}
/**
 * Returns true when the wrapped text stack exceeds the text element's box height (`e.h`)
 * or a single glyph/line still exceeds its box width (`e.w`).
 */
export function isTextClipped(e:Element):boolean{
 if(e.type!=='text')return false
 const fs=fitTextSize(e)
 const lh=typeof e.lineHeight==='number'&&Number.isFinite(e.lineHeight)?e.lineHeight:1.2
 const ls=typeof e.letterSpacing==='number'&&Number.isFinite(e.letterSpacing)?e.letterSpacing:0
 const weight=e.weight||400
 const font=e.font||'Inter'
 const lines=wrapTextLines(e,fs)
 const stackHeight=lines.length<=1?fs:(lines.length-1)*fs*lh+fs
 if(e.h>0&&stackHeight>e.h+0.5)return true
 if(e.w>0&&lines.some(l=>estimateTextWidth(l,fs,weight,ls,font)>e.w+0.5))return true
 return false
}
/**
 * Font size for a text element. With fitText on, the size shrinks (never grows) so the
 * estimated line widths and line stack stay inside the box. Uses a per-glyph estimate,
 * so preview and export render the same size without measuring fonts in the browser.
 */
export function fitTextSize(e:Element):number{
 const size=e.size||32
 if(!e.fitText||!(e.w>0)||!(e.h>0))return size
 const lh=typeof e.lineHeight==='number'&&Number.isFinite(e.lineHeight)?e.lineHeight:1.2
 const ls=typeof e.letterSpacing==='number'&&Number.isFinite(e.letterSpacing)?e.letterSpacing:0
 const lines=applyTextTransform(e.text||'',e.textTransform).split('\n')
 const longest=Math.max(1,...lines.map(l=>[...l].length))
 const glyph=0.6*((e.weight||400)>=700?1.08:1)
 const byWidth=(e.w-longest*ls)/(longest*glyph)
 const byHeight=e.h/(lh*(lines.length-1)+1)
 return Math.max(8,Math.min(size,Math.floor(Math.min(byWidth,byHeight))))
}
/** Outline width of a shape, kept inside its box so the outline never grows past the selection bounds. */
export function outlineWidth(e:Element):number{
 if(e.type!=='rect'&&e.type!=='ellipse')return 0
 const w=typeof e.strokeWidth==='number'&&Number.isFinite(e.strokeWidth)?e.strokeWidth:0
 return Math.max(0,Math.min(w,40,e.w/2,e.h/2))
}
function outlineAttrs(e:Element,sw:number):string{
 if(sw<=0)return ''
 const c=/^#[a-f0-9]{6}$/i.test(e.strokeColor||'')?e.strokeColor!:'#0f172a'
 return ` stroke="${xml(c)}" stroke-width="${sw}"`
}
export function elementSvg(e:Element, images:Record<string,string>={}):string{
 if(e.visible===false)return ''
 const cx=e.x+e.w/2,cy=e.y+e.h/2,sx=e.flipX?-1:1,sy=e.flipY?-1:1
 const flip=sx!==1||sy!==1?` scale(${sx} ${sy}) translate(${-2*cx} ${-2*cy})`:''
 const transform=`transform="rotate(${e.rotation} ${cx} ${cy})${flip}" opacity="${e.opacity}"`
 let inner=''
 if(e.type==='text'){
  const anchor=e.align==='center'?'middle':e.align==='right'?'end':'start'
  const x=e.x+(anchor==='middle'?e.w/2:anchor==='end'?e.w:0)
  const lh=typeof e.lineHeight==='number'&&Number.isFinite(e.lineHeight)?e.lineHeight:1.2
  const ls=typeof e.letterSpacing==='number'&&Number.isFinite(e.letterSpacing)?e.letterSpacing:0
  const lsAttr=ls!==0?` letter-spacing="${ls}"`:''
  const fs=fitTextSize(e)
  const lines=wrapTextLines(e,fs)
  inner=`<text ${transform} x="${x}" y="${e.y}" fill="${xml(e.fill)}" font-family="${xml(e.font||'Arial')}" font-size="${fs}" font-weight="${e.weight}" text-anchor="${anchor}" dominant-baseline="hanging"${lsAttr}>${lines.map((l,i)=>`<tspan x="${x}" dy="${i===0?0:fs*lh}">${xml(l)||'&#160;'}</tspan>`).join('')}</text>`
 }else if(e.type==='sticker'){
  const icon=stickerById(e.iconId||'')
  if(!icon)return ''
  inner=`<g ${transform}><svg x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" viewBox="${icon.viewBox||'0 0 24 24'}" fill="none" stroke="${xml(e.fill)}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon.paths.map(d=>`<path d="${d}"/>`).join('')}</svg></g>`
 }else if(e.type==='image'){
  const href=xml(images[e.fileId||'']||'')
  const cx=typeof e.cropX==='number'&&Number.isFinite(e.cropX)?Math.max(0,Math.min(0.95,e.cropX)):0
  const cy=typeof e.cropY==='number'&&Number.isFinite(e.cropY)?Math.max(0,Math.min(0.95,e.cropY)):0
  const cw=typeof e.cropW==='number'&&Number.isFinite(e.cropW)?Math.max(0.05,Math.min(1-cx,e.cropW)):1-cx
  const ch=typeof e.cropH==='number'&&Number.isFinite(e.cropH)?Math.max(0.05,Math.min(1-cy,e.cropH)):1-cy
  const isCropped=cx>0||cy>0||cw<1||ch<1
  if(isCropped){
   const cid=`crop-${xml(e.id)}`
   const imgW=+(e.w/cw).toFixed(2)
   const imgH=+(e.h/ch).toFixed(2)
   const imgX=+(e.x-cx*imgW).toFixed(2)
   const imgY=+(e.y-cy*imgH).toFixed(2)
   inner=`<g ${transform}><defs><clipPath id="${cid}"><rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}"/></clipPath></defs><g clip-path="url(#${cid})"><image x="${imgX}" y="${imgY}" width="${imgW}" height="${imgH}" href="${href}" preserveAspectRatio="none"/></g></g>`
  }else{
   inner=`<image ${transform} x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" href="${href}" preserveAspectRatio="xMidYMid slice"/>`
  }
 }else if(e.type==='ellipse'){
  const sw=outlineWidth(e)
  inner=`<ellipse ${transform} cx="${e.x+e.w/2}" cy="${e.y+e.h/2}" rx="${(e.w-sw)/2}" ry="${(e.h-sw)/2}" fill="${xml(e.fill)}"${outlineAttrs(e,sw)}/>`
 }else{
  const sw=outlineWidth(e)
  inner=`<rect ${transform} x="${e.x+sw/2}" y="${e.y+sw/2}" width="${e.w-sw}" height="${e.h-sw}" rx="${Math.max(0,(e.radius||0)-sw/2)}" fill="${xml(e.fill)}"${outlineAttrs(e,sw)}/>`
 }
 if(e.shadow){
  const fid=`sh-${xml(e.id)}`,dx=typeof e.shadowOffsetX==='number'&&Number.isFinite(e.shadowOffsetX)?e.shadowOffsetX:0,dy=typeof e.shadowOffsetY==='number'&&Number.isFinite(e.shadowOffsetY)?e.shadowOffsetY:8,blur=typeof e.shadowBlur==='number'&&Number.isFinite(e.shadowBlur)?e.shadowBlur:12,sc=/^#[a-f0-9]{6}$/i.test(e.shadowColor||'')?e.shadowColor!:'#0f172a'
  return `<defs><filter id="${fid}" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="${dx}" dy="${dy}" stdDeviation="${blur/2}" flood-color="${xml(sc)}" flood-opacity="0.35"/></filter></defs><g filter="url(#${fid})">${inner}</g>`
 }
 return inner
}
export function patternSvg(p:Page):string{
 const pat=p.pattern
 if(!pat||pat==='none')return ''
 const col=/^#[a-f0-9]{6}$/i.test(p.patternColor||'')?p.patternColor!:'#1e293b'
 const op=typeof p.patternOpacity==='number'&&Number.isFinite(p.patternOpacity)?Math.max(0.02,Math.min(1,p.patternOpacity)):0.12
 const s=typeof p.patternScale==='number'&&Number.isFinite(p.patternScale)?Math.round(Math.max(12,Math.min(160,p.patternScale))):36
 const pid='pat-'+xml(p.id)
 let defs=''
 if(pat==='dots'){
  const r=Math.max(1.2,+(s*0.075).toFixed(2)),c=+(s/2).toFixed(2)
  defs=`<pattern id="${pid}" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><circle cx="${c}" cy="${c}" r="${r}" fill="${xml(col)}" fill-opacity="${op}"/></pattern>`
 }else if(pat==='grid'){
  defs=`<pattern id="${pid}" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><path d="M ${s} 0 L 0 0 0 ${s}" fill="none" stroke="${xml(col)}" stroke-width="1" stroke-opacity="${op}"/></pattern>`
 }else if(pat==='blueprint'){
  const b=s*4
  defs=`<pattern id="${pid}" width="${b}" height="${b}" patternUnits="userSpaceOnUse"><path d="M ${s} 0 V ${b} M ${s*2} 0 V ${b} M ${s*3} 0 V ${b} M 0 ${s} H ${b} M 0 ${s*2} H ${b} M 0 ${s*3} H ${b}" fill="none" stroke="${xml(col)}" stroke-width="0.75" stroke-opacity="${+(op*0.55).toFixed(3)}"/><path d="M ${b} 0 L 0 0 0 ${b}" fill="none" stroke="${xml(col)}" stroke-width="1.4" stroke-opacity="${op}"/></pattern>`
 }else if(pat==='diagonal'){
  defs=`<pattern id="${pid}" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${s}" stroke="${xml(col)}" stroke-width="1.2" stroke-opacity="${op}"/></pattern>`
 }else if(pat==='crosshatch'){
  defs=`<pattern id="${pid}" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><path d="M 0 0 L ${s} ${s} M ${s} 0 L 0 ${s}" fill="none" stroke="${xml(col)}" stroke-width="1" stroke-opacity="${op}"/></pattern>`
 }else if(pat==='waves'){
  const h=Math.round(s*0.6),cy=+(h/2).toFixed(2),q1=+(s*0.25).toFixed(2),q2=+(s*0.5).toFixed(2),q3=+(s*0.75).toFixed(2),amp=+(h*0.28).toFixed(2)
  defs=`<pattern id="${pid}" width="${s}" height="${h}" patternUnits="userSpaceOnUse"><path d="M 0 ${cy} Q ${q1} ${+(cy-amp).toFixed(2)} ${q2} ${cy} T ${s} ${cy}" fill="none" stroke="${xml(col)}" stroke-width="1.2" stroke-opacity="${op}"/></pattern>`
 }else return ''
 return `<defs>${defs}</defs><rect width="100%" height="100%" fill="url(#${pid})"/>`
}
export function background(p:Page,includePattern=true,transparent=false):string {const id='g'+xml(p.id);const base=p.gradient?`<defs><linearGradient id="${id}" x2="1" y2="1"><stop stop-color="${xml(p.bg)}"/><stop offset="1" stop-color="${xml(p.bg2||'#ffffff')}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#${id})"/>`:`<rect width="100%" height="100%" fill="${xml(p.bg)}"/>`;return (transparent?'':base)+(includePattern?patternSvg(p):'')}
/** Exports omit the background pattern (guide only) unless the page sets patternExport. */
export function svg(d:Design,p:Page,images:Record<string,string>={},opts:{export?:boolean;transparent?:boolean}={}):string{const withPattern=!opts.export||!!p.patternExport;return `<svg xmlns="http://www.w3.org/2000/svg" width="${d.width}" height="${d.height}" viewBox="0 0 ${d.width} ${d.height}">${background(p,withPattern,opts.transparent)}${p.elements.map(e=>elementSvg(e,images)).join('')}</svg>`}

/** Strict import boundary: never send untrusted SVG or arbitrary markup to the renderer. */
export function parseDesign(value:unknown):Design {
 const v=value as Design
 const fail=()=>{throw new Error('Invalid Pixora file. Expected dimensions 100–4096, 1–30 pages and supported elements.')}
 const num=(n:unknown,min:number,max:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max
 const color=(c:unknown)=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)
 const uuid=(s:unknown)=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s)
 if(!v||(v.version!==undefined&&v.version!==1&&v.version!==2)||typeof v.name!=='string'||!v.name.trim()||[...v.name].length>120||!Number.isInteger(v.width)||!Number.isInteger(v.height)||!num(v.width,100,4096)||!num(v.height,100,4096)||!Array.isArray(v.pages)||v.pages.length<1||v.pages.length>30)fail()
 const pages=v.pages.map(p=>{
  if(!p||!uuid(p.id)||!color(p.bg)||(p.bg2!==undefined&&!color(p.bg2))||!Array.isArray(p.elements)||p.elements.length>200)fail()
  if(p.gradient!==undefined&&typeof p.gradient!=='boolean')fail()
  if(p.pattern!==undefined&&!['none','dots','grid','blueprint','diagonal','crosshatch','waves'].includes(p.pattern))fail()
  if(p.patternColor!==undefined&&!color(p.patternColor))fail()
  if(p.patternOpacity!==undefined&&!num(p.patternOpacity,0.02,1))fail()
  if(p.patternScale!==undefined&&(!Number.isInteger(p.patternScale)||!num(p.patternScale,12,160)))fail()
  if(p.patternExport!==undefined&&typeof p.patternExport!=='boolean')fail()
  const elements=p.elements.map(e=>{
   if(!e||!uuid(e.id)||!['rect','ellipse','text','image','sticker'].includes(e.type)||!num(e.x,-10000,10000)||!num(e.y,-10000,10000)||!num(e.w,1,10000)||!num(e.h,1,10000)||!num(e.rotation,-360,360)||!num(e.opacity,0,1)||!color(e.fill))fail()
   const clean:Element={id:e.id,type:e.type,x:e.x,y:e.y,w:e.w,h:e.h,rotation:e.rotation,opacity:e.opacity,fill:e.fill}
   if(e.name!==undefined&&(typeof e.name!=='string'||[...e.name.trim()].length>120))fail()
   if(e.visible!==undefined&&typeof e.visible!=='boolean')fail()
   if(e.name!==undefined)clean.name=e.name
   if(e.visible!==undefined)clean.visible=e.visible
   if(e.locked!==undefined){if(typeof e.locked!=='boolean')fail();clean.locked=e.locked}
   if(e.radius!==undefined){if(!num(e.radius,0,5000))fail();clean.radius=e.radius}
   if(e.shadow!==undefined){if(typeof e.shadow!=='boolean')fail();clean.shadow=e.shadow}
   if(e.strokeWidth!==undefined){if(!num(e.strokeWidth,0,40))fail();clean.strokeWidth=e.strokeWidth}
   if(e.strokeColor!==undefined){if(!color(e.strokeColor))fail();clean.strokeColor=e.strokeColor}
   if(e.flipX!==undefined){if(typeof e.flipX!=='boolean')fail();clean.flipX=e.flipX}
   if(e.flipY!==undefined){if(typeof e.flipY!=='boolean')fail();clean.flipY=e.flipY}
   if(e.shadowBlur!==undefined){if(!num(e.shadowBlur,0,100))fail();clean.shadowBlur=e.shadowBlur}
   if(e.shadowOffsetX!==undefined){if(!num(e.shadowOffsetX,-100,100))fail();clean.shadowOffsetX=e.shadowOffsetX}
   if(e.shadowOffsetY!==undefined){if(!num(e.shadowOffsetY,-100,100))fail();clean.shadowOffsetY=e.shadowOffsetY}
   if(e.shadowColor!==undefined){if(!color(e.shadowColor))fail();clean.shadowColor=e.shadowColor}
   if(e.type==='text'||e.text!==undefined){
    if(typeof e.text!=='string'||[...e.text].length>10000)fail()
    clean.text=e.text
   }
   if(e.type==='text'||e.size!==undefined){if(!num(e.size,8,500))fail();clean.size=e.size}
   if(e.type==='text'||e.font!==undefined){if(!ALLOWED_FONTS.includes(e.font||''))fail();clean.font=e.font}
   if(e.type==='text'||e.weight!==undefined){if(![400,700].includes(e.weight||0))fail();clean.weight=e.weight}
   if(e.type==='text'||e.align!==undefined){if(!['left','center','right'].includes(e.align||''))fail();clean.align=e.align}
   if(e.letterSpacing!==undefined){if(!num(e.letterSpacing,-20,100))fail();clean.letterSpacing=e.letterSpacing}
   if(e.lineHeight!==undefined){if(!num(e.lineHeight,0.6,4))fail();clean.lineHeight=e.lineHeight}
   if(e.textTransform!==undefined){if(!['none','uppercase','lowercase','capitalize'].includes(e.textTransform))fail();clean.textTransform=e.textTransform}
   if(e.fitText!==undefined){if(typeof e.fitText!=='boolean')fail();clean.fitText=e.fitText}
   if(e.type==='image'||e.fileId!==undefined){
    if(typeof e.fileId!=='string'||!/^[a-zA-Z0-9_-]{1,120}$/.test(e.fileId))fail()
    clean.fileId=e.fileId
   }
   if(e.cropX!==undefined){if(!num(e.cropX,0,0.95))fail();clean.cropX=e.cropX}
   if(e.cropY!==undefined){if(!num(e.cropY,0,0.95))fail();clean.cropY=e.cropY}
   if(e.cropW!==undefined){if(!num(e.cropW,0.05,1))fail();clean.cropW=e.cropW}
   if(e.cropH!==undefined){if(!num(e.cropH,0.05,1))fail();clean.cropH=e.cropH}
   if(e.type==='sticker'||e.iconId!==undefined){if(!STICKER_IDS.includes(e.iconId||''))fail();clean.iconId=e.iconId}
   return clean
  })
  if(new Set(elements.map(e=>e.id)).size!==elements.length)fail()
  return {id:p.id,bg:p.bg,...(p.bg2?{bg2:p.bg2}:{}),...(p.gradient!==undefined?{gradient:p.gradient}:{}),...(p.pattern!==undefined?{pattern:p.pattern}:{}),...(p.patternColor?{patternColor:p.patternColor}:{}),...(p.patternOpacity!==undefined?{patternOpacity:p.patternOpacity}:{}),...(p.patternScale!==undefined?{patternScale:p.patternScale}:{}),...(p.patternExport!==undefined?{patternExport:p.patternExport}:{}),elements}
 })
 if(new Set(pages.map(p=>p.id)).size!==pages.length)fail()
 const design:Design={version:2,name:v.name,width:v.width,height:v.height,pages}
 normalizeLayers(design)
 return design
}
