<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {X} from 'lucide-vue-next'
import type {Studio} from '../useStudio'

type AccessToken = {
 id:number;name:string;abilities:string[];created_at:string;last_used_at:string|null;expires_at:string|null
}
const props=defineProps<{api:Studio['api']}>()
const emit=defineEmits<{close:[]}>()
const allowed=['designs:read','designs:write','templates:read']
const name=ref(''),abilities=ref([...allowed]),expiry=ref<number|null>(null)
const tokens=ref<AccessToken[]>([]),busy=ref(true),error=ref('')
const revealed=ref<{id:number;value:string}|null>(null)
const copied=ref(false)
const quickstart=computed(()=>revealed.value
 ? `export PIXORA_URL="${location.origin}" PIXORA_TOKEN="${revealed.value}"\nnpx pixora templates list`
 : '')
const date=(value:string|null)=>value?new Date(value).toLocaleString():'Never'

async function run(action:()=>Promise<void>){
 busy.value=true
 error.value=''
 try{await action()}catch(e){error.value=(e as Error).message}
 finally{busy.value=false}
}
onMounted(()=>void run(async()=>{tokens.value=(await props.api('/tokens')).data}))
function create(){
 return run(async()=>{
  const result=await props.api('/tokens','POST',{name:name.value,abilities:abilities.value,expires_in_days:expiry.value})
  tokens.value.unshift(result.access_token)
  revealed.value={id:result.access_token.id,value:result.token}
  copied.value=false
  name.value=''
 })
}
function revoke(id:number){
 return run(async()=>{
  await props.api('/tokens/'+id,'DELETE')
  tokens.value=tokens.value.filter(token=>token.id!==id)
  if(revealed.value?.id===id)revealed.value=null
 })
}
async function copy(){
 if(!revealed.value)return
 try{await navigator.clipboard.writeText(revealed.value.value);copied.value=true}
 catch{error.value='Clipboard unavailable. Select the token and copy it manually.'}
}
</script>

<template>
 <div class="modal-backdrop" @click.self="emit('close')">
  <section class="help-modal auth-modal token-modal" role="dialog" aria-modal="true" aria-labelledby="api-tokens-title">
   <button type="button" class="icon-button modal-close" aria-label="Close API & CLI" @click="emit('close')"><X :size="20"/></button>
   <h2 id="api-tokens-title">API &amp; CLI</h2>
   <p v-if="error" class="auth-field-error" role="alert">{{ error }}</p>
   <form class="auth-form" @submit.prevent="create">
    <div class="auth-field">
     <label for="api-token-name">Token name</label>
     <input id="api-token-name" v-model.trim="name" required maxlength="80">
    </div>
    <fieldset class="token-abilities">
     <legend>Abilities</legend>
     <label v-for="ability in allowed" :key="ability" class="check-label">
      <input v-model="abilities" type="checkbox" :value="ability">{{ ability }}
     </label>
    </fieldset>
    <label class="auth-field">Expires after
     <select v-model="expiry" class="export-select">
      <option :value="null">Never</option>
      <option v-for="days in [7,30,90,365]" :key="days" :value="days">{{ days }} days</option>
     </select>
    </label>
    <button class="button primary" :disabled="busy">Create token</button>
   </form>
   <section v-if="revealed" class="token-reveal" aria-label="New API token">
    <p>Copy this token now. It is shown only once.</p>
    <code data-testid="api-token-value">{{ revealed.value }}</code>
    <button type="button" class="button secondary compact" @click="copy">{{ copied?'Copied':'Copy token' }}</button>
    <p>Run this from the Pixora checkout or a workspace with the Pixora CLI installed.</p>
    <pre>{{ quickstart }}</pre>
   </section>
   <h3>Existing tokens</h3>
   <p v-if="!tokens.length && !busy" class="quiet">No API tokens yet.</p>
   <ul class="token-list">
    <li v-for="token in tokens" :key="token.id">
     <strong>{{ token.name }}</strong>
     <div class="token-abilities"><code v-for="ability in token.abilities" :key="ability" class="collaboration-badge">{{ ability }}</code></div>
     <small>Created {{ date(token.created_at) }} · Last used {{ date(token.last_used_at) }} · Expires {{ date(token.expires_at) }}</small>
     <button type="button" class="button secondary compact" :disabled="busy" :aria-label="'Revoke '+token.name" @click="revoke(token.id)">Revoke</button>
    </li>
   </ul>
  </section>
 </div>
</template>
