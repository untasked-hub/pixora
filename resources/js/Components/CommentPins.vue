<script setup lang="ts">
import { computed } from 'vue'
import { canvasAnchor, pagePins, type Anchor, type DesignComment } from '../collaboration'

const props = defineProps<{
  comments: DesignComment[]; pageIndex: number; width: number; height: number;
  selected: string; pinMode: boolean; anchor: Anchor | null;
}>()
const emit = defineEmits<{ select: [comment: DesignComment]; place: [anchor: Anchor] }>()
const pins = computed(() => pagePins(props.comments, props.pageIndex))
const position = (x: number, y: number) => ({
  left: 100 * x / props.width + '%',
  top: 100 * y / props.height + '%',
})

function place(event: MouseEvent) {
  const surface = event.currentTarget as HTMLElement
  emit('place', canvasAnchor(event, surface.getBoundingClientRect(), props.width, props.height))
}
</script>

<template>
  <div class="comment-pin-overlay">
    <button v-if="pinMode" class="comment-pin-surface" aria-label="Place a comment pin on the canvas" @click="place"
      @keydown.enter.prevent="emit('place', { anchor_x: width / 2, anchor_y: height / 2 })"
      @keydown.space.prevent="emit('place', { anchor_x: width / 2, anchor_y: height / 2 })"></button>
    <template v-else>
      <button v-for="(pin, index) in pins" :key="pin.comment.id" class="comment-pin"
        :class="{ 'comment-pin-resolved': pin.comment.resolved_at }" :style="position(pin.x, pin.y)"
        :aria-label="'Comment pin ' + (index + 1)" :aria-pressed="selected === pin.comment.id" @click="emit('select', pin.comment)">
        {{ index + 1 }}
      </button>
    </template>
    <span v-if="anchor" class="comment-pin comment-pin-draft" :style="position(anchor.anchor_x, anchor.anchor_y)" aria-hidden="true">{{ pins.length + 1 }}</span>
  </div>
</template>
