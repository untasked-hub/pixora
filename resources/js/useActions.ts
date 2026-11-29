import { downloadBlob as download } from './publishExport'
import {ref,computed,watch} from 'vue'
import {type Element,type AlignMode,type DistributeAxis,alignElements,distributeElements,copy,uid,shape,text,parseDesign,defaultLayerName,sticker,stickerById,svg} from './design'
import {resolveImagesToDataUrls} from './exportFidelity'
import {type Studio} from './useStudio'
import {movePageOrder} from './pageMove'
import {type ElementStyle,extractStyle,applyStyle} from './style'
import {applyEyedropperColor,pixelToHex,designPoint} from './eyedropper'
import type { LintIssue } from './lint'
export function useActions(studio:Studio){
 const {design,page,element,selected,selectedIds,selectOnly,selectedElements,pageIndex,error,notice,commit,travel,save,start,editing}=studio
 const images=ref<Record<string,string>>({}),uploadingImage=ref(false),showHelp=ref(false)
 const eyedropperActive=ref(false),eyedropperPreview=ref<string|null>(null)
 watch(()=>design.value,(d)=>{
  for(const p of d.pages){
   for(const el of p.elements){
    if(el.type==='image'&&el.fileId&&!images.value[el.fileId]){
     images.value[el.fileId]='/studio-api/images/'+el.fileId
    }
   }
  }
 },{deep:true,immediate:true})
 async function uploadImageFile(file:File){
  if(page.value.elements.length>=200){error.value='A page supports up to 200 layers.';return}
  if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)){
   error.value='Unsupported image format. Please use PNG, JPEG, WebP, or GIF.'
   return
  }
  if(file.size>8*1024*1024){error.value='Image file exceeds the 8 MB limit.';return}
  uploadingImage.value=true
  try{
   const form=new FormData()
   form.append('image',file)
   const res=await fetch('/studio-api/images',{
    method:'POST',
    credentials:'same-origin',
    headers:{Accept:'application/json','X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.getAttribute('content')||''},
    body:form,
   })
   if(!res.ok){
    let j:any={};try{j=await res.json()}catch{}
    throw new Error(j.message||'Could not upload image.')
   }
   const uploaded=await res.json() as {fileId:string;url:string;width:number;height:number}
   // Also read local data URL immediately so instant canvas + export rendering never waits on a second fetch
   const dataUrl=await new Promise<string>((resolve)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result||uploaded.url))
    reader.onerror=()=>resolve(uploaded.url)
    reader.readAsDataURL(file)
   })
   insertImage({...uploaded,url:dataUrl||uploaded.url})
   notice.value='Image added to canvas. Use Crop image in Design details to adjust framing.'
  }catch(e){
   error.value=(e as Error).message||'Image upload failed.'
  }finally{
   uploadingImage.value=false
  }
 }
 function insertImage(uploaded:{fileId:string;url:string;width:number|null;height:number|null}){
  if(page.value.elements.length>=200){error.value='A page supports up to 200 layers.';return}
  images.value[uploaded.fileId]=uploaded.url
  const maxW=Math.round(design.value.width*0.45),maxH=Math.round(design.value.height*0.45)
  const nw=uploaded.width||400,nh=uploaded.height||400
  const ratio=Math.min(maxW/nw,maxH/nh,1)
  const w=Math.max(40,Math.round(nw*ratio)),h=Math.max(40,Math.round(nh*ratio))
  const el:Element={
   id:uid(),type:'image',
   x:Math.round((design.value.width-w)/2),
   y:Math.round((design.value.height-h)/2),
   w,h,rotation:0,fill:'#ffffff',opacity:1,
   fileId:uploaded.fileId,
  }
  page.value.elements.push(el)
  selectOnly(el.id)
  commit()
 }
 function add(type:'text'|'rect'|'ellipse'){
  if(page.value.elements.length>=200){error.value='A page supports up to 200 layers.';return}
  const e=type==='text'?text('Your next big idea',design.value.width*.15,design.value.height*.4,design.value.width*.7,Math.round(design.value.width*.065),'#29263d'):shape(design.value.width*.3,design.value.height*.3,design.value.width*.35,design.value.height*.3,'#a8a1e8',type)
  page.value.elements.push(e);selectOnly(e.id);commit()
 }
 function addSticker(iconId:string){
  if(!stickerById(iconId))return
  if(page.value.elements.length>=200){error.value='A page supports up to 200 layers.';return}
  const size=Math.round(Math.min(design.value.width,design.value.height)*.2)
  const e=sticker((design.value.width-size)/2,(design.value.height-size)/2,size,'#7461bf',iconId)
  page.value.elements.push(e);selectOnly(e.id);commit()
 }
 function renameLayer(item:Element, value:string){
  const name=[...value.trim()].slice(0,120).join('')||defaultLayerName(item.type,page.value.elements.indexOf(item))
  if(item.name===name)return
  item.name=name
  commit()
 }
 function toggleLayerVisibility(item:Element){
  item.visible=item.visible===false
  commit()
 }
 function applyLintFix(issue:LintIssue){
  const fix=issue.suggested_fix
  const target=design.value.pages.find(p=>p.id===issue.page_id)?.elements.find(e=>e.id===fix.element_id)
  if(!target||target.locked)return
  switch(fix.op){
   case 'move_element': Object.assign(target,{x:fix.x,y:fix.y});break
   case 'resize_element': Object.assign(target,{w:fix.width,h:fix.height});break
   case 'set_text_color': target.fill=fix.color;break
  }
  commit()
  notice.value='Lint fix applied. You can undo it.'
 }
 function deleteElement(){
  const targets=selectedElements.value.filter(e=>!e.locked)
  if(!targets.length)return
  const ids=new Set(targets.map(e=>e.id))
  page.value.elements=page.value.elements.filter(e=>!ids.has(e.id));selectOnly('');commit()
 }
 function duplicate(){
  const targets=selectedElements.value
  if(!targets.length)return
  if(page.value.elements.length+targets.length>200){error.value='A page supports up to 200 layers. There is not enough room to duplicate this selection.';return}
  const copies=targets.map(e=>({...copy(e),id:uid(),x:Math.min(10000,e.x+24),y:Math.min(10000,e.y+24),locked:false}))
  page.value.elements.push(...copies)
  selectedIds.value=copies.map(e=>e.id)
  selected.value=selectedIds.value[selectedIds.value.length-1]
  commit()
 }
 const styleClipboard=ref<ElementStyle|null>(null)
 const canPasteStyle=computed(()=>styleClipboard.value!==null)
 function copyStyle(){
  const source=element.value
  if(!source){notice.value='Select a layer to copy its style.';return}
  styleClipboard.value=extractStyle(source)
  notice.value='Style copied. Select other layers and paste the style.'
 }
 function pasteStyle(){
  const style=styleClipboard.value
  if(!style){notice.value='Copy a layer\u2019s style first.';return}
  const targets=selectedElements.value
  if(!targets.length){notice.value='Select one or more layers to paste the style onto.';return}
  let changed=0
  for(const target of targets)if(applyStyle(target,style))changed++
  if(!changed){notice.value='Locked layers keep their style. Unlock a layer to paste onto it.';return}
  commit()
  const skipped=targets.length-changed
  notice.value=`Style pasted onto ${changed} layer${changed===1?'':'s'}${skipped?` (${skipped} locked layer${skipped===1?'':'s'} skipped)`:''}.`
 }
 function reorder(delta:number){const i=page.value.elements.findIndex(e=>e.id===selected.value),to=i+delta;if(i<0||to<0||to>=page.value.elements.length)return;const [e]=page.value.elements.splice(i,1);page.value.elements.splice(to,0,e);commit()}
 function addPage(duplicate=false){if(design.value.pages.length>=30){error.value='A design supports up to 30 pages.';return}const p=duplicate?copy(page.value):{id:uid(),bg:'#ffffff',elements:[]};p.id=uid();p.elements=p.elements.map(e=>({...e,id:uid()}));design.value.pages.splice(pageIndex.value+1,0,p);pageIndex.value++;selectOnly('');commit()}
 function movePage(delta:number){const from=pageIndex.value,next=movePageOrder(design.value.pages,from,from+delta);if(!next)return;design.value.pages=next;pageIndex.value=from+delta;commit()}
 function deletePage(){if(design.value.pages.length===1)return;if(!confirm('Delete this page?'))return;design.value.pages.splice(pageIndex.value,1);pageIndex.value=Math.min(pageIndex.value,design.value.pages.length-1);selectOnly('');commit()}
 function setNumber(key:keyof Element,event:Event,min:number,max:number){if(!element.value)return;const value=Number((event.target as HTMLInputElement).value);if(Number.isFinite(value)){(element.value as any)[key]=Math.min(max,Math.max(min,value));commit()}}
 function align(mode:'x'|'y'|AlignMode){
  const targets=selectedElements.value.filter(e=>!e.locked)
  if(!targets.length)return
  const mapped:AlignMode=mode==='x'?'center':mode==='y'?'middle':mode
  alignElements(targets,mapped,design.value.width,design.value.height)
  commit()
 }
 function distribute(axis:DistributeAxis){
  const targets=selectedElements.value.filter(e=>!e.locked)
  if(targets.length<3)return
  distributeElements(targets,axis)
  commit()
 }
 const filename=computed(()=>design.value.name.replace(/[^a-z0-9_-]+/gi,'-').slice(0,80)||'pixora-design')
 function exportJson(){download(new Blob([JSON.stringify(design.value,null,2)],{type:'application/json'}),filename.value+'.pixora.json')}
 async function importFile(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];if(!file)return;try{if(file.size>8*1024*1024)throw new Error('JSON file exceeds 8 MB.');await start(parseDesign(JSON.parse(await file.text())))}catch(e){error.value=(e as Error).message}input.value=''}
 function selectAll(){
  selectedIds.value=page.value.elements.map(el=>el.id)
  selected.value=selectedIds.value[selectedIds.value.length-1]||''
  notice.value=selectedIds.value.length?`Selected ${selectedIds.value.length} layer${selectedIds.value.length===1?'':'s'} on this page.`:'No layers to select on this page.'
 }
 
 function pickFromCanvas(){
  const target=element.value
  if(!target||target.type==='image'||target.locked){error.value='Select an unlocked shape, sticker, or text layer, then pick a color.';return}
  eyedropperActive.value=true
  eyedropperPreview.value=null
  notice.value='Click on the canvas to pick a color. Press Escape to cancel.'
 }
 function cancelEyedropper(){
  eyedropperActive.value=false
  if(notice.value.startsWith('Click on the canvas to pick a color.'))notice.value=''
 }
 let sampleRequest=0
 watch([element,page,editing],()=>{sampleRequest++;cancelEyedropper();eyedropperPreview.value=null})
 async function sampleAt(clientX:number,clientY:number,svgEl:SVGSVGElement|null){
  const target=element.value
  if(!target||!svgEl)return
  const {width,height}=design.value
  const point=designPoint(clientX,clientY,svgEl.getBoundingClientRect(),width,height)
  if(!point)return
  const request=++sampleRequest
  try{
   const sampled=await rasterizeForSampling({width,height},copy(page.value),point)
   if(request!==sampleRequest||!eyedropperActive.value)return
   if(!sampled){cancelEyedropper();return}
   cancelEyedropper()
   eyedropperPreview.value=sampled
   if(applyEyedropperColor(target,sampled)){commit();notice.value=`Picked ${sampled}.`}
  }catch{
   if(request!==sampleRequest||!eyedropperActive.value)return
   error.value='Could not sample that color. Try clicking another spot.'
   cancelEyedropper()
  }
 }
 async function rasterizeForSampling(size:{width:number;height:number},targetPage:typeof page.value,point:{x:number;y:number}):Promise<string|null>{
  const {width,height}=size
  const resolvedImages=await resolveImagesToDataUrls(targetPage,images.value)
  const source=svg({ ...size, name: '', pages: [targetPage] },targetPage,resolvedImages)
  const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}))
  try{
   const image=new Image();image.src=url;await image.decode()
   const canvas=document.createElement('canvas');canvas.width=1;canvas.height=1
   const ctx=canvas.getContext('2d');if(!ctx)return null
   ctx.drawImage(image,-Math.floor(point.x),-Math.floor(point.y),width,height)
   return pixelToHex(ctx.getImageData(0,0,1,1).data,0)
  }finally{URL.revokeObjectURL(url)}
 }
 function eyedropperPointer(e:PointerEvent,svgEl:SVGSVGElement|null){if(!eyedropperActive.value||e.button!==0)return;e.preventDefault();e.stopPropagation();void sampleAt(e.clientX,e.clientY,svgEl)}

 function keyboard(e:KeyboardEvent){
  if(!editing.value||showHelp.value)return
  const target=e.target as HTMLElement;if(target.closest('input,textarea,select,[contenteditable]'))return
  const mod=e.ctrlKey||e.metaKey,key=e.key.toLowerCase()
  if(mod&&e.altKey&&e.code==='KeyC'){e.preventDefault();copyStyle()}else if(mod&&e.altKey&&e.code==='KeyV'){e.preventDefault();pasteStyle()}else if(mod&&key==='a'){e.preventDefault();selectAll()}else if(mod&&key==='z'){e.preventDefault();travel(e.shiftKey?1:-1)}else if(mod&&key==='y'){e.preventDefault();travel(1)}else if(mod&&key==='s'){e.preventDefault();void save()}else if(mod&&e.shiftKey&&key==='d'){e.preventDefault();addPage(true)}else if(mod&&key==='d'){e.preventDefault();duplicate()}else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();deleteElement()}else if(e.key==='Escape'){if(eyedropperActive.value)cancelEyedropper();else selectOnly('')}else if(e.key==='i'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();void pickFromCanvas()}
  else if(selectedElements.value.length&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const step=e.shiftKey?10:1;for(const el of selectedElements.value.filter(el=>!el.locked)){if(e.key==='ArrowUp')el.y=Math.max(-10000,el.y-step);if(e.key==='ArrowDown')el.y=Math.min(10000,el.y+step);if(e.key==='ArrowLeft')el.x=Math.max(-10000,el.x-step);if(e.key==='ArrowRight')el.x=Math.min(10000,el.x+step)}commit()}
 }
 return {applyLintFix,renameLayer,toggleLayerVisibility,images,uploadingImage,uploadImageFile,insertImage,showHelp,add,addSticker,deleteElement,duplicate,copyStyle,pasteStyle,canPasteStyle,reorder,eyedropperActive,eyedropperPreview,pickFromCanvas,cancelEyedropper,eyedropperPointer,addPage,movePage,deletePage,setNumber,align,distribute,exportJson,importFile,selectAll,keyboard}
}
