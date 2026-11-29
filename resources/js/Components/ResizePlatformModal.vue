<script setup lang="ts">
import {ref,computed} from 'vue'
import {X,Maximize2,Copy} from 'lucide-vue-next'
import {PLATFORM_PRESETS,type PlatformPreset} from '../design'
import type {SavedDesign} from '../useStudio'

const props=defineProps<{
 design:SavedDesign
 onResize:(id:string,platformId:string)=>Promise<{id:string;name:string;width:number;height:number}>
}>()
const emit=defineEmits<{
 close:[]
 resized:[result:{id:string;name:string;width:number;height:number}]
}>()

const defaultPreset=computed(()=>{
 return PLATFORM_PRESETS.find(p=>p.width!==props.design.width||p.height!==props.design.height)?.id||PLATFORM_PRESETS[0].id
})

const selectedId=ref<string>(defaultPreset.value)
const openAfter=ref(false)
const busy=ref(false)
const errorMsg=ref('')

const selectedPreset=computed<PlatformPreset>(()=>{
 return PLATFORM_PRESETS.find(p=>p.id===selectedId.value)||PLATFORM_PRESETS[0]
})

function isCurrentSize(p:PlatformPreset){
 return props.design.width===p.width&&props.design.height===p.height
}

function ratioBox(w:number,h:number){
 const k=26/Math.max(w,h)
 return {width:Math.max(6,Math.round(w*k))+'px',height:Math.max(6,Math.round(h*k))+'px'}
}

const previewName=computed(()=>{
 let base=(props.design.name||'').trim()||'Untitled design'
 for(const p of PLATFORM_PRESETS){
  const tag=` (${p.label})`
  if(base.endsWith(tag)&&base.length>tag.length){base=base.slice(0,-tag.length).trimEnd();break}
 }
 const suffix=` (${selectedPreset.value.label})`
 const maxBase=Math.max(1,120-suffix.length)
 return (base.slice(0,maxBase).trimEnd()+suffix).slice(0,120)
})

async function submit(){
 if(busy.value)return
 errorMsg.value=''
 busy.value=true
 try{
  const result=await props.onResize(props.design.id,selectedId.value)
  if(openAfter.value)emit('resized',result)
  emit('close')
 }catch(e){
  errorMsg.value=(e as Error).message||'Could not duplicate and resize this design.'
 }finally{
  busy.value=false
 }
}

</script>

<template>
 <div class="modal-backdrop" @click.self="emit('close')">
  <div class="help-modal resize-modal" role="dialog" aria-modal="true" aria-labelledby="resize-platform-title">
   <button type="button" class="icon-button modal-close" aria-label="Close resize dialog" @click="emit('close')">
    <X :size="17"/>
   </button>

   <span class="eyebrow">
    <Maximize2 :size="13"/>
    Resize to another platform
   </span>
   <h2 id="resize-platform-title">Duplicate for another platform</h2>
   <p class="resize-source">
    From <strong>{{ design.name }}</strong>
    <span v-if="design.width && design.height"> ({{ design.width }} × {{ design.height }})</span>
   </p>

   <div v-if="errorMsg" class="auth-alert" role="alert">{{ errorMsg }}</div>

   <form class="resize-form" @submit.prevent="submit">
    <fieldset class="resize-fieldset">
     <legend class="sr-only">Target platform canvas size</legend>
     <div class="resize-grid">
      <label
       v-for="p in PLATFORM_PRESETS"
       :key="p.id"
       class="resize-option"
       :class="{active:selectedId===p.id}"
      >
       <input v-model="selectedId" type="radio" name="platform-preset" :value="p.id"/>
       <span class="size-ratio" aria-hidden="true"><i :style="ratioBox(p.width,p.height)"></i></span>
       <span class="resize-option-text">
        <strong>
         {{ p.label }}
         <span v-if="isCurrentSize(p)" class="resize-current-tag">Current</span>
        </strong>
        <small>{{ p.platform }} · {{ p.width }} × {{ p.height }}</small>
       </span>
      </label>
     </div>
    </fieldset>

    <p class="resize-preview-note">
     Creates <strong>{{ previewName }}</strong> with your pages and layers scaled to fit. The original design stays unchanged.
    </p>

    <label class="check-label resize-open-check">
     <input v-model="openAfter" type="checkbox"/>
     <span>Open resized copy in editor</span>
    </label>

    <div class="resize-actions">
     <button type="button" class="button secondary" :disabled="busy" @click="emit('close')">Cancel</button>
     <button type="submit" class="button primary" :disabled="busy">
      <Copy :size="15"/>
      {{ busy ? 'Duplicating…' : 'Duplicate & resize' }}
     </button>
    </div>
   </form>
  </div>
 </div>
</template>
