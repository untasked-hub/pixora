<script setup lang="ts">
import { computed, ref } from 'vue'
import { parseDesign, svg } from '../design'

const props = defineProps<{ token: string; document: unknown; assets: Record<string, string> }>()
const design = computed(() => props.document ? parseDesign(props.document) : null)
const page = ref(0)
const tokenPath = encodeURIComponent(props.token)
const drawing = computed(() => design.value && svg(design.value, design.value.pages[page.value], props.assets))
</script>

<template>
  <main class="embed-view">
    <div v-if="design" class="embed-canvas" role="img" :aria-label="design.name" v-html="drawing"></div>
    <div v-else class="embed-message" role="status">Shared design unavailable</div>
    <footer>
      <label v-if="design && design.pages.length > 1">Page
        <select v-model.number="page">
          <option v-for="(item, index) in design.pages" :key="item.id" :value="index">{{ index + 1 }} / {{ design.pages.length }}</option>
        </select>
      </label>
      <a :href="'/share/' + tokenPath" target="_blank" rel="noopener">Made with Pixora</a>
    </footer>
  </main>
</template>

<style scoped>
.embed-view { display: grid; grid-template-rows: minmax(0, 1fr) auto; height: 100dvh; background: #f5f4f9; color: #29263c; }
.embed-canvas { display: grid; place-items: center; overflow: hidden; padding: 8px; }
.embed-canvas :deep(svg) { width: 100%; height: 100%; display: block; }
.embed-message { display: grid; place-items: center; }
footer { display: flex; justify-content: flex-end; align-items: center; gap: 12px; padding: 4px 10px; font-size: 12px; }
a { color: inherit; text-decoration: underline; }
select { font: inherit; }
</style>
