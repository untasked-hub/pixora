<script setup lang="ts">
import {ref} from 'vue'
import {X} from 'lucide-vue-next'
defineProps<{selectionCount:number}>()
const visible=ref(true)
</script>
<template>
 <aside class="canvas-tips" aria-label="Canvas editing tips">
  <template v-if="visible">
   <p v-if="selectionCount===0">Add text or a shape, then select it on the canvas or in Layers. Shift-click to select multiple layers.</p>
   <p v-else-if="selectionCount===1">Drag to move. Hold Shift while resizing to keep proportions, or while rotating for 15° steps. Hold Alt while moving to bypass snap.</p>
   <p v-else>{{ selectionCount }} layers selected. Drag a selected layer to move them together. Shift-click a layer to remove it from the selection. Escape deselects.</p>
   <button type="button" aria-label="Hide canvas tips" @click="visible=false"><X :size="16"/></button>
  </template>
  <button v-else type="button" @click="visible=true">Show canvas tips</button>
 </aside>
</template>
<style scoped>
.canvas-tips{display:flex;align-items:center;gap:12px;flex-shrink:0;padding:4px 12px;background:rgba(24,24,27,.92);border-block-end:1px solid var(--studio-line);color:var(--studio-secondary);font-size:11px;line-height:1.5}
.canvas-tips p{margin:0;flex:1;min-width:0}
.canvas-tips button{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;min-height:28px;padding:4px;border-radius:4px;color:var(--studio-secondary)}
.canvas-tips button:hover{background:var(--studio-hover);color:var(--studio-text)}
.canvas-tips button:focus-visible{outline:2px solid var(--studio-accent);outline-offset:2px}
</style>
