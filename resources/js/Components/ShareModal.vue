<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { roleLabels, type Api, type ShareLink, type ShareRole } from '../collaboration'

const props = defineProps<{ api: Api; designId: string; copyLegacy: () => Promise<void>; revokeLegacy: () => Promise<void> }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const links = ref<ShareLink[]>([])
const role = ref<ShareRole>('view')
const label = ref('')
const hours = ref(0)
const busy = ref(false)
const error = ref('')
const status = ref('')
const manualCopy = ref('')
const fixedEmbed = ref<Partial<Record<string, boolean>>>({})
const path = '/designs/' + props.designId + '/share-links'
const linkUrl = (link: ShareLink) => new URL('/share/' + link.token, location.origin).href

const embedUrl = (link: ShareLink) => new URL('/embed/' + link.token, location.origin).href
function embedSnippet(link: ShareLink) {
  const size = fixedEmbed.value[link.id] ? 'width="640" height="360"' : 'style="width:100%;aspect-ratio:16/9"'
  return `<iframe src="${embedUrl(link)}" ${size} title="Pixora design" loading="lazy"></iframe>`
}

async function copyEmbed(link: ShareLink) {
  try {
    await navigator.clipboard.writeText(embedSnippet(link))
    status.value = 'Embed code copied.'
  } catch {
    status.value = 'Select and copy the embed code from the field.'
  }
}

async function run(action: () => Promise<void>) {
  busy.value = true
  status.value = ''
  error.value = ''
  manualCopy.value = ''
  try { await action() }
  catch (failure) { error.value = (failure as Error).message }
  finally { busy.value = false }
}

async function create() {
  await run(async () => {
    const result = await props.api(path, 'POST', {
      role: role.value,
      label: label.value || null,
      ...(hours.value ? { expires_in_hours: hours.value } : {}),
    })
    links.value.unshift(result.share_link)
    label.value = ''
    status.value = 'Share link created.'
  })
}

async function copyLink(link: ShareLink) {
  const url = linkUrl(link)
  try {
    await navigator.clipboard.writeText(url)
    status.value = 'Link copied.'
    manualCopy.value = ''
  } catch {
    manualCopy.value = url
  }
}

async function changeRole(link: ShareLink, event: Event) {
  const select = event.target as HTMLSelectElement
  const next = select.value
  select.value = link.role
  await run(async () => {
    const result = await props.api(path + '/' + link.id, 'PATCH', { role: next })
    Object.assign(link, result.share_link)
  })
}

async function revoke(link: ShareLink) {
  await run(async () => {
    await props.api(path + '/' + link.id, 'DELETE')
    link.revoked_at = new Date().toISOString()
    status.value = 'Link revoked.'
  })
}

function expiry(link: ShareLink) {
  if (!link.expires_at) return 'Never expires'
  const date = new Date(link.expires_at)
  return (date.getTime() <= Date.now() ? 'Expired ' : 'Expires ') + date.toLocaleString()
}

onMounted(() => {
  dialog.value?.showModal()
  void run(async () => { links.value = (await props.api(path)).share_links })
})
</script>

<template>
  <dialog ref="dialog" class="collaboration-dialog" aria-labelledby="share-title" @cancel.prevent="emit('close')" @click.self="emit('close')">
    <div class="collaboration-dialog-inner">
      <header class="collaboration-heading">
        <h2 id="share-title">Share design</h2>
        <button type="button" class="button secondary compact" @click="emit('close')">Close</button>
      </header>
      <form class="collaboration-form" @submit.prevent="create">
        <label>Link role
          <select v-model="role" autofocus>
            <option v-for="(name, value) in roleLabels" :key="value" :value="value">{{ name }}</option>
          </select>
        </label>
        <label>Label (optional)<input v-model.trim="label" maxlength="120"></label>
        <label>Expiry
          <select v-model.number="hours">
            <option :value="0">Never</option>
            <option :value="24">24 hours</option>
            <option :value="168">7 days</option>
            <option :value="720">30 days</option>
          </select>
        </label>
        <button class="button primary" :disabled="busy">Create link</button>
      </form>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="status" role="status">{{ status }}</p>
      <label v-if="manualCopy">Copy this URL<input :value="manualCopy" readonly @focus="($event.target as HTMLInputElement).select()"></label>
      <ul class="collaboration-list" aria-label="Share links">
        <li v-for="link in links" :key="link.id" class="collaboration-card">
          <div class="collaboration-heading">
            <strong>{{ link.label || 'Untitled link' }}</strong>
            <span class="collaboration-badge">{{ roleLabels[link.role] }}</span>
          </div>
          <p>{{ link.revoked_at ? 'Revoked · ' : '' }}{{ expiry(link) }} · {{ link.access_count }} {{ link.access_count === 1 ? 'view' : 'views' }}</p>
          <div v-if="!link.revoked_at" class="collaboration-actions">
            <button class="button secondary compact" :disabled="!!link.expires_at && new Date(link.expires_at).getTime() <= Date.now()" @click="copyLink(link)">Copy link</button>
            <select :value="link.role" :disabled="busy" :aria-label="'Change role for ' + (link.label || 'untitled link')" @change="changeRole(link, $event)">
              <option v-for="(name, value) in roleLabels" :key="value" :value="value">{{ name }}</option>
            </select>
            <button class="button ghost compact" :disabled="busy" @click="revoke(link)">Revoke</button>
          </div>
          <details v-if="!link.revoked_at && (!link.expires_at || new Date(link.expires_at).getTime() > Date.now())" class="embed-options">
            <summary>Embed</summary>
            <label>Frame size
              <select v-model="fixedEmbed[link.id]">
                <option :value="undefined">Responsive 16:9</option>
                <option :value="true">Fixed 640 × 360</option>
              </select>
            </label>
            <label>Embed code
              <textarea :value="embedSnippet(link)" readonly rows="3" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
            </label>
            <div class="collaboration-actions">
              <button class="button secondary compact" @click="copyEmbed(link)">Copy embed code</button>
              <a class="button ghost compact" :href="embedUrl(link)" target="_blank" rel="noopener" aria-label="Preview embed">Open viewer</a>
            </div>
          </details>
        </li>
      </ul>
      <p v-if="!busy && !links.length">No share links yet.</p>
      <details class="collaboration-card">
        <summary>Legacy remix link</summary>
        <div class="collaboration-actions">
          <button class="button secondary compact" @click="emit('close'); copyLegacy()">Copy legacy remix link</button>
          <button class="button ghost compact" @click="emit('close'); revokeLegacy()">Turn off legacy remix link</button>
        </div>
      </details>
    </div>
  </dialog>
</template>

<style scoped>
.embed-options { margin-top: 12px; }
.embed-options summary { cursor: pointer; margin-bottom: 6px; }
.embed-options label { display: grid; gap: 4px; margin-bottom: 8px; font-size: 13px; }
.embed-options textarea { width: 100%; border: 1px solid var(--studio-line); border-radius: 6px; padding: 6px; font: 12px monospace; }
</style>
