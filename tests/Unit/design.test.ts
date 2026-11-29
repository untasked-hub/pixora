import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {STICKERS,STICKER_IDS,STICKER_CATEGORIES,searchStickers,sticker,elementSvg,xml} from '../../resources/js/design.ts'
import assert from 'node:assert/strict'
import {blank,fromTemplate,templates,parseDesign,svg,patternSvg,shape,text,copy,exportSpec,CANVAS_PRESETS,PLATFORM_PRESETS,CURATED_FONTS,PALETTE_SWATCHES,GRADIENT_PRESETS,PAGE_PATTERNS,resizeDesign,duplicateToPlatform,alignElements,distributeElements,blankWithPreset,blankWithSize,presetForSize,platformSafeZone,safeZoneSvg,defaultLayerName} from '../../resources/js/design.ts'

test('sticker library is unique, searchable and matches the server allowlist',()=>{
 assert.ok(STICKERS.length>=40)
 assert.equal(new Set(STICKER_IDS).size,STICKERS.length)
 const catalog=JSON.parse(readFileSync(new URL('../../resources/stickers.json',import.meta.url),'utf8'))
 assert.deepEqual(catalog.map((sticker:{id:string})=>sticker.id),STICKER_IDS)
 for(const category of STICKER_CATEGORIES){assert.ok(searchStickers('',category).length>0);assert.ok(searchStickers('',category).every(s=>s.category===category))}
 assert.equal(searchStickers(' HEART ')[0].id,'heart')
 assert.equal(searchStickers('no-such-sticker').length,0)
 for(const icon of STICKERS){
  const d=blank(),e=sticker(10,20,100,'#aabbcc',icon.id,30);d.pages[0].elements.push(e)
  const parsed=parseDesign(copy(d)),rendered=svg(parsed,parsed.pages[0])
  assert.equal(parsed.pages[0].elements[0].iconId,icon.id)
  assert.match(rendered,/<path d=/);assert.match(rendered,/stroke="#aabbcc"/)
  assert.match(rendered,/rotate\(30 60 70\)/)
  assert.ok(icon.paths.every(p=>/^[MmZzLlHhVvCcSsQqTtAaEe0-9.,+\s-]+$/.test(p)))
 }
})
test('sticker import rejects missing or unknown IDs and strips arbitrary paths',()=>{
 const d=blank();d.pages[0].elements.push(sticker(0,0,100,'#000000','heart'))
 const extra:any=copy(d);extra.pages[0].elements[0].paths=['<script/>']
 assert.equal((parseDesign(extra).pages[0].elements[0] as any).paths,undefined)
 for(const id of [undefined,'unknown','<script/>']){const bad=copy(d);bad.pages[0].elements[0].iconId=id;assert.throws(()=>parseDesign(bad));assert.equal(elementSvg(bad.pages[0].elements[0]),'')}
 assert.equal(xml('<>&"\''),'&lt;&gt;&amp;&quot;&apos;')
})

test('every original template is valid, serializable and independently editable',()=>{
 for(const t of templates){
  const a=fromTemplate(t),b=fromTemplate(t),page=a.pages[0]
  const parsed=parseDesign(JSON.parse(JSON.stringify(a)))
  assert.deepEqual(parsed,a,t.name)
  assert.equal(page.gradient,t.gradient??false,t.name)
  assert.equal(page.bg2,t.bg2,t.name)
  assert.equal(page.pattern,t.pattern,t.name)
  assert.notEqual(page.id,b.pages[0].id,t.name)
  assert.ok(page.elements.length>0,t.name)
  assert.notStrictEqual(page.elements,b.pages[0].elements,t.name)
  for(const [i,element] of page.elements.entries()){
   assert.notEqual(element.id,b.pages[0].elements[i].id,t.name)
   assert.deepEqual(element,{...t.elements[i],id:element.id,name:defaultLayerName(element.type,i),visible:true},t.name)
  }
  const rendered=svg(a,page)
  assert.match(rendered,/^<svg[\s\S]*<text[\s\S]*<\/svg>$/,t.name)
  assert.equal(rendered,svg(parsed,parsed.pages[0]),t.name)
 }
})

test('all 18 starting points produce unique SVGs independent of generated IDs',()=>{
 assert.equal(templates.length,18)
 const seen=new Map<string,string>()
 for(const t of templates){
  const d=fromTemplate(t),page=d.pages[0]
  const rendered=svg(d,page).replaceAll(page.id,'page')
  const artwork=page.elements.reduce((svg,e,i)=>svg.replaceAll(e.id,`element-${i}`),rendered)
  assert.ok(!seen.has(artwork),`${t.name} duplicates ${seen.get(artwork)}`)
  seen.set(artwork,t.name)
 }
})

test('JSON import strips unknown fields and rejects unsafe renderer attributes',()=>{
 const d=blank();d.pages[0].elements.push(text('<script>alert(1)</script>',0,0,200,24,'#000000'));
 assert.ok(svg(d,d.pages[0]).includes('&lt;script&gt;'));
 const bad:any=copy(d);bad.pages[0].elements[0].fill='url(https://invalid.example)';assert.throws(()=>parseDesign(bad));
 bad.pages[0].elements[0].fill='#000000';bad.pages[0].elements[0].onclick='alert(1)';assert.equal((parseDesign(bad).pages[0].elements[0] as any).onclick,undefined)
})
test('import rejects invalid sizes, duplicate identifiers and malformed text',()=>{
 const d=blank();assert.throws(()=>parseDesign({...d,width:NaN}));assert.throws(()=>parseDesign({...d,pages:[]}));assert.throws(()=>parseDesign({...d,pages:[d.pages[0],d.pages[0]]}));
 d.pages[0].elements.push(shape(0,0,100,100,'#000000'));d.pages[0].elements.push(copy(d.pages[0].elements[0]));assert.throws(()=>parseDesign(d));
 const p=blank();p.pages[0].elements.push({...text('a',0,0,100,24,'#000000'),font:'unknown'});assert.throws(()=>parseDesign(p))
})
test('gradient and image rendering embed only resolved image data',()=>{
 const d=blank(),p=d.pages[0];p.gradient=true;p.bg2='#aabbcc';p.elements.push({...shape(0,0,100,100,'#000000'),type:'image',fileId:'example'});
 assert.match(svg(d,p,{example:'data:image/png;base64,AA=='}),/linearGradient/);assert.match(svg(d,p,{example:'data:image/png;base64,AA=='}),/data:image\/png;base64,AA==/)
})
test('exportSpec maps PNG, JPEG, WebP and SVG formats, scale multipliers and clamped lossy quality',()=>{
 const png=exportSpec('png',75,2);assert.equal(png.mime,'image/png');assert.equal(png.ext,'png');assert.equal(png.label,'PNG');assert.equal(png.lossy,false);assert.equal(png.vector,false);assert.equal(png.scale,2);assert.equal(png.quality,undefined);
 const jpg=exportSpec('jpeg',85,3);assert.equal(jpg.mime,'image/jpeg');assert.equal(jpg.ext,'jpg');assert.equal(jpg.label,'JPEG');assert.equal(jpg.lossy,true);assert.equal(jpg.scale,3);assert.equal(jpg.quality,0.85);
 const webp=exportSpec('webp',150);assert.equal(webp.mime,'image/webp');assert.equal(webp.ext,'webp');assert.equal(webp.label,'WebP');assert.equal(webp.quality,1);assert.equal(webp.qualityPercent,100);assert.equal(webp.scale,1);
 const vector=exportSpec('svg',50,3);assert.equal(vector.mime,'image/svg+xml');assert.equal(vector.ext,'svg');assert.equal(vector.label,'SVG');assert.equal(vector.lossy,false);assert.equal(vector.vector,true);assert.equal(vector.scale,1);
 const low=exportSpec('jpeg',2);assert.equal(low.quality,0.1);assert.equal(low.qualityPercent,10);
 const fallback=exportSpec('unknown' as any,NaN,99);assert.equal(fallback.mime,'image/png');assert.equal(fallback.qualityPercent,90);assert.equal(fallback.scale,1)
})
test('CANVAS_PRESETS and resizeDesign smartly scale, center and clamp elements',()=>{
 assert.ok(CANVAS_PRESETS.some(p=>p.id==='square'&&p.width===1080&&p.height===1080));
 assert.ok(CANVAS_PRESETS.some(p=>p.id==='story'&&p.width===1080&&p.height===1920));
 const d=blank();
 const r=shape(100,200,400,200,'#112233');r.radius=20;
 const t=text('Hello',100,500,600,40,'#223344');
 d.pages[0].elements.push(r,t);
 // Smart resize 1080x1080 -> 1600x900 (scale = 900/1080 = 0.83333..., dx = (1600 - 900)/2 = 350, dy = 0)
 resizeDesign(d,1600,900,true);
 assert.equal(d.width,1600);assert.equal(d.height,900);
 assert.ok(Math.abs(r.w-333.3)<0.2);assert.ok(Math.abs(r.h-166.7)<0.2);
 assert.ok(Math.abs(r.x-433.3)<0.2);assert.ok(Math.abs(r.y-166.7)<0.2);
 assert.equal(r.radius,17);
 assert.equal(t.size,33);
 // Non-smart resize leaves elements unchanged and clamps canvas dimensions
 const prevX=r.x,prevW=r.w;
 resizeDesign(d,5000,50,false);
 assert.equal(d.width,4096);assert.equal(d.height,100);
 assert.equal(r.x,prevX);assert.equal(r.w,prevW);
})
test('alignElements aligns single element to canvas and multiple elements to selection bounds',()=>{
 const a=shape(50,80,100,40,'#111111')
 alignElements([a],'center',1000,800)
 assert.equal(a.x,450)
 alignElements([a],'bottom',1000,800)
 assert.equal(a.y,760)
 const b=shape(100,100,100,50,'#222222')
 const c=shape(400,300,200,100,'#333333')
 alignElements([b,c],'right',1000,800)
 assert.equal(b.x,500);assert.equal(c.x,400)
 alignElements([b,c],'top',1000,800)
 assert.equal(b.y,100);assert.equal(c.y,100)
})
test('distributeElements spaces 3+ elements evenly along horizontal and vertical axes',()=>{
 const a=shape(0,0,100,50,'#111111')
 const b=shape(120,30,100,50,'#222222')
 const c=shape(500,200,100,50,'#333333')
 distributeElements([a,b,c],'horizontal')
 // Total span 0..600, total width 300 -> gap 150 -> b.x = 100 + 150 = 250
 assert.equal(b.x,250)
 distributeElements([a,b,c],'vertical')
 // Total span 0..250, total height 150 -> gap 50 -> b.y = 50 + 50 = 100
 assert.equal(b.y,100)
})
test('curated fonts, letterSpacing, lineHeight and palette swatches round-trip through parseDesign and svg',()=>{
 assert.ok(CURATED_FONTS.some(f=>f.id==='Playfair Display'))
 assert.ok(PALETTE_SWATCHES.length>=8)
 const d=blank()
 const t={...text('Hello\nWorld',40,60,300,36,PALETTE_SWATCHES[2],700,'Playfair Display'),letterSpacing:2.5,lineHeight:1.4}
 d.pages[0].elements.push(t)
 const parsed=parseDesign(JSON.parse(JSON.stringify(d)))
 assert.equal(parsed.pages[0].elements[0].font,'Playfair Display')
 assert.equal(parsed.pages[0].elements[0].letterSpacing,2.5)
 assert.equal(parsed.pages[0].elements[0].lineHeight,1.4)
 const rendered=svg(parsed,parsed.pages[0])
 assert.match(rendered,/font-family="Playfair Display"/)
 assert.match(rendered,/letter-spacing="2\.5"/)
 assert.match(rendered,/dy="50\.4"/)
 const badLs=copy(d);(badLs.pages[0].elements[0] as any).letterSpacing=200
 assert.throws(()=>parseDesign(badLs))
 const badLh=copy(d);(badLh.pages[0].elements[0] as any).lineHeight=10
 assert.throws(()=>parseDesign(badLh))
})
test('drop shadows, textTransform and gradient presets render in SVG and validate strictly',()=>{
 assert.ok(GRADIENT_PRESETS.length>=4)
 const d=blank()
 d.pages[0].gradient=true
 d.pages[0].bg=GRADIENT_PRESETS[0].bg
 d.pages[0].bg2=GRADIENT_PRESETS[0].bg2
 const r={...shape(50,50,200,120,'#7461bf'),shadow:true,shadowBlur:16,shadowOffsetX:4,shadowOffsetY:8,shadowColor:'#0f172a'}
 const t={...text('hello world',50,220,300,32,'#29263d'),textTransform:'uppercase' as const,shadow:true}
 d.pages[0].elements.push(r,t)
 const parsed=parseDesign(JSON.parse(JSON.stringify(d)))
 assert.equal(parsed.pages[0].elements[0].shadow,true)
 assert.equal(parsed.pages[0].elements[0].shadowBlur,16)
 assert.equal(parsed.pages[0].elements[1].textTransform,'uppercase')
 const rendered=svg(parsed,parsed.pages[0])
 assert.match(rendered,/feDropShadow/)
 assert.match(rendered,/stdDeviation="8"/)
 assert.match(rendered,/HELLO WORLD/)
 const badShadow=copy(d);(badShadow.pages[0].elements[0] as any).shadowBlur=500
 assert.throws(()=>parseDesign(badShadow))
 const badTransform=copy(d);(badTransform.pages[0].elements[1] as any).textTransform='invalid'
 assert.throws(()=>parseDesign(badTransform))
})
test('canvas background patterns render in SVG and round-trip strictly through parseDesign',()=>{
 assert.ok(PAGE_PATTERNS.length>=7)
 for(const pat of ['dots','grid','blueprint','diagonal','crosshatch','waves'] as const){
  const d=blank()
  d.pages[0].pattern=pat
  d.pages[0].patternColor='#334155'
  d.pages[0].patternOpacity=0.2
  d.pages[0].patternScale=40
  const parsed=parseDesign(JSON.parse(JSON.stringify(d)))
  assert.equal(parsed.pages[0].pattern,pat)
  assert.equal(parsed.pages[0].patternColor,'#334155')
  assert.equal(parsed.pages[0].patternOpacity,0.2)
  assert.equal(parsed.pages[0].patternScale,40)
  const rendered=svg(parsed,parsed.pages[0])
  assert.match(rendered,/<pattern id="pat-/)
  assert.match(rendered,/fill="url\(#pat-/)
 }
 const none=blank();none.pages[0].pattern='none'
 assert.equal(patternSvg(none.pages[0]),'')
 assert.equal(parseDesign(JSON.parse(JSON.stringify(none))).pages[0].pattern,'none')
 const badPat=blank();(badPat.pages[0] as any).pattern='checker'
 assert.throws(()=>parseDesign(badPat))
 const badOp=blank();badOp.pages[0].pattern='grid';badOp.pages[0].patternOpacity=2
 assert.throws(()=>parseDesign(badOp))
 const badScale=blank();badScale.pages[0].pattern='dots';badScale.pages[0].patternScale=500
 assert.throws(()=>parseDesign(badScale))
})
test('blank designs can start at a preset or a validated last-used size',()=>{
 for(const p of CANVAS_PRESETS){const d=blankWithPreset(p.id);assert.equal(d.width,p.width);assert.equal(d.height,p.height);assert.equal(d.pages.length,1);assert.equal(d.pages[0].elements.length,0);assert.equal(presetForSize(p.width,p.height)?.id,p.id)}
 const fallback=blankWithPreset('missing');assert.equal(fallback.width,CANVAS_PRESETS[0].width)
 assert.equal(presetForSize(1234,567),undefined);assert.equal(presetForSize(null,null),undefined)
 const custom=blankWithSize(1234.4,567);assert.equal(custom.width,1234);assert.equal(custom.height,567)
 for(const [w,h] of [[null,null],[50,500],[500,5000],[NaN,500]] as const){const d=blankWithSize(w as any,h as any);assert.equal(d.width,1080);assert.equal(d.height,1080)}
})
test('duplicateToPlatform creates a valid resized duplicate with fresh IDs and clean name',()=>{
 assert.ok(PLATFORM_PRESETS.length>=6)
 const source=fromTemplate(templates[0])
 source.name='Launch Announcement'
 const origPageId=source.pages[0].id
 const origElemId=source.pages[0].elements[0].id
 const story=duplicateToPlatform(source,'instagram-story')
 assert.equal(story.width,1080);assert.equal(story.height,1920)
 assert.equal(story.name,'Launch Announcement (Instagram Story / Reel)')
 assert.notEqual(story.pages[0].id,origPageId)
 assert.notEqual(story.pages[0].elements[0].id,origElemId)
 assert.equal(source.width,1080);assert.equal(source.height,1080)
 assert.equal(source.name,'Launch Announcement')
 const parsed=parseDesign(JSON.parse(JSON.stringify(story)))
 assert.equal(parsed.width,1080);assert.equal(parsed.height,1920)
 const linkedin=duplicateToPlatform(story,'linkedin-post')
 assert.equal(linkedin.width,1200);assert.equal(linkedin.height,627)
 assert.equal(linkedin.name,'Launch Announcement (LinkedIn Post)')
 const longName=blank();longName.name='A'.repeat(120)
 const capped=duplicateToPlatform(longName,'x-post')
 assert.ok(capped.name.length<=120)
 assert.ok(capped.name.endsWith(' (X / Twitter Post)'))
 assert.throws(()=>duplicateToPlatform(source,'unknown-platform'))
})

test('platformSafeZone and safeZoneSvg compute platform-aware safe areas and never pollute exports',()=>{
 const story=platformSafeZone(1080,1920)
 assert.equal(story.id,'story-reel')
 assert.equal(story.x,90)
 assert.equal(story.y,250)
 assert.equal(story.w,900)
 assert.equal(story.h,1250)
 assert.equal(story.occlusions.length,3)
 assert.ok(story.occlusions.some(o=>o.label==='Header UI'))
 assert.ok(story.occlusions.some(o=>o.label==='Caption & CTA'))
 assert.ok(story.occlusions.some(o=>o.label==='Action rail'))

 const yt=platformSafeZone(1280,720)
 assert.equal(yt.id,'youtube-thumb')
 assert.equal(yt.occlusions.length,1)
 assert.equal(yt.occlusions[0].label,'Duration badge')

 const pin=platformSafeZone(1000,1500)
 assert.equal(pin.id,'pinterest-pin')
 assert.equal(pin.occlusions.length,1)
 assert.equal(pin.occlusions[0].label,'Pin actions')

 assert.equal(platformSafeZone(1080,1350).id,'instagram-portrait')
 assert.equal(platformSafeZone(1080,1080).id,'instagram-feed')
 assert.equal(platformSafeZone(1600,900).id,'x-post')
 assert.equal(platformSafeZone(1200,627).id,'social-link')
 assert.equal(platformSafeZone(1200,630).id,'social-link')
 assert.equal(platformSafeZone(800,1120).id,'custom')

 const overlay=safeZoneSvg(1080,1920,0.5)
 assert.match(overlay,/class="safe-zone-overlay"/)
 assert.match(overlay,/Story \/ Reel Safe Zone/)
 assert.match(overlay,/Caption &amp; CTA/)

 const d=blankWithSize(1080,1920)
 const exported=svg(d,d.pages[0],{},{export:true})
 assert.doesNotMatch(exported,/safe-zone-overlay/)
})


test('hidden layers are omitted from canvas SVG and exports',()=>{
 const d=blank(),p=d.pages[0],layer={...text('Hidden text',0,0,300,30,'#000000'),visible:false};
 p.elements.push(layer);
 assert.equal(elementSvg(layer),'');
 assert.doesNotMatch(svg(d,p),/Hidden text/);
 assert.doesNotMatch(svg(d,p,{}, {export:true}),/Hidden text/);
})
