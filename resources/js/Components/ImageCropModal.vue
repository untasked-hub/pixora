<script setup lang="ts">
import { ref, computed } from 'vue'
import { type Element } from '../design'
import { X, Crop, RotateCcw } from 'lucide-vue-next'

const props = defineProps<{ item: Element; src: string }>()
const emit = defineEmits<{ close: []; apply: [crop: { cropX: number; cropY: number; cropW: number; cropH: number }] }>()

const cropX = ref(Math.round((props.item.cropX ?? 0) * 100))
const cropY = ref(Math.round((props.item.cropY ?? 0) * 100))
const cropW = ref(Math.round((props.item.cropW ?? 1) * 100))
const cropH = ref(Math.round((props.item.cropH ?? 1) * 100))

function clamp() {
  cropX.value = Math.max(0, Math.min(90, cropX.value))
  cropY.value = Math.max(0, Math.min(90, cropY.value))
  cropW.value = Math.max(10, Math.min(100 - cropX.value, cropW.value))
  cropH.value = Math.max(10, Math.min(100 - cropY.value, cropH.value))
}

function setPreset(preset: 'full' | 'square' | 'wide' | 'center') {
  if (preset === 'full') {
    cropX.value = 0; cropY.value = 0; cropW.value = 100; cropH.value = 100
  } else if (preset === 'square') {
    cropX.value = 15; cropY.value = 15; cropW.value = 70; cropH.value = 70
  } else if (preset === 'wide') {
    cropX.value = 0; cropY.value = 18; cropW.value = 100; cropH.value = 64
  } else if (preset === 'center') {
    cropX.value = 10; cropY.value = 10; cropW.value = 80; cropH.value = 80
  }
}

const boxStyle = computed(() => ({
  left: `${cropX.value}%`,
  top: `${cropY.value}%`,
  width: `${cropW.value}%`,
  height: `${cropH.value}%`,
}))

function applyCrop() {
  clamp()
  emit('apply', {
    cropX: +(cropX.value / 100).toFixed(4),
    cropY: +(cropY.value / 100).toFixed(4),
    cropW: +(cropW.value / 100).toFixed(4),
    cropH: +(cropH.value / 100).toFixed(4),
  })
}
</script>

<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <section class="crop-modal" role="dialog" aria-modal="true" aria-labelledby="crop-modal-title" data-testid="image-crop-modal">
      <button class="icon-button modal-close" aria-label="Close crop dialog" @click="emit('close')"><X :size="20" /></button>
      <span class="eyebrow">IMAGE FRAMING</span>
      <h2 id="crop-modal-title">Crop image</h2>
      <div class="crop-stage">
        <img :src="src" alt="Image to crop" class="crop-source" />
        <div class="crop-mask">
          <div class="crop-frame" :style="boxStyle"></div>
        </div>
      </div>
      <div class="crop-presets" role="group" aria-label="Crop presets">
        <button type="button" class="seg-button" @click="setPreset('full')">Full</button>
        <button type="button" class="seg-button" @click="setPreset('center')">Center 80%</button>
        <button type="button" class="seg-button" @click="setPreset('square')">Inset 70%</button>
        <button type="button" class="seg-button" @click="setPreset('wide')">Wide 16:9</button>
      </div>
      <div class="crop-sliders">
        <label>Left ({{ cropX }}%)<input type="range" min="0" max="90" v-model.number="cropX" @input="clamp" aria-label="Crop left" /></label>
        <label>Top ({{ cropY }}%)<input type="range" min="0" max="90" v-model.number="cropY" @input="clamp" aria-label="Crop top" /></label>
        <label>Width ({{ cropW }}%)<input type="range" min="10" :max="100 - cropX" v-model.number="cropW" @input="clamp" aria-label="Crop width" /></label>
        <label>Height ({{ cropH }}%)<input type="range" min="10" :max="100 - cropY" v-model.number="cropH" @input="clamp" aria-label="Crop height" /></label>
      </div>
      <div class="button-row crop-actions">
        <button type="button" class="button secondary" @click="setPreset('full')"><RotateCcw :size="15" />Reset</button>
        <button type="button" class="button primary" data-testid="apply-crop-btn" @click="applyCrop"><Crop :size="15" />Apply crop</button>
      </div>
    </section>
  </div>
</template>
