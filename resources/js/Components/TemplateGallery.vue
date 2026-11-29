<script setup lang="ts">
import {ref,computed} from 'vue'
import BrandMark from './BrandMark.vue'
import {Pencil,Plus,Search,ArrowUpRight,Upload,Sparkles,Trash2,Link2,User,LogIn,LogOut,Maximize2} from 'lucide-vue-next'
import {type Design,templates,fromTemplate,blankWithPreset,blankWithSize,presetForSize,CANVAS_PRESETS,svg} from '../design'
import type {AuthUser,SavedDesign} from '../useStudio'
import type {Studio} from '../useStudio'
const props=defineProps<{user?:AuthUser|null;handoffSignIn?:boolean;saved:SavedDesign[];studio:Studio;lastSize?:{width:number|null;height:number|null}}>()
const emit=defineEmits<{start:[design:Design];open:[id:string];remove:[id:string];resize:[item:SavedDesign];import:[event:Event];resumeLink:[];openTokens:[];openAuth:[mode:'login'|'register'];logout:[]}>()
const category=ref('All'),search=ref('')
const jsonFile=ref<HTMLInputElement|null>(null)
const customLast=computed(()=>{const s=props.lastSize;return s&&s.width&&s.height&&!presetForSize(s.width,s.height)?{width:s.width,height:s.height}:null})
const picked=ref(''),sizeId=computed({get:()=>picked.value||presetForSize(props.lastSize?.width,props.lastSize?.height)?.id||(customLast.value?'last':'square'),set:(v:string)=>{picked.value=v}})
const sizeOptions=computed(()=>[...(customLast.value?[{id:'last',label:'Last used',...customLast.value}]:[]),...CANVAS_PRESETS])
const chosenSize=computed(()=>sizeOptions.value.find(o=>o.id===sizeId.value)||CANVAS_PRESETS[0])
const ratioBox=(w:number,h:number)=>{const k=26/Math.max(w,h);return {width:Math.round(w*k)+'px',height:Math.round(h*k)+'px'}}
function blankFor(id:string):Design{return id==='last'&&customLast.value?blankWithSize(customLast.value.width,customLast.value.height):blankWithPreset(id)}
function newBlank():Design{return blankFor(sizeId.value)}
function startWithSize(id:string){sizeId.value=id;emit('start',blankFor(id))}
const FEATURED_NAMES=['LinkedIn post','Instagram feed','YouTube thumbnail']
const featuredTemplates=computed(()=>FEATURED_NAMES.map(n=>templates.find(t=>t.name===n)).filter((t):t is typeof templates[number]=>!!t))
const filtered=computed(()=>templates.filter(t=>(category.value==='All'||t.category===category.value)&&t.name.toLowerCase().includes(search.value.trim().toLowerCase())))
function preview(t:typeof templates[number]){const d=fromTemplate(t);return svg(d,d.pages[0])}
const {filters,folders,trashedCount,libraryAction}=props.studio
function filter(folder_id='',trashed=false){
 filters.value={...filters.value,folder_id,trashed}
}
function renameFolder(id?:string, current=''){
 const name=prompt(id?'Rename folder':'New folder name',current)?.trim()
 if(name)void libraryAction(id?'/folders/'+id:'/folders',id?'PATCH':'POST',{name})
}
function deleteFolder(id:string){
 if(confirm('Delete this folder? Its designs will move to Unfiled.'))void libraryAction('/folders/'+id,'DELETE',undefined,id)
}
function forceDelete(id:string){
 if(confirm('Permanently delete this design?'))void libraryAction('/designs/'+id+'/force','DELETE')
}
function savedPreview(item:SavedDesign):string{
 if(!item.preview)return ''
 const w=item.width&&item.width>=100?item.width:1080
 const h=item.height&&item.height>=100?item.height:1080
 const imgs:Record<string,string>={}
 for(const el of item.preview.elements||[]){
  if(el.type==='image'&&el.fileId)imgs[el.fileId]='/studio-api/images/'+el.fileId
 }
 return svg({name:item.name,width:w,height:h,pages:[item.preview]},item.preview,imgs)
}
</script>
<template>
 <div class="gallery-page">
  <header class="home-nav"><a class="brand" href="/" aria-label="Pixora home"><BrandMark/>pixora<span class="badge">STUDIO</span></a><div class="home-nav-actions"><button class="button ghost" @click="jsonFile?.click()"><Upload :size="16"/> Open JSON</button><input ref="jsonFile" type="file" accept=".json,application/json" hidden @change="emit('import',$event)"><template v-if="user"><button class="button secondary" @click="emit('openTokens')">API &amp; CLI</button><span class="account-pill" data-testid="account-badge"><User :size="15"/> <span>{{ user.name }}</span></span><button class="button secondary auth-nav-btn" @click="emit('logout')"><LogOut :size="15"/> Sign out</button></template><template v-else><button class="button ghost auth-nav-btn" @click="emit('openAuth','login')"><LogIn :size="15"/> Sign in</button><button class="button secondary auth-nav-btn" @click="emit('openAuth','register')">Create account</button></template><button class="button dark" @click="emit('start',newBlank())"><Plus :size="18"/>Create a design</button></div></header>
  <main class="gallery-main">
   <section v-if="handoffSignIn" class="handoff-banner" aria-label="Design handoff">
    <p>Sign in to open handed-off design in Pixora Studio.</p>
    <button class="button primary" @click="emit('openAuth','login')">Sign in</button>
   </section>
   <section class="hero">
    <div class="hero-copy">
     <span class="hero-badge"><Sparkles :size="14"/> Open-source design studio</span>
     <h1>Make something <em>beautifully yours.</em></h1>
     <p>Create social graphics, posters, and slides in your browser. Start with a canvas or make a template your own.</p>
     <div class="hero-actions">
      <button class="button primary" @click="emit('start',newBlank())">Start with a blank canvas <ArrowUpRight :size="16"/></button>
      <a class="button secondary" href="#templates">Browse templates</a>
     </div>
    </div>
    <div class="hero-art" aria-hidden="true">
     <div class="hero-artboard hero-artboard-rear"><div class="hero-orbit"></div></div>
     <div class="hero-artboard hero-artboard-front">
      <div class="hero-artwork"><strong>Ideas<br>in motion.</strong><i></i></div>
     </div>
     <span class="art-chip art-chip-story">Story <b>9:16</b></span>
     <span class="art-chip art-chip-social">Social post <b>1080 × 1080</b></span>
    </div>
   </section>
   <section class="saved-section">
    <div class="section-heading">
     <h2>{{ user ? 'Your saved designs' : 'Your designs' }}</h2>
     <div v-if="user" class="saved-heading-actions"><span class="quiet">{{ user.email }}</span></div>
     <div v-else class="saved-heading-actions">
      <button class="button secondary" @click="emit('openAuth','register')">Save to account</button>
      <button class="button secondary" @click="emit('resumeLink')"><Link2 :size="16"/> Copy resume link</button>
     </div>
    </div>
    <div class="library-toolbar">
     <input v-model="filters.q" type="search" maxlength="120" placeholder="Search designs" aria-label="Search designs">
     <button class="button secondary compact" :aria-pressed="!filters.folder_id&&!filters.trashed" @click="filter()">All Designs</button>
     <button class="button secondary compact" :aria-pressed="filters.folder_id==='unfiled'" @click="filter('unfiled')">Unfiled</button>
     <button class="button secondary compact" :aria-pressed="filters.trashed" @click="filter('',true)">Trash <span class="library-count">{{ trashedCount }}</span></button>
     <button class="button secondary compact" @click="renameFolder()">New folder</button>
    </div>
    <div v-if="folders.length" class="library-toolbar" aria-label="Folders">
     <div v-for="folder in folders" :key="folder.id" class="library-folder">
      <button class="button secondary compact" :aria-pressed="filters.folder_id===folder.id" @click="filter(folder.id)">{{ folder.name }} <span class="library-count">{{ folder.designs_count }}</span></button>
      <button class="icon-button" :aria-label="'Rename folder '+folder.name" @click="renameFolder(folder.id,folder.name)"><Pencil :size="15"/></button>
      <button class="icon-button" :aria-label="'Delete folder '+folder.name" @click="deleteFolder(folder.id)"><Trash2 :size="15"/></button>
     </div>
    </div>
    <div v-if="saved.length" class="saved-list">
     <article v-for="item in saved" :key="item.id" class="saved-card">
      <component :is="item.deleted_at?'div':'button'" class="saved-open" @click="!item.deleted_at&&emit('open',item.id)">
       <span v-if="item.preview" class="saved-thumb" v-html="savedPreview(item)"></span><span v-else class="saved-icon">P</span>
       <span><strong>{{ item.name }}</strong><small>{{ item.width && item.height ? `${item.width} × ${item.height} · ` : '' }}{{ new Date(item.updated_at).toLocaleDateString() }}</small></span>
       <ArrowUpRight v-if="!item.deleted_at" :size="18"/>
      </component>
      <template v-if="item.deleted_at">
       <button class="button secondary compact" @click="libraryAction('/designs/'+item.id+'/restore','POST')">Restore</button>
       <button class="button secondary compact" @click="forceDelete(item.id)">Delete permanently</button>
      </template>
      <template v-else>
       <select class="library-input" :value="item.folder_id??''" :aria-label="'Move '+item.name+' to folder'" @change="libraryAction('/designs/'+item.id+'/folder','PATCH',{folder_id:($event.target as HTMLSelectElement).value||null})">
        <option value="">Unfiled</option><option v-for="folder in folders" :key="folder.id" :value="folder.id">{{ folder.name }}</option>
       </select>
       <button class="icon-button" :aria-label="'Resize '+item.name+' to another platform'" title="Resize to another platform" @click="emit('resize',item)"><Maximize2 :size="16"/></button>
       <button class="icon-button" :aria-label="'Delete '+item.name" title="Move to Trash" @click="emit('remove',item.id)"><Trash2 :size="16"/></button>
      </template>
     </article>
    </div>
    <p v-else class="saved-empty">{{ filters.q.trim() ? 'No designs match your search.' : filters.trashed ? 'Trash is empty.' : filters.folder_id ? 'No designs in this folder yet.' : 'Your saved designs will appear here.' }}</p>
   </section>
   <section class="featured-section" data-testid="featured-templates"><div class="section-heading"><div><span class="eyebrow">READY TO EDIT</span><h2>Start from a template in one click.</h2></div></div><div class="featured-grid"><button v-for="t in featuredTemplates" :key="t.id" :data-template-id="t.id" class="template-card featured-card" :data-testid="'featured-template-'+t.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')" @click="emit('start',fromTemplate(t))"><div class="template-preview"><div class="template-artwork" v-html="preview(t)"></div><span class="template-overlay" aria-hidden="true">Use template <ArrowUpRight :size="14"/></span></div><div class="template-caption"><div><strong>{{ t.name }}</strong><span>{{ t.category }} · {{ t.width }} × {{ t.height }}</span></div><span class="template-arrow"><ArrowUpRight :size="18"/></span></div></button></div></section>
   <section class="size-section"><fieldset class="size-picker"><legend><span class="eyebrow">START THE RIGHT SIZE</span><strong>Pick a canvas size for a blank design</strong></legend><div class="size-options"><button type="button" v-for="o in sizeOptions" :key="o.id" class="size-option" :class="{active:sizeId===o.id}" :aria-pressed="sizeId===o.id" @click="startWithSize(o.id)"><span class="size-ratio" aria-hidden="true"><i :style="ratioBox(o.width,o.height)"></i></span><span class="size-text"><strong>{{ o.label }}</strong><small>{{ o.width }} × {{ o.height }}</small></span><ArrowUpRight :size="15" class="size-arrow"/></button></div><p class="size-note">Choose a size to open a blank canvas. Templates keep their own size. You can still change the canvas size later in the editor.</p></fieldset></section>
   <section id="templates" class="template-section"><div class="section-heading"><div><span class="eyebrow">A HEAD START FOR EVERY IDEA</span><h2>Find your starting point.</h2></div><label class="search-box"><Search :size="18"/><input v-model="search" type="search" aria-label="Search templates" placeholder="Search templates"></label></div><div class="category-tabs" aria-label="Template categories"><button v-for="cat in ['All','Social','Presentation','Poster','Invitation']" :key="cat" :class="{active:category===cat}" :aria-pressed="category===cat" @click="category=cat">{{ cat==='All'?'All templates':cat }}</button></div><div class="template-grid"><button v-for="t in filtered" :key="t.id" :data-template-id="t.id" class="template-card" @click="emit('start',fromTemplate(t))"><div class="template-preview"><div class="template-artwork" v-html="preview(t)"></div><span class="template-overlay" aria-hidden="true">Use template <ArrowUpRight :size="14"/></span></div><div class="template-caption"><div><strong>{{ t.name }}</strong><span>{{ t.category }} · {{ t.width }} × {{ t.height }}</span></div><span class="template-arrow"><ArrowUpRight :size="18"/></span></div></button><button class="template-card blank-card" @click="emit('start',newBlank())"><div class="blank-preview"><span><Plus :size="30"/></span><strong>A fresh canvas</strong><small>Let your imagination lead.</small></div><div class="template-caption"><div><strong>Start from scratch</strong><span>{{ chosenSize.width }} × {{ chosenSize.height }} · Fully customizable</span></div><ArrowUpRight :size="18"/></div></button></div><div v-if="!filtered.length" class="empty"><p role="status">No templates match these filters.</p><button class="button secondary compact" @click="search='';category='All'">Clear template filters</button></div></section>
   <section class="honest-note"><strong>Your ideas, your files.</strong><p>Pixora is an early open-source design studio. Edit text and shapes, arrange layers, build pages and export real PNGs. Create an account to save designs across browsers, or start as a guest using your browser session, private resume link, or JSON backups. Collaboration, video and AI are not part of this release.</p></section>
  </main><footer class="home-footer"><a class="brand" href="/">pixora<span class="brand-dot">.</span></a><span>Open-source design studio</span></footer>
 </div>
</template>
