import test from 'node:test'
import assert from 'node:assert/strict'
import {collectDesignFonts,embedFontsInSvg,resolveImagesToDataUrls} from '../../resources/js/exportFidelity.ts'
import {elementSvg,parseDesign,text,type Element,type Page} from '../../resources/js/design.ts'

test('collectDesignFonts extracts unique sorted Google Fonts used on a page',()=>{
 const page:Page={
  id:'p1',
  background:'#ffffff',
  elements:[
   {...text('Heading',0,0),font:'Playfair Display'},
   {...text('Body',0,100),font:'Inter'},
   {...text('Sub',0,200),font:'Playfair Display'},
   {...text('Quote',0,300),font:'Georgia'},
  ],
 }
 assert.deepEqual(collectDesignFonts(page),['Inter','Playfair Display'])
})

test('embedFontsInSvg injects defs/style right after opening svg tag',()=>{
 const raw='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100"/></svg>'
 const css='@font-face{font-family:"Inter";src:url(data:font/woff2;base64,AAAA);}'
 const out=embedFontsInSvg(raw,css)
 assert.ok(out.includes('<defs><style type="text/css"><![CDATA['+css+']]></style></defs>'))
 assert.ok(out.indexOf('<defs>')<out.indexOf('<rect'))
 assert.equal(embedFontsInSvg(raw,''),raw)
})

test('resolveImagesToDataUrls keeps existing data URLs unchanged',async()=>{
 const page:Page={
  id:'p1',
  background:'#ffffff',
  elements:[{id:'img1',type:'image',x:0,y:0,w:100,h:100,rotation:0,fill:'#fff',opacity:1,fileId:'logo_1'}],
 }
 const dataUrl='data:image/png;base64,iVBORw0KGgo='
 const resolved=await resolveImagesToDataUrls(page,{logo_1:dataUrl})
 assert.equal(resolved.logo_1,dataUrl)
})

test('elementSvg renders cropped image with clipPath and parseDesign preserves crop fields',()=>{
 const imgId='11111111-1111-4111-8111-111111111111'
 const pageId='22222222-2222-4222-8222-222222222222'
 const imgEl:Element={
  id:imgId,
  type:'image',
  x:100,y:80,w:200,h:150,
  rotation:0,fill:'#ffffff',opacity:1,
  fileId:'logo_abc',
  cropX:0.2,cropY:0.1,cropW:0.5,cropH:0.5,
 }
 const markup=elementSvg(imgEl,{logo_abc:'data:image/png;base64,AAAA'})
 assert.ok(markup.includes(`<clipPath id="crop-${imgId}">`))
 assert.ok(markup.includes(`clip-path="url(#crop-${imgId})"`))
 assert.ok(markup.includes('width="400" height="300"'))

 const parsed=parseDesign({
  name:'Crop test',width:1200,height:627,
  pages:[{id:pageId,bg:'#ffffff',elements:[imgEl]}],
 })
 assert.equal(parsed.pages[0].elements[0].cropX,0.2)
 assert.equal(parsed.pages[0].elements[0].cropW,0.5)
})
