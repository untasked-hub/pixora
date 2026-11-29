<script setup lang="ts">
import {computed,ref} from 'vue'
import {STICKER_CATEGORIES,searchStickers,type StickerCategory} from '../design'
const emit=defineEmits<{add:[id:string]}>()
const query=ref(''),category=ref<StickerCategory|''>('')
const results=computed(()=>searchStickers(query.value,category.value||undefined))
</script>
<template>
 <details class="sticker-picker">
  <summary>Icons &amp; stickers</summary>
  <label class="sticker-search">Search stickers<input v-model="query" type="search" placeholder="Try heart, badge, arrow…"></label>
  <label class="sticker-search">Sticker category<select v-model="category" aria-label="Sticker category"><option value="">All categories</option><option v-for="c in STICKER_CATEGORIES" :key="c" :value="c">{{ c }}</option></select></label>
  <p class="microcopy">{{ results.length }} vectors · recolor and resize freely</p>
  <div class="sticker-grid">
   <button v-for="s in results" :key="s.id" type="button" :title="s.label" :aria-label="`Add ${s.label} sticker`" @click="emit('add',s.id)">
    <svg :viewBox="s.viewBox||'0 0 24 24'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="(d,i) in s.paths" :key="i" :d="d"/></svg>
    <span>{{ s.label }}</span>
   </button>
  </div>
  <p v-if="!results.length" class="microcopy">No stickers found. Try another search or category.</p>
 </details>
</template>
<style scoped>
.sticker-picker{margin:16px 0;border-top:1px solid var(--studio-line);padding-top:14px;flex-shrink:0}.sticker-picker summary{cursor:pointer;font-weight:650;font-size:13px;padding:8px 0}.sticker-search{display:grid;gap:5px;font-size:11px;margin:9px 0}.sticker-search input,.sticker-search select{width:100%;min-width:0;padding:8px;border:1px solid var(--studio-line);border-radius:7px;background:var(--studio-control);font:inherit}.sticker-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;max-height:300px;overflow:auto;padding:2px}.sticker-grid button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;border:1px solid var(--studio-line);border-radius:7px;background:var(--studio-control);color:var(--studio-text);min-height:66px;padding:7px 3px;cursor:pointer}.sticker-grid button:hover{background:var(--studio-hover);border-color:var(--studio-accent)}.sticker-grid button:focus-visible{outline:2px solid var(--studio-accent);outline-offset:1px}.sticker-grid svg{width:27px;height:27px}.sticker-grid span{font-size:9px;line-height:1.2;color:var(--studio-secondary);text-align:center}
</style>
