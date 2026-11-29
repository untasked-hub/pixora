<script setup lang="ts">
import {nextTick, ref} from 'vue'
import {AlertTriangle, Circle, Eye, EyeOff, ImagePlus, Pencil, Square, Type} from 'lucide-vue-next'
import type {Element} from '../design'

defineProps<{layers: Element[]; selectedIds: string[]; clippedIds: Set<string>}>()
const emit = defineEmits<{
  select: [id: string, extend: boolean]
  rename: [layer: Element, name: string]
  visibility: [layer: Element]
}>()

const editing = ref('')
const draft = ref('')
const input = ref<HTMLInputElement[]>()
const renameButton = ref<HTMLButtonElement>()

async function beginRename(layer: Element, event: MouseEvent) {
  renameButton.value = event.currentTarget as HTMLButtonElement
  draft.value = layer.name ?? ''
  editing.value = layer.id
  await nextTick()
  input.value?.[0]?.select()
}

async function finishRename(layer: Element, save: boolean, restoreFocus = false) {
  if (editing.value !== layer.id) return
  editing.value = ''
  if (save) emit('rename', layer, draft.value)
  if (restoreFocus) {
    await nextTick()
    renameButton.value?.focus()
  }
}
</script>

<template>
  <div class="layers-list">
    <div v-for="layer in [...layers].reverse()" :key="layer.id" class="layer-entry">
      <input
        v-if="editing === layer.id"
        ref="input"
        v-model="draft"
        :aria-label="'Rename ' + layer.name"
        @blur="finishRename(layer, true)"
        @keydown.enter.prevent="finishRename(layer, true, true)"
        @keydown.escape.stop.prevent="finishRename(layer, false, true)"
      >
      <button
        v-else
        type="button"
        class="layer-row"
        :class="{active: selectedIds.includes(layer.id)}"
        @click="emit('select', layer.id, $event.shiftKey)"
      >
        <Type v-if="layer.type === 'text'" :size="16"/>
        <ImagePlus v-else-if="layer.type === 'image'" :size="16"/>
        <Circle v-else-if="layer.type === 'ellipse'" :size="16"/>
        <Square v-else :size="16"/>
        <span>{{ layer.name }}</span>
        <AlertTriangle
          v-if="clippedIds.has(layer.id)"
          :size="14" class="layer-clip-icon" title="Text overflows box"
        />
      </button>
      <button type="button" class="icon-button" :aria-label="'Rename ' + layer.name" @click="beginRename(layer, $event)">
        <Pencil :size="14"/>
      </button>
      <button type="button" class="icon-button" :aria-label="(layer.visible === false ? 'Show ' : 'Hide ') + layer.name" @click="emit('visibility', layer)">
        <EyeOff v-if="layer.visible === false" :size="16"/>
        <Eye v-else :size="16"/>
      </button>
    </div>
    <p v-if="!layers.length" class="empty microcopy">Your canvas is ready.<br>Add your first element above.</p>
  </div>
</template>
