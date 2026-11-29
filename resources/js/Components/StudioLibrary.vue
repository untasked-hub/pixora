<script setup lang="ts">
import {computed,nextTick,ref,watch} from 'vue'
import {CURATED_FONTS} from '../design'
import {applyBrandKit,type BrandKit,type BrandKitInput} from '../editor/brandKit'
import type {Studio} from '../useStudio'

type Asset={id:string;name:string|null;url:string;width:number|null;height:number|null;usage_count:number}
const props=defineProps<{studio:Studio;tab:'media'|'brand';uploading:boolean}>()
const emit=defineEmits<{insert:[asset:{fileId:string;url:string;width:number|null;height:number|null}]}>()
const {api,user,design,page,element,commit,notice}=props.studio
const assets=ref<Asset[]>([]),kits=ref<BrandKit[]>([]),selectedKitId=ref('')
const selectedKit=computed(()=>kits.value.find(kit=>kit.id===selectedKitId.value))
const search=ref(''),renameId=ref(''),renameValue=ref(''),message=ref('')
const draft=ref<BrandKitInput|null>(null),editingId=ref(''),working=ref(false),loading=ref(true)
const kitName=ref<HTMLInputElement|null>(null)
let kitTrigger:HTMLElement|null=null
const selectedLogos=computed(()=>selectedKit.value?.logo_asset_ids.flatMap(id=>{
 const asset=assets.value.find(image=>image.id===id)
 return asset?[asset]:[]
})??[])
let requestNumber=0
watch([()=>props.tab,()=>props.uploading,user,search],([tab,uploading,currentUser],[previousTab,wasUploading,previousUser],onCleanup)=>{
 if(currentUser!==previousUser||tab!==previousTab){
  assets.value=[]
  kits.value=[]
  renameId.value=''
  draft.value=null
  message.value=''
 }
 if(uploading&&wasUploading===false)return
 const timer=setTimeout(()=>void load(),tab==='media'&&search.value?220:0)
 onCleanup(()=>{clearTimeout(timer);requestNumber++})
},{immediate:true})

async function load(){
 const request=++requestNumber
 const tab=props.tab
 loading.value=true
 message.value=''
 try{
  const [images,brands]=await Promise.all([
   api('/media'+(tab==='media'?'?'+new URLSearchParams({q:search.value.trim()}):'')) as Promise<Asset[]>,
   tab==='brand'?api('/brand-kits') as Promise<{data:BrandKit[]}>:Promise.resolve(null),
  ])
  if(request!==requestNumber)return
  assets.value=images
  if(brands){
   kits.value=brands.data
   if(!selectedKit.value)selectedKitId.value=brands.data[0]?.id??''
  }
 }catch(error){if(request===requestNumber)message.value=(error as Error).message}
 finally{if(request===requestNumber)loading.value=false}
}

async function change(path:string,method:string,body?:unknown,done?: (result:any)=>void){
 if(working.value)return
 working.value=true
 message.value=''
 try{
  const result=await api(path,method,body)
  done?.(result)
  await load()
 }catch(error){message.value=(error as Error).message}
 finally{working.value=false}
}
function insert(asset:Asset){
 emit('insert',{fileId:asset.id,url:asset.url,width:asset.width,height:asset.height})
}
function removeAsset(asset:Asset){
 if(confirm('Remove this image from the Media Library?')){
  void change('/media/'+asset.id,'DELETE')
 }
}
async function editKit(kit?:BrandKit){
 kitTrigger=document.activeElement instanceof HTMLElement?document.activeElement:null
 editingId.value=kit?.id??''
 draft.value=kit?{
  name:kit.name,colors:kit.colors.map(color=>({...color})),fonts:{...kit.fonts},
  logo_asset_ids:kit.logo_asset_ids.filter(id=>assets.value.some(asset=>asset.id===id)),is_default:kit.is_default,
 }:{name:'',colors:[],fonts:{heading:'Inter',body:'Inter',accent:null},logo_asset_ids:[],is_default:false}
 await nextTick()
 kitName.value?.focus()
}
function closeKit(){
 draft.value=null
 void nextTick(()=>kitTrigger?.focus())
}
function saveKit(){
 if(!draft.value)return
 void change('/brand-kits'+(editingId.value?'/'+editingId.value:''),editingId.value?'PATCH':'POST',draft.value,result=>{
  closeKit()
  selectedKitId.value=result.data.id
  notice.value='Brand Kit saved.'
 })
}
function removeKit(kit:BrandKit){
 if(confirm('Delete this Brand Kit?'))void change('/brand-kits/'+kit.id,'DELETE')
}
function useColor(hex:string){
 if(element.value){
  if(element.value.locked||element.value.type==='image')return
  element.value.fill=hex
 }else{
  page.value.bg=hex
  page.value.gradient=false
 }
 commit()
}
function useFont(font:string|null|undefined){
 if(!font||element.value?.type!=='text'||element.value.locked)return
 element.value.font=font
 commit()
}
function apply(kit:BrandKit,currentPage:boolean){
 design.value=applyBrandKit(design.value,kit,currentPage?page.value.id:undefined)
 commit()
 notice.value=currentPage?'Brand Kit applied to this page.':'Brand Kit applied to all pages.'
}
</script>

<template>
 <section class="studio-library" :aria-label="tab==='media'?'Media Library':'Brand Kits'">
  <p v-if="message" class="library-error" role="alert">{{ message }}</p>
  <template v-if="tab==='media'">
   <input v-model="search" class="library-input" aria-label="Search media" placeholder="Search media" maxlength="160" type="search">
   <p v-if="loading" role="status">Loading images…</p>
   <p v-else-if="!message&&!assets.length" class="microcopy">{{ search ? 'No matching images.' : 'Uploaded images will appear here.' }}</p>
   <article v-for="asset in assets" :key="asset.id" class="library-asset">
    <img class="library-thumb" :src="asset.url" alt="" loading="lazy">
    <form v-if="renameId===asset.id" class="library-stack" @keydown.esc.stop.prevent="renameId=''" @submit.prevent="change('/media/'+asset.id,'PATCH',{name:renameValue},()=>renameId='')">
     <input v-model.trim="renameValue" class="library-input" aria-label="Image name" required maxlength="160">
     <div class="library-toolbar">
      <button class="button secondary compact" :disabled="working">Save</button>
      <button type="button" class="button ghost compact" @click="renameId=''">Cancel</button>
     </div>
    </form>
    <div v-else class="library-stack">
     <strong class="library-name">{{ asset.name||asset.id }}</strong>
     <small class="microcopy">Used in {{ asset.usage_count }} {{ asset.usage_count===1?'design':'designs' }}</small>
     <div class="library-toolbar">
      <button class="button secondary compact" @click="insert(asset)">Insert</button>
      <button class="button ghost compact" @click="renameId=asset.id;renameValue=asset.name??asset.id">Rename</button>
      <button class="button ghost compact" :disabled="working" @click="removeAsset(asset)">Delete</button>
     </div>
    </div>
   </article>
  </template>
  <template v-else>
   <div class="library-toolbar">
    <select v-if="kits.length" v-model="selectedKitId" class="library-input" aria-label="Brand Kit" @change="draft=null">
     <option v-for="kit in kits" :key="kit.id" :value="kit.id">{{ kit.name }}{{ kit.is_default?' · Default':'' }}</option>
    </select>
    <button class="button secondary compact" :disabled="loading||working" @click="editKit()">New kit</button>
   </div>
   <p v-if="loading" role="status">Loading Brand Kits…</p>
   <form v-if="draft" class="library-stack" aria-label="Brand Kit editor" @submit.prevent="saveKit" @keydown.esc.stop.prevent="closeKit">
    <label>Kit name<input ref="kitName" v-model.trim="draft.name" class="library-input" maxlength="120" required></label>
    <fieldset class="library-stack">
     <legend>Brand colors</legend>
     <div v-for="(color,index) in draft.colors" :key="index" class="library-color">
      <input v-model="color.hex" type="color" :aria-label="'Color '+(index+1)">
      <input v-model.trim="color.name" class="library-input" :aria-label="'Color '+(index+1)+' name'" maxlength="60" required>
      <button type="button" class="button ghost compact" :aria-label="'Remove color '+(index+1)" @click="draft.colors.splice(index,1)">×</button>
     </div>
     <button v-if="draft.colors.length<16" type="button" class="button secondary compact" @click="draft.colors.push({name:'',hex:'#6758bc'})">Add color</button>
    </fieldset>
    <label v-for="role in (['heading','body','accent'] as const)" :key="role" class="brand-font-label">
     {{ role }} font
     <select v-model="draft.fonts[role]" class="library-input" :required="role!=='accent'">
      <option v-if="role==='accent'" :value="null">None</option>
      <option v-for="font in CURATED_FONTS" :key="font.id" :value="font.id">{{ font.label }}</option>
     </select>
    </label>
    <fieldset class="library-stack logo-picker">
     <legend>Logos from Media Library</legend>
     <p v-if="!assets.length" class="microcopy">Upload an image to add a logo.</p>
     <label v-for="asset in assets" :key="asset.id" class="library-logo-choice">
      <input v-model="draft.logo_asset_ids" type="checkbox" :value="asset.id" :disabled="draft.logo_asset_ids.length>=8&&!draft.logo_asset_ids.includes(asset.id)">
      <img :src="asset.url" alt="" loading="lazy">
      <span class="library-name">{{ asset.name||asset.id }}</span>
     </label>
    </fieldset>
    <label><input v-model="draft.is_default" type="checkbox"> Set as default</label>
    <div class="library-toolbar">
     <button class="button primary compact" :disabled="working">Save kit</button>
     <button type="button" class="button ghost compact" @click="closeKit">Cancel</button>
    </div>
   </form>
   <template v-else-if="selectedKit">
    <div class="library-toolbar">
     <button class="button ghost compact" @click="editKit(selectedKit)">Edit</button>
     <button v-if="!selectedKit.is_default" class="button ghost compact" :disabled="working" @click="change('/brand-kits/'+selectedKit.id,'PATCH',{is_default:true})">Set Default</button>
     <button class="button ghost compact" :disabled="working" @click="removeKit(selectedKit)">Delete</button>
    </div>
    <div v-if="selectedKit.colors.length" class="library-toolbar" aria-label="Brand colors">
     <button v-for="(color,index) in selectedKit.colors" :key="index" class="brand-swatch" :style="{backgroundColor:color.hex}" :aria-label="'Apply '+color.name" :title="color.name" :disabled="element?.locked||element?.type==='image'" @click="useColor(color.hex)"></button>
    </div>
    <div class="library-stack" aria-label="Brand fonts">
     <template v-for="(font,role) in selectedKit.fonts" :key="role">
      <button v-if="font" class="button secondary compact brand-font-label" :disabled="element?.type!=='text'||element.locked" @click="useFont(font)">{{ role }} · {{ font }}</button>
     </template>
    </div>
    <div v-if="selectedLogos.length" class="library-toolbar" aria-label="Brand logos">
     <button v-for="logo in selectedLogos" :key="logo.id" class="brand-logo" :aria-label="'Insert '+(logo.name||logo.id)" @click="insert(logo)"><img :src="logo.url" alt=""></button>
    </div>
    <div class="library-stack">
     <strong>Apply Brand Kit</strong>
     <div class="library-toolbar">
      <button class="button secondary compact" @click="apply(selectedKit,true)">Current Page</button>
      <button class="button secondary compact" @click="apply(selectedKit,false)">All Pages</button>
     </div>
    </div>
   </template>
   <p v-else-if="!loading&&!message" class="microcopy">Create a kit to reuse your colors, fonts, and logos.</p>
  </template>
 </section>
</template>
