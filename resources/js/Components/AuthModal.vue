<script setup lang="ts">
import {ref,watch} from 'vue'
import {X,LogIn,UserPlus,ShieldCheck} from 'lucide-vue-next'
import type {ApiError} from '../useStudio'

const props=defineProps<{
 initialMode:'login'|'register'
 onLogin:(payload:{email:string;password:string})=>Promise<unknown>
 onRegister:(payload:{name:string;email:string;password:string;password_confirmation:string})=>Promise<unknown>
}>()
const emit=defineEmits<{close:[]}>()

const mode=ref<'login'|'register'>(props.initialMode)
const name=ref('')
const email=ref('')
const password=ref('')
const passwordConfirmation=ref('')
const busy=ref(false)
const formError=ref('')
const fieldErrors=ref<Record<string,string[]>>({})

watch(()=>props.initialMode,(next)=>{mode.value=next;formError.value='';fieldErrors.value={}})

function switchMode(next:'login'|'register'){
 mode.value=next
 formError.value=''
 fieldErrors.value={}
}

function fieldError(key:string){
 return fieldErrors.value[key]?.[0]||''
}

async function submit(){
 if(busy.value)return
 formError.value=''
 fieldErrors.value={}
 busy.value=true
 try{
  if(mode.value==='login'){
   await props.onLogin({email:email.value.trim(),password:password.value})
  }else{
   await props.onRegister({
    name:name.value.trim(),
    email:email.value.trim(),
    password:password.value,
    password_confirmation:passwordConfirmation.value,
   })
  }
  emit('close')
 }catch(e){
  const err=e as ApiError
  fieldErrors.value=err.errors||{}
  formError.value=err.message||'Could not complete sign in. Please check your details.'
 }finally{
  busy.value=false
 }
}

</script>

<template>
 <div class="modal-backdrop" @click.self="emit('close')">
  <div class="help-modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
   <button type="button" class="icon-button modal-close" @click="emit('close')" aria-label="Close account dialog">
    <X :size="17"/>
   </button>

   <span class="eyebrow">
    <ShieldCheck :size="13"/>
    Pixora Account
   </span>
   <h2 id="auth-modal-title">{{ mode==='login' ? 'Sign in to your account' : 'Create your Pixora account' }}</h2>

   <div class="auth-tabs" role="tablist" aria-label="Account action">
    <button type="button" role="tab" :aria-selected="mode==='login'" :class="{active:mode==='login'}" @click="switchMode('login')">Sign in</button>
    <button type="button" role="tab" :aria-selected="mode==='register'" :class="{active:mode==='register'}" @click="switchMode('register')">Create account</button>
   </div>

   <div v-if="formError" class="auth-alert" role="alert">{{ formError }}</div>

   <form class="auth-form" @submit.prevent="submit">
    <div v-if="mode==='register'" class="auth-field">
     <label for="auth-name">Name</label>
     <input id="auth-name" v-model="name" type="text" autocomplete="name" required maxlength="100" placeholder="Your name"/>
     <small v-if="fieldError('name')" class="auth-field-error">{{ fieldError('name') }}</small>
    </div>

    <div class="auth-field">
     <label for="auth-email">Email</label>
     <input id="auth-email" v-model="email" type="email" autocomplete="email" required maxlength="255" placeholder="you@example.com"/>
     <small v-if="fieldError('email')" class="auth-field-error">{{ fieldError('email') }}</small>
    </div>

    <div class="auth-field">
     <label for="auth-password">Password</label>
     <input id="auth-password" v-model="password" type="password" :autocomplete="mode==='login' ? 'current-password' : 'new-password'" required minlength="8" placeholder="At least 8 characters"/>
     <small v-if="fieldError('password')" class="auth-field-error">{{ fieldError('password') }}</small>
    </div>

    <div v-if="mode==='register'" class="auth-field">
     <label for="auth-password-confirm">Confirm password</label>
     <input id="auth-password-confirm" v-model="passwordConfirmation" type="password" autocomplete="new-password" required minlength="8" placeholder="Repeat password"/>
     <small v-if="fieldError('password_confirmation')" class="auth-field-error">{{ fieldError('password_confirmation') }}</small>
    </div>

    <p class="auth-note">
     {{ mode==='register'
       ? 'Any designs you already created in this browser session will automatically be saved to your new account.'
       : 'Open your saved designs from any browser, or claim any drafts from this session.' }}
    </p>

    <button type="submit" class="button primary auth-submit" :disabled="busy">
     <LogIn v-if="mode==='login'" :size="15"/>
     <UserPlus v-else :size="15"/>
     {{ busy ? (mode==='login' ? 'Signing in…' : 'Creating account…') : (mode==='login' ? 'Sign in' : 'Create account') }}
    </button>
   </form>
  </div>
 </div>
</template>
