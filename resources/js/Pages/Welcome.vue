<script setup lang="ts">
import {onMounted,onBeforeUnmount,watch,nextTick,ref,computed} from 'vue'
import {usePage} from '@inertiajs/vue3'
import {Plus,ArrowLeft,Undo2,Redo2,Download,Type,Square,Circle,Layers,Trash2,Copy,ChevronUp,ChevronDown,ChevronLeft,ChevronRight,Save,X,Upload,SlidersHorizontal,MousePointer2,Share2,ZoomIn,ZoomOut,Pipette,User,ImagePlus} from 'lucide-vue-next'
import ExportModal from '../Components/ExportModal.vue'
import type { PublishFormat } from '../exportOptions'
import ShareModal from '../Components/ShareModal.vue'
import CommentsPanel from '../Components/CommentsPanel.vue'
import CommentPins from '../Components/CommentPins.vue'
import SharedDesignView from '../Components/SharedDesignView.vue'
import { useComments } from '../useComments'
import type { Anchor, DesignComment } from '../collaboration'
import BrandMark from '../Components/BrandMark.vue'
import TemplateGallery from '../Components/TemplateGallery.vue'
import ApiTokensModal from '../Components/ApiTokensModal.vue'
import AuthModal from '../Components/AuthModal.vue'
import ResizePlatformModal from '../Components/ResizePlatformModal.vue'
import ImageCropModal from '../Components/ImageCropModal.vue'
import Inspector from '../Components/Inspector.vue'
import CanvasTips from '../Components/CanvasTips.vue'
import LintPanel from '../Components/LintPanel.vue'
import {lintDesign,type LintIssue} from '../lint'
import LayersPanel from '../Components/LayersPanel.vue'
import StickerPicker from '../Components/StickerPicker.vue'
import StudioLibrary from '../Components/StudioLibrary.vue'
import {useStudio,type ApiError,type AuthUser,type SavedDesign} from '../useStudio'
import {useCanvas} from '../useCanvas'
import {useActions} from '../useActions'
import {type Design,type Element,type ExportScale,parseDesign,elementSvg,background,svg,platformSafeZone,safeZoneSvg,fitTextSize} from '../design'
const pageProps=usePage<{auth?:{user:AuthUser|null};shareToken?:string|null}>()
const studio=useStudio(pageProps.props.auth?.user??null),canvas=useCanvas(studio),actions=useActions(studio)
const {user,login,register,logout,notice,resumeLink,shareLink,unshare,design,editing,pageIndex,selected,selectedIds,selectOnly,toggleSelect,selectedElements,error,status,saved,lastSize,history,cursor,page,element,refresh,save,commit,travel,start,open,home,removeDesign,duplicateResized}=studio
const shareToken = ref(pageProps.props.shareToken ?? new URLSearchParams(location.search).get('share'))
const shareOpen = ref(false)
const commentsOpen = ref(false)
const pinMode = ref(false)
const anchor = ref<Anchor | null>(null)
const selectedComment = ref('')
const commentsPath = computed(() => editing.value && studio.docId.value ? '/designs/' + studio.docId.value + '/comments' : '')
const { comments, error: commentsError, openCount, refresh: refreshComments } = useComments(studio.api, commentsPath)

function clearAnchor() { anchor.value = null; pinMode.value = false }
function closeComments() { commentsOpen.value = false; clearAnchor() }
async function toggleComments() {
 if (commentsOpen.value) { closeComments(); return }
 if (!studio.docId.value) await save()
 if (!editing.value || !studio.docId.value) return
 commentsOpen.value = true
 void refreshComments()
}
async function openShare() {
 await save()
 if (editing.value && studio.docId.value) shareOpen.value = true
}
async function ownerCommentsApi(path: string, method?: string, body?: unknown) {
 if (method === 'POST') await save()
 return studio.api(path, method, body)
}
function selectComment(comment: DesignComment) {
 selectedComment.value = comment.id
 if (comment.page_index < design.value.pages.length) {
  pageIndex.value = comment.page_index
  selectOnly('')
 }
 commentsOpen.value = true
 mobilePanel.value = 'canvas'
}
async function openRemix(result: { id: string; revision: number; document: Design }) {
 window.history.replaceState(null, '', '/')
 shareToken.value = null
 await start(parseDesign(result.document), result.id, result.revision)
 notice.value = 'Your remix is ready to edit.'
}
watch(pageIndex, clearAnchor)
watch(commentsPath, () => { closeComments(); selectedComment.value = '' })

const tokensOpen=ref(false)
const handoffId=ref(new URLSearchParams(window.location.search).get('design'))
const handoffSignIn=ref(false)
async function loadHandoff(){
 const id=handoffId.value
 if(!id)return
 const owner=user.value
 try{
  await studio.loadDesign(id)
  handoffSignIn.value=false
  handoffId.value=null
 }catch(e){
  if(user.value!==owner||handoffId.value!==id)return
  if(!owner&&[401,403,404].includes((e as ApiError).status)){
   handoffSignIn.value=true
   return
  }
  handoffSignIn.value=false
  handoffId.value=null
  error.value='Could not open the handed-off design. Check the link and the account that owns it.'
 }
}
async function signInForStudio(payload:Parameters<typeof login>[0]){
 await login(payload)
 await loadHandoff()
}
async function registerForStudio(payload:Parameters<typeof register>[0]){
 await register(payload)
 await loadHandoff()
}
const authModalMode=ref<'login'|'register'|null>(null)
const resizeTarget=ref<SavedDesign|null>(null)
function openAuth(mode:'login'|'register'){authModalMode.value=mode}
function openResize(item:SavedDesign){resizeTarget.value=item}
function onResized(result:{id:string}){void open(result.id)}
const {stage,art,zoom,scale,snapping,safeZones,guides,observe,begin,move,end,zoomIn,zoomOut,canZoomIn,canZoomOut}=canvas
const {renameLayer,toggleLayerVisibility,images,uploadingImage,uploadImageFile,showHelp,add,addSticker,deleteElement,duplicate,copyStyle,pasteStyle,canPasteStyle,reorder,addPage,movePage,deletePage,align,distribute,exportJson,importFile,selectAll,keyboard,eyedropperActive,eyedropperPreview,pickFromCanvas,cancelEyedropper,eyedropperPointer}=actions
const lintOpen=ref(false)
const lintIssues=computed(()=>lintDesign(design.value))
const lintErrors=computed(()=>lintIssues.value.filter(issue=>issue.severity==='error').length)
const clippedIds=computed(()=>new Set(lintIssues.value.filter(issue=>issue.page_index===pageIndex.value&&issue.code==='text_clipped').map(issue=>issue.element_id)))
function selectLintIssue(issue:LintIssue){
 const index=design.value.pages.findIndex(p=>p.id===issue.page_id)
 if(index<0)return
 finishInlineEdit()
 pageIndex.value=index
 selectOnly(issue.element_id)
 mobilePanel.value='canvas'
}
const mobilePanel=ref('canvas')
const toolsTab=ref<'tools'|'media'|'brand'>('tools')
// Inline double-click text editing
const editingTextId=ref<string|null>(null)
const inlineTextRef=ref<HTMLTextAreaElement|null>(null)
const editingTextElement=computed(()=>editingTextId.value?page.value.elements.find(e=>e.id===editingTextId.value&&e.type==='text'&&e.visible!==false)||null:null)
const inlineEditorStyle=computed(()=>{
 const el=editingTextElement.value
 if(!el)return {}
 const fs=fitTextSize(el)
 return {
  left:`${el.x*scale.value}px`,
  top:`${el.y*scale.value}px`,
  width:`${Math.max(40,el.w*scale.value)}px`,
  minHeight:`${Math.max(28,el.h*scale.value)}px`,
  fontFamily:el.font||'Inter',
  fontSize:`${fs*scale.value}px`,
  fontWeight:String(el.weight||400),
  lineHeight:String(el.lineHeight??1.2),
  letterSpacing:`${(el.letterSpacing??0)*scale.value}px`,
  textAlign:(el.align||'left') as 'left'|'center'|'right',
  color:el.fill,
  textTransform:(el.textTransform||'none') as 'none'|'uppercase'|'lowercase'|'capitalize',
  transform:el.rotation?`rotate(${el.rotation}deg)`:'none',
 }
})
async function startInlineEdit(item:Element){
 if(item.type!=='text'||item.locked)return
 selectOnly(item.id)
 editingTextId.value=item.id
 await nextTick()
 inlineTextRef.value?.focus()
 inlineTextRef.value?.select()
}
function finishInlineEdit(){
 if(!editingTextId.value)return
 editingTextId.value=null
 commit()
}
watch([selected,pageIndex],()=>{if(editingTextId.value&&editingTextId.value!==selected.value)finishInlineEdit()})

// Clipped text elements on the active page (for non-exported canvas warning badges)
const visibleLayers=computed(()=>page.value.elements.filter(e=>e.visible!==false))
const clippedTextElements=computed(()=>visibleLayers.value.filter(e=>e.type==='text'&&e.id!==editingTextId.value&&clippedIds.value.has(e.id)))

const exportMenuOpen=ref(false)
const exportFormat=ref<PublishFormat>('png')
const exportQuality=ref(90)
const exportScale=ref<ExportScale>(1)
const exportTrigger=ref<HTMLButtonElement>()
function closeExportMenu(){
 exportMenuOpen.value=false
 void nextTick(()=>exportTrigger.value?.focus())
}
function onWindowKeydown(e:KeyboardEvent){
 if(shareToken.value||shareOpen.value)return
 if(modalOpen.value){
  if(e.key==='Escape'){
   e.preventDefault()
   if(cropModalOpen.value)cropModalOpen.value=false
   else if(showHelp.value)showHelp.value=false
   else if(tokensOpen.value)tokensOpen.value=false
   else if(authModalMode.value)authModalMode.value=null
   else resizeTarget.value=null
  }
  return
 }
 if(exportMenuOpen.value)return
 if(e.key==='Escape'&&pinMode.value){clearAnchor();return}
 if(e.key==='Escape'&&eyedropperActive.value){cancelEyedropper();return}
 if(e.key==='Escape'&&mobilePanel.value!=='canvas'&&matchMedia('(max-width:1024px)').matches){
  mobilePanel.value='canvas'
  void nextTick(()=>art.value?.focus())
  return
 }
 keyboard(e)
}
// Image upload (button, paste, drag-and-drop) + crop modal
const imageInputRef=ref<HTMLInputElement|null>(null)
const dragOverCanvas=ref(false)
const cropModalOpen=ref(false)
const modalOpen=computed(()=>!!(tokensOpen.value||authModalMode.value||resizeTarget.value||showHelp.value||cropModalOpen.value||shareOpen.value))
let modalTrigger:HTMLElement|null=null
watch(modalOpen,open=>{
 if(open){
  modalTrigger=document.activeElement instanceof HTMLElement?document.activeElement:null
  void nextTick(()=>document.querySelector<HTMLElement>('.modal-backdrop .modal-close')?.focus())
 }else{
  void nextTick(()=>modalTrigger?.focus())
 }
})

function startEyedropper(){
 mobilePanel.value='canvas'
 pickFromCanvas()
}
function triggerImageUpload(){imageInputRef.value?.click()}
async function onImageFileInput(e:Event){
 const input=e.target as HTMLInputElement
 const file=input.files?.[0]
 if(file)await uploadImageFile(file)
 input.value=''
}
function onCanvasDragOver(e:DragEvent){
 if(e.dataTransfer?.types?.includes('Files')){e.preventDefault();dragOverCanvas.value=true}
}
async function onCanvasDrop(e:DragEvent){
 dragOverCanvas.value=false
 const file=Array.from(e.dataTransfer?.files||[]).find(f=>f.type.startsWith('image/'))
 if(file)await uploadImageFile(file)
}
async function onWindowPaste(e:ClipboardEvent){
 if(!editing.value||modalOpen.value)return
 const target=e.target as HTMLElement|null
 if(target?.closest('input,textarea,select,[contenteditable]'))return
 const items=Array.from(e.clipboardData?.items||[])
 const imgItem=items.find(i=>i.kind==='file'&&i.type.startsWith('image/'))
 const file=imgItem?.getAsFile()
 if(file){e.preventDefault();await uploadImageFile(file)}
}
function applyCrop(crop:{cropX:number;cropY:number;cropW:number;cropH:number}){
 if(!element.value||element.value.type!=='image')return
 if(crop.cropX===0&&crop.cropY===0&&crop.cropW===1&&crop.cropH===1){
  delete element.value.cropX;delete element.value.cropY;delete element.value.cropW;delete element.value.cropH
 }else{
  element.value.cropX=crop.cropX;element.value.cropY=crop.cropY;element.value.cropW=crop.cropW;element.value.cropH=crop.cropH
 }
 cropModalOpen.value=false
 commit()
}

watch(editing,async value=>{if(value){await nextTick();observe()}else{editingTextId.value=null;exportMenuOpen.value=false;cropModalOpen.value=false;canvas.dispose()}})
watch(()=>[design.value.width,design.value.height],()=>{if(editing.value)observe()})
onMounted(()=>{if(shareToken.value===null){void refresh();void loadHandoff()}window.addEventListener('keydown',onWindowKeydown);window.addEventListener('paste',onWindowPaste);window.addEventListener('beforeunload',studio.unload)})
onBeforeUnmount(()=>{canvas.dispose();studio.dispose();window.removeEventListener('keydown',onWindowKeydown);window.removeEventListener('paste',onWindowPaste);window.removeEventListener('beforeunload',studio.unload)})
</script>
<template>
 <div class="pixora-app">
  <div v-if="error" class="notice" :inert="modalOpen" role="alert"><span>{{ error }}</span><button aria-label="Dismiss message" @click="error=''"><X :size="18"/></button></div>
  <div v-if="notice&&!error" class="notice" :inert="modalOpen" role="status"><span>{{ notice }}</span><button aria-label="Dismiss message" @click="notice=''"><X :size="18"/></button></div>
  <SharedDesignView v-if="shareToken !== null" :key="shareToken" :token="shareToken" :api="studio.api" :user-name="user?.name" @remix="openRemix"/>
  <TemplateGallery v-else-if="!editing" :handoff-sign-in="handoffSignIn" :inert="modalOpen" :user="user" :studio="studio" :saved="saved" :last-size="lastSize" @open-tokens="tokensOpen=true" @resume-link="resumeLink" @start="start" @open="open" @remove="removeDesign" @resize="openResize" @import="importFile" @open-auth="openAuth" @logout="logout"/>
  <div v-else class="studio" :inert="modalOpen">
   <header class="studio-header"><button class="icon-button" aria-label="Back to designs" @click="home"><ArrowLeft :size="20"/></button><button class="brand editor-brand" @click="home"><BrandMark/>pixora<span class="brand-dot">.</span></button><span class="header-divider"></span><input class="design-name" v-model="design.name" aria-label="Design name" maxlength="120" @change="design.name=design.name.trim()||'Untitled design';commit()"><span class="save-status" role="status">{{ status }}</span><div class="header-actions"><button class="icon-button" :disabled="cursor===0" aria-label="Undo" title="Undo (Ctrl/⌘ Z)" @click="travel(-1)"><Undo2 :size="18"/></button><button class="icon-button" :disabled="cursor>=history.length-1" aria-label="Redo" title="Redo (Ctrl/⌘ Shift Z)" @click="travel(1)"><Redo2 :size="18"/></button><button class="icon-button hide-mobile" aria-label="Save now" @click="save"><Save :size="18"/></button><button class="button ghost compact" aria-haspopup="dialog" @click="openShare"><Share2 :size="16"/>Share</button><button class="button ghost compact" aria-label="Comments" :aria-expanded="commentsOpen" @click="toggleComments">Comments <span class="collaboration-badge">{{ openCount }}</span></button><div class="export-menu-wrap"><button ref="exportTrigger" class="button primary export-trigger" data-testid="export-menu-button" aria-haspopup="dialog" :aria-controls="exportMenuOpen?'studio-export-options':undefined" :aria-expanded="exportMenuOpen" @click="exportMenuOpen=true"><Download :size="16"/><span>Export</span></button></div><template v-if="user"><button class="button secondary compact" @click="tokensOpen=true">API &amp; CLI</button><span class="studio-user hide-mobile" :title="user.email"><User :size="14"/> <span>{{ user.name }}</span></span><button class="button secondary compact hide-mobile" @click="logout">Sign out</button></template><button v-else class="button ghost compact hide-mobile" @click="openAuth('login')"><User :size="14"/> Sign in</button></div></header>
   <nav class="mobile-tabs" aria-label="Editor panels"><button :class="{active:mobilePanel==='tools'}" :aria-pressed="mobilePanel==='tools'" @click="mobilePanel='tools'">Tools & layers</button><button :class="{active:mobilePanel==='canvas'}" :aria-pressed="mobilePanel==='canvas'" @click="mobilePanel='canvas'">Canvas</button><button :class="{active:mobilePanel==='properties'}" :aria-pressed="mobilePanel==='properties'" @click="mobilePanel='properties'">Properties</button></nav>
   <div class="studio-body" :class="'mobile-'+mobilePanel">
    <aside class="tools-sidebar">
     <nav class="library-toolbar studio-library-tabs" aria-label="Studio tools">
      <button class="button secondary compact" :aria-pressed="toolsTab==='tools'" @click="toolsTab='tools'">Tools</button>
      <button class="button secondary compact" :aria-pressed="toolsTab==='media'" @click="toolsTab='media'">Media Library</button>
      <button class="button secondary compact" :aria-pressed="toolsTab==='brand'" @click="toolsTab='brand'">Brand</button>
     </nav>
     <StudioLibrary v-if="toolsTab!=='tools'" :tab="toolsTab" :studio="studio" :uploading="uploadingImage" @insert="actions.insertImage"/>
     <div v-show="toolsTab==='tools'"><h3>Add to your design</h3><p class="microcopy">Click to add, or paste / drag an image onto the canvas.</p><div class="tool-grid"><button @click="add('text')"><Type :size="24"/><span>Text</span></button><button class="upload-tool-btn" data-testid="upload-image-btn" :disabled="uploadingImage" @click="triggerImageUpload"><ImagePlus :size="24"/><span>{{ uploadingImage?'Uploading…':'Upload image' }}</span></button><button @click="add('rect')"><Square :size="24"/><span>Rectangle</span></button><button @click="add('ellipse')"><Circle :size="24"/><span>Circle</span></button></div><input ref="imageInputRef" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden data-testid="image-file-input" @change="onImageFileInput"><StickerPicker @add="addSticker"/><div class="sidebar-section"><div class="sidebar-title"><h3><Layers :size="15"/>Layers</h3><span>{{ page.elements.length }}</span></div><p class="microcopy">Front to back. Select a layer to edit.</p><LayersPanel :key="page.id" :layers="page.elements" :selected-ids="selectedIds" :clipped-ids="clippedIds" @select="(id, extend) => extend ? toggleSelect(id) : selectOnly(id)" @rename="renameLayer" @visibility="toggleLayerVisibility"/><button class="help-link" title="Select all layers on this page (Ctrl/⌘ A)" @click="selectAll">Select all layers</button><div class="button-row layer-actions"><button class="icon-button" :disabled="!element" aria-label="Bring layer forward" @click="reorder(1)"><ChevronUp :size="18"/></button><button class="icon-button" :disabled="!element" aria-label="Send layer backward" @click="reorder(-1)"><ChevronDown :size="18"/></button><button class="icon-button" :disabled="!element" aria-label="Duplicate layer" @click="duplicate"><Copy :size="16"/></button><button class="icon-button" :disabled="!element" aria-label="Delete layer" @click="deleteElement"><Trash2 :size="16"/></button></div></div><button class="help-link" @click="showHelp=true">Keyboard shortcuts & tips ↗</button></div></aside>
    <main class="canvas-column"><div class="canvas-toolbar"><span><MousePointer2 :size="14"/> Select & move</span><label class="check-label"><input type="checkbox" v-model="snapping">Snap to page</label><label class="check-label" :title="platformSafeZone(design.width,design.height).hint"><input type="checkbox" v-model="safeZones" aria-label="Show safe zones">Safe zones</label><span v-if="safeZones" class="safe-zone-chip" :title="platformSafeZone(design.width,design.height).hint">{{ platformSafeZone(design.width,design.height).label }}</span><button class="icon-button" :class="{active:eyedropperActive}" aria-label="Pick color from canvas" title="Pick a color from the canvas (I)" :aria-pressed="eyedropperActive" @click="eyedropperActive?cancelEyedropper():pickFromCanvas()"><Pipette :size="16"/></button><span v-if="eyedropperPreview" class="eyedropper-chip" role="status"><i :style="{background:eyedropperPreview}"></i>{{ eyedropperPreview }}</span><button class="icon-button" :disabled="!canZoomOut" aria-label="Zoom out" title="Zoom out" @click="zoomOut"><ZoomOut :size="16"/></button><button class="icon-button" :disabled="!canZoomIn" aria-label="Zoom in" title="Zoom in" @click="zoomIn"><ZoomIn :size="16"/></button><select v-model="zoom" aria-label="Canvas zoom"><option value="fit">Fit to screen</option><option v-for="z in [25,50,75,100,150]" :value="String(z)">{{ z }}%</option></select></div><CanvasTips :selection-count="selectedElements.length"/>
    <div class="studio-lint">
     <button type="button" class="button secondary compact" :aria-expanded="lintOpen" aria-controls="studio-lint-panel" @click="lintOpen=!lintOpen">
      {{ lintIssues.length ? `Lint · ${lintErrors} errors, ${lintIssues.length-lintErrors} warnings` : 'Lint · Clean' }}
     </button>
     <LintPanel v-if="lintOpen" id="studio-lint-panel" :issues="lintIssues" :pages="design.pages" @select="selectLintIssue" @fix="actions.applyLintFix"/>
    </div><div ref="stage" class="canvas-viewport" :class="{'drag-over':dragOverCanvas}" @dragover="onCanvasDragOver" @dragleave="dragOverCanvas=false" @drop.prevent="onCanvasDrop"><div v-if="dragOverCanvas" class="canvas-drop-overlay"><span>Drop image to add to canvas</span></div><div class="canvas-wrap" :style="{width:design.width*scale+'px',height:design.height*scale+'px'}"><svg ref="art" class="artboard" :viewBox="`0 0 ${design.width} ${design.height}`" :width="design.width*scale" :height="design.height*scale" tabindex="0" aria-label="Design canvas. Select an element or use the Layers panel." :class="{'eyedropper-mode':eyedropperActive}" @pointerdown.capture="eyedropperPointer($event,art??null)" @pointermove="move" @pointerup="end" @pointercancel="end"><defs><clipPath id="artclip"><rect :width="design.width" :height="design.height"/></clipPath></defs><g v-html="background(page)" @pointerdown="selectOnly('')"></g><g clip-path="url(#artclip)"><g v-for="item in visibleLayers" :key="item.id" class="canvas-element" :data-element-id="item.id" :data-element-type="item.type" @pointerdown="begin($event,item.id)" @dblclick.stop="startInlineEdit(item)"><g v-show="editingTextId!==item.id" v-html="elementSvg(item,images)"></g><rect :x="item.x" :y="item.y" :width="item.w" :height="item.h" :transform="`rotate(${item.rotation} ${item.x+item.w/2} ${item.y+item.h/2})`" fill="transparent"/></g></g><g v-if="clippedTextElements.length" class="clip-warnings"><g v-for="clip in clippedTextElements" :key="'clip-'+clip.id" :transform="`rotate(${clip.rotation} ${clip.x+clip.w/2} ${clip.y+clip.h/2})`" style="cursor:pointer" @pointerdown.stop="selectOnly(clip.id)"><rect :x="clip.x" :y="clip.y" :width="clip.w" :height="clip.h" fill="none" stroke="#d97706" :stroke-width="2/scale" :stroke-dasharray="`${6/scale} ${4/scale}`"/><rect :x="clip.x+clip.w-78/scale" :y="clip.y-22/scale" :width="78/scale" :height="20/scale" :rx="6/scale" fill="#d97706" data-testid="text-clipped-badge"/><text :x="clip.x+clip.w-39/scale" :y="clip.y-8/scale" text-anchor="middle" fill="#ffffff" :font-size="11/scale" font-family="Inter, sans-serif" font-weight="700">Clipped</text></g></g><g v-if="safeZones" v-html="safeZoneSvg(design.width,design.height,scale)"></g><line v-if="guides.x" :x1="design.width/2" :x2="design.width/2" y1="0" :y2="design.height" stroke="#e25cba" :stroke-width="1/scale"/><line v-if="guides.y" x1="0" :x2="design.width" :y1="design.height/2" :y2="design.height/2" stroke="#e25cba" :stroke-width="1/scale"/><g v-for="sel in selectedElements.filter(e=>e.visible!==false)" :key="'sel-'+sel.id" :transform="`rotate(${sel.rotation} ${sel.x+sel.w/2} ${sel.y+sel.h/2})`" class="selection"><rect :x="sel.x" :y="sel.y" :width="sel.w" :height="sel.h" fill="none" stroke="var(--studio-accent)" :stroke-width="1.5/scale"/><template v-if="selectedElements.length===1"><line :x1="sel.x+sel.w/2" :x2="sel.x+sel.w/2" :y1="sel.y" :y2="sel.y-26/scale" stroke="var(--studio-accent)" :stroke-width="1/scale"/><circle class="rotate-handle" :cx="sel.x+sel.w/2" :cy="sel.y-26/scale" :r="6/scale" fill="white" stroke="var(--studio-accent)" :stroke-width="1.5/scale" @pointerdown="begin($event,sel.id,'rotate')"/><rect v-for="handle in ['nw','ne','sw','se']" :key="handle" class="resize-handle" :x="sel.x+(handle.includes('e')?sel.w:0)-4/scale" :y="sel.y+(handle.includes('s')?sel.h:0)-4/scale" :width="8/scale" :height="8/scale" fill="white" stroke="var(--studio-accent)" :stroke-width="1.5/scale" @pointerdown="begin($event,sel.id,'resize',handle)"/></template></g></svg><CommentPins :comments="comments" :page-index="pageIndex" :width="design.width" :height="design.height"
      :selected="selectedComment" :pin-mode="pinMode" :anchor="anchor" @select="selectComment" @place="anchor = $event; pinMode = false"/>
      <textarea v-if="editingTextElement" ref="inlineTextRef" v-model="editingTextElement.text" class="inline-text-editor" data-testid="inline-text-editor" aria-label="Edit text on canvas" maxlength="10000" :style="inlineEditorStyle" @blur="finishInlineEdit" @keydown.escape.stop="finishInlineEdit" @keydown.meta.enter.stop="finishInlineEdit" @keydown.ctrl.enter.stop="finishInlineEdit"></textarea></div></div><div class="pages-strip"><button v-for="(p,i) in design.pages" :key="p.id" class="page-thumb" :class="{active:i===pageIndex}" @click="pageIndex=i;selectOnly('')"><span v-html="svg(design,p,images)"></span><small>{{ i+1 }}</small></button><button class="add-page" aria-label="Add blank page" title="Add blank page" @click="addPage()"><Plus :size="20"/></button><div class="page-actions"><span>Page {{ pageIndex+1 }} of {{ design.pages.length }}</span><button class="icon-button" :disabled="pageIndex===0" aria-label="Move page left" title="Move page left" @click="movePage(-1)"><ChevronLeft :size="15"/></button><button class="icon-button" :disabled="pageIndex>=design.pages.length-1" aria-label="Move page right" title="Move page right" @click="movePage(1)"><ChevronRight :size="15"/></button><button class="icon-button" aria-label="Duplicate page" @click="addPage(true)"><Copy :size="15"/></button><button class="icon-button" :disabled="design.pages.length===1" aria-label="Delete page" @click="deletePage"><Trash2 :size="15"/></button></div></div></main>
    <CommentsPanel v-if="commentsOpen" :comments="comments" :page-index="pageIndex" :selected="selectedComment" :anchor="anchor"
      :pin-mode="pinMode" :can-comment="true" owner :path="commentsPath" :api="ownerCommentsApi" :load-error="commentsError"
      @close="closeComments" @refresh="refreshComments" @select="selectComment" @pin="pinMode = !pinMode; anchor = null; mobilePanel = 'canvas'; finishInlineEdit()" @clear-anchor="clearAnchor"/>
    <aside v-else class="properties-sidebar"><div class="sidebar-label"><SlidersHorizontal :size="15"/> DESIGN DETAILS</div><Inspector :item="element" :selection-count="selectedElements.length" :page="page" :design="design" :can-paste-style="canPasteStyle" @copy-style="copyStyle" @paste-style="pasteStyle" @eyedropper="startEyedropper" @crop-image="cropModalOpen=true" @commit="commit" @duplicate="duplicate" @remove="deleteElement" @align="align" @distribute="distribute"/></aside>
   </div>
  </div>
  <div v-if="showHelp" class="modal-backdrop" @click.self="showHelp=false"><section class="help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title"><button class="icon-button modal-close" aria-label="Close shortcuts" @click="showHelp=false"><X :size="20"/></button><span class="eyebrow">A SMOOTHER WORKFLOW</span><h2 id="help-title">A few handy shortcuts.</h2><dl><dt>Undo / Redo</dt><dd>Ctrl/⌘ Z · Ctrl/⌘ Shift Z</dd><dt>Select all layers on this page</dt><dd>Ctrl/⌘ A</dd><dt>Duplicate element</dt><dd>Ctrl/⌘ D</dd><dt>Copy / Paste style</dt><dd>Ctrl/⌘ Alt C · Ctrl/⌘ Alt V</dd><dt>Pick color from canvas</dt><dd>I (or the pipette button)</dd><dt>Duplicate page</dt><dd>Ctrl/⌘ Shift D</dd><dt>Save now</dt><dd>Ctrl/⌘ S</dd><dt>Move element</dt><dd>Arrow keys · Shift for 10 px</dd><dt>Delete / Deselect</dt><dd>Delete · Escape</dd><dt>Proportional resize</dt><dd>Hold Shift while resizing</dd><dt>Rotate by 15°</dt><dd>Hold Shift while rotating</dd><dt>Temporarily disable snap</dt><dd>Hold Alt while moving</dd></dl><p class="microcopy">Export individual images, ZIP archives, or multi-page PDFs from the Export dialog. JSON keeps all pages editable. Sign in to save your designs to your account across browsers.</p><button class="button primary" @click="showHelp=false">Got it, let's create</button></section></div>
  <ExportModal v-if="exportMenuOpen" v-model:format="exportFormat" v-model:scale="exportScale" v-model:quality="exportQuality"
    :design="design" :page-index="pageIndex" :images="images" @close="closeExportMenu" @backup="exportJson"/>
  <ShareModal v-if="shareOpen && studio.docId.value" :api="studio.api" :design-id="studio.docId.value"
    :copy-legacy="shareLink" :revoke-legacy="unshare" @close="shareOpen = false"/>
  <ApiTokensModal v-if="tokensOpen && user" :api="studio.api" @close="tokensOpen=false"/>
  <AuthModal v-if="authModalMode" :initial-mode="authModalMode" :on-login="signInForStudio" :on-register="registerForStudio" @close="authModalMode=null"/>
  <ResizePlatformModal v-if="resizeTarget" :design="resizeTarget" :on-resize="duplicateResized" @close="resizeTarget=null" @resized="onResized"/>
  <ImageCropModal v-if="cropModalOpen && element && element.type==='image'" :item="element" :src="images[element.fileId||'']||''" @close="cropModalOpen=false" @apply="applyCrop"/>
 </div>
</template>
