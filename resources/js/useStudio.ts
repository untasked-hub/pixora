import {ref,computed,nextTick,watch} from 'vue'
import {type Design,type Page,fromTemplate,copy,parseDesign,duplicateToPlatform,normalizeLayers} from './design'
export type AuthUser={id:number;name:string;email:string}
export type SavedDesign={id:string;name:string;updated_at:string;width?:number|null;height?:number|null;preview?:Page|null;folder_id?:string|null;deleted_at?:string|null}
export type DesignFolder={id:string;name:string;color:string|null;designs_count:number}
export type DesignFilters={q:string;folder_id:string;trashed:boolean}
export type ApiError=Error&{status:number;errors?:Record<string,string[]>}
export function useStudio(initialUser:AuthUser|null=null){
 const user=ref<AuthUser|null>(initialUser)
 const design=ref<Design>(fromTemplate()),editing=ref(false),pageIndex=ref(0),selected=ref(''),selectedIds=ref<string[]>([]),error=ref(''),docId=ref(''),revision=ref(0),status=ref('Not saved yet')
 const lastSize=ref<{width:number|null;height:number|null}>({width:null,height:null})
 const saved=ref<SavedDesign[]>([]),history=ref<string[]>([]),cursor=ref(0)
 const folders=ref<DesignFolder[]>([]),trashedCount=ref(0)
 const filters=ref<DesignFilters>({q:'',folder_id:'',trashed:false})
 let listingRequest=0
 async function loadDesigns(){
  const request=++listingRequest
  const params=new URLSearchParams({library:'1',q:filters.value.q.trim()})
  if(filters.value.folder_id)params.set('folder_id',filters.value.folder_id)
  if(filters.value.trashed)params.set('trashed','1')
  try {
   const result=await api('/designs?'+params) as {data:SavedDesign[];folders:DesignFolder[];trashed_count:number}
   if(request!==listingRequest)return
   saved.value=result.data
   folders.value=result.folders
   trashedCount.value=result.trashed_count
  } catch(e) {
   if(request===listingRequest)error.value=(e as Error).message
  }
 }
 let filterTimer:ReturnType<typeof setTimeout>|undefined
 watch(filters,()=>{
  listingRequest++
  clearTimeout(filterTimer)
  filterTimer=setTimeout(()=>void loadDesigns(),220)
 },{deep:true})
 watch(user,()=>{
  saved.value=[];folders.value=[];trashedCount.value=0
  filters.value={q:'',folder_id:'',trashed:false}
 })
 async function libraryAction(path:string,method:string,body?:unknown,removedFolder?:string){
  try {
   await api(path,method,body)
   if(path.endsWith('/restore'))notice.value='Design restored.'
   if(path.endsWith('/force'))notice.value='Design permanently deleted.'
   if(removedFolder&&filters.value.folder_id===removedFolder)filters.value.folder_id=''
   await loadDesigns()
  } catch(e) {error.value=(e as Error).message}
 }
 const page=computed(()=>design.value.pages[pageIndex.value]),element=computed(()=>page.value.elements.find(e=>e.id===selected.value)),selectedElements=computed(()=>page.value.elements.filter(e=>selectedIds.value.includes(e.id)||e.id===selected.value))
 const savedLabel=()=>user.value?'Saved to your account':'Saved to this browser session'
 function selectOnly(id:string){selected.value=id;selectedIds.value=id?[id]:[]}
 function toggleSelect(id:string){
  if(!id){selectOnly('');return}
  const list=new Set(selectedIds.value)
  if(selected.value)list.add(selected.value)
  if(list.has(id)){list.delete(id);selectedIds.value=[...list];selected.value=selectedIds.value[selectedIds.value.length-1]||''}
  else{list.add(id);selectedIds.value=[...list];selected.value=id}
 }
 function syncCsrf(token?:string){
  if(!token)return
  const meta=document.querySelector('meta[name="csrf-token"]')
  if(meta)meta.setAttribute('content',token)
 }
 let timer:ReturnType<typeof setTimeout>|undefined,saving:Promise<void>|undefined,epoch=0,lastSaved=''
 async function api(path:string,method='GET',body?:unknown){
  const r=await fetch('/studio-api'+path,{method,credentials:'same-origin',headers:{Accept:'application/json','Content-Type':'application/json','X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.getAttribute('content')||''},...(body?{body:JSON.stringify(body)}:{})})
  if(!r.ok){let j:any={};try{j=await r.json()}catch{}const err=new Error(r.status===419?'Your session expired. Export JSON now, then reload.':j.error||j.message||'The server could not complete that request. Try again.') as ApiError;err.status=r.status;if(j.errors&&typeof j.errors==='object')err.errors=j.errors;throw err}
  return r.status===204?null:r.json()
 }
 const notice=ref('')
 let noticeTimer:ReturnType<typeof setTimeout>|undefined
 watch(notice,(val)=>{clearTimeout(noticeTimer);if(val)noticeTimer=setTimeout(()=>{notice.value=''},5000)})
 function setUser(next:AuthUser|null){user.value=next}
 async function register(payload:{name:string;email:string;password:string;password_confirmation:string}){
  const r=await api('/auth/register','POST',payload)
  syncCsrf(r.csrfToken);user.value=r.user
  await refresh()
  if(editing.value){
   if(!docId.value)await save()
   else if(status.value==='Saved to this browser session')status.value=savedLabel()
  }
  notice.value=r.claimed>0?`Welcome, ${r.user.name}! ${r.claimed} design${r.claimed===1?'':'s'} saved to your account.`:`Welcome, ${r.user.name}! Your designs now save to your account.`
  return r
 }
 async function login(payload:{email:string;password:string}){
  const r=await api('/auth/login','POST',payload)
  syncCsrf(r.csrfToken);user.value=r.user
  await refresh()
  if(editing.value){
   if(!docId.value)await save()
   else if(status.value==='Saved to this browser session')status.value=savedLabel()
  }
  notice.value=r.claimed>0?`Signed in as ${r.user.name}. ${r.claimed} session design${r.claimed===1?'':'s'} saved to your account.`:`Signed in as ${r.user.name}.`
  return r
 }
 async function logout(){
  if(editing.value&&JSON.stringify(design.value)!==lastSaved){try{await save()}catch{}}
  const r=await api('/auth/logout','POST')
  syncCsrf(r.csrfToken);clearTimeout(timer);epoch++;user.value=null;docId.value='';revision.value=0;lastSaved='';editing.value=false;status.value='Not saved yet'
  await refresh()
  notice.value='Signed out. Sign back in anytime to reopen your saved designs.'
 }
 async function refresh(){try{
  const m=location.hash.match(/^#resume=([A-Za-z0-9]{64})$/)
  if(m){window.history.replaceState(null,'',location.pathname+location.search);const r=await api('/resume','POST',{key:m[1]});notice.value=`Resumed ${r.designs} saved design${r.designs===1?'':'s'} on this browser.`}
  const s=location.hash.match(/^#remix=([A-Za-z0-9]{40})$/)
  if(s){window.history.replaceState(null,'',location.pathname+location.search);const r=await api('/shared/'+s[1]+'/remix','POST');await start(parseDesign(r.document),r.id,r.revision);notice.value='You are editing your own copy of a shared design. The original is unchanged.'}
  await loadDesigns()
  try{lastSize.value=await api('/last-size')}catch{lastSize.value={width:null,height:null}}
 }catch(e){error.value=(e as Error).message}}
 async function shareLink(){try{
  if(!docId.value)await save()
  if(!docId.value){error.value='Save the design before sharing it.';return}
  const r=await api('/designs/'+docId.value+'/share','POST');const link=location.origin+'/#remix='+r.token
  try{await navigator.clipboard.writeText(link);notice.value='Remix link copied. Anyone with it can copy this design, but they cannot change your original.'}catch{prompt('Copy your remix link:',link)}
 }catch(e){error.value=(e as Error).message}}
 async function unshare(){if(!docId.value)return;try{await api('/designs/'+docId.value+'/share','DELETE');notice.value='Remix link turned off. Old links no longer work.'}catch(e){error.value=(e as Error).message}}
 async function resumeLink(){try{const r=await api('/resume-key');const link=location.origin+'/#resume='+r.key
  try{await navigator.clipboard.writeText(link);notice.value='Private resume link copied. Anyone with it can open and edit these designs, so keep it safe.'}catch{prompt('Copy your private resume link. Keep it safe:',link)}
 }catch(e){error.value=(e as Error).message}}
 async function save(){
  if(!editing.value)return
  if(saving){await saving;return save()}
  const snapshot=JSON.stringify(design.value);if(snapshot===lastSaved)return
  status.value='Saving…';const generation=epoch
  saving=(async()=>{
   try{const result=await api('/designs'+(docId.value?'/'+docId.value:''),docId.value?'PUT':'POST',{document:JSON.parse(snapshot),revision:revision.value})
    if(generation===epoch){docId.value=result.id;revision.value=result.revision;lastSaved=snapshot;status.value=savedLabel()}
   }catch(e){if(generation===epoch){status.value='Save failed — export a backup';error.value=(e as Error).message}}
  })()
  try{await saving}finally{saving=undefined}
 }
 function schedule(){status.value='Unsaved changes';clearTimeout(timer);timer=setTimeout(()=>void save(),1000)}
 function commit(){normalizeLayers(design.value);const snapshot=JSON.stringify(design.value);if(history.value[cursor.value]!==snapshot){history.value=history.value.slice(0,cursor.value+1);history.value.push(snapshot);if(history.value.length>80)history.value.shift();cursor.value=history.value.length-1}schedule()}
 function travel(delta:number){const target=cursor.value+delta;if(target<0||target>=history.value.length)return;cursor.value=target;design.value=JSON.parse(history.value[target]);pageIndex.value=Math.min(pageIndex.value,design.value.pages.length-1);selectOnly('');schedule()}
 async function start(value:Design,id='',rev=0){
  if(saving){error.value='Please wait for the current save to finish.';return}
  if(editing.value&&JSON.stringify(design.value)!==lastSaved&&!confirm('There are unsaved changes. Export a JSON backup first. Leave anyway?'))return
  clearTimeout(timer);epoch++;design.value=copy(value);docId.value=id;revision.value=rev;lastSaved=id?JSON.stringify(value):'';status.value=id?savedLabel():'Not saved yet';pageIndex.value=0;selectOnly('');editing.value=true;history.value=[JSON.stringify(value)];cursor.value=0;await nextTick();if(!id)schedule()
 }
 async function loadDesign(id:string){
  const result=await api('/designs/'+encodeURIComponent(id))
  await start(parseDesign(result.document),result.id,result.revision)
 }
 async function open(id:string){try{await loadDesign(id)}catch(e){error.value=(e as Error).message}}
 async function home(){
  if(saving){error.value='Saving your work. Please try again in a moment.';return}
  if(JSON.stringify(design.value)!==lastSaved){await save();if(JSON.stringify(design.value)!==lastSaved&&!confirm('Your design is not saved. Export JSON before leaving. Leave anyway?'))return}
  editing.value=false;clearTimeout(timer);await refresh()
 }
 async function removeDesign(id:string){
  if(!confirm('Move this design to Trash?'))return
  try{
   await api('/designs/'+id,'DELETE')
   notice.value='Design moved to Trash.'
   await loadDesigns()
  }catch(e){error.value=(e as Error).message}
 }
 async function duplicateResized(id:string,platformId:string){
  const result=await api('/designs/'+id)
  const resized=duplicateToPlatform(parseDesign(result.document),platformId)
  const created=await api('/designs','POST',{revision:0,document:resized})
  await refresh()
  notice.value=`Duplicated "${resized.name}" (${resized.width} × ${resized.height}).`
  return {id:created.id,name:resized.name,width:resized.width,height:resized.height}
 }
 function unload(e:BeforeUnloadEvent){if(editing.value&&JSON.stringify(design.value)!==lastSaved){e.preventDefault();e.returnValue=''}}
 function dispose(){clearTimeout(timer);clearTimeout(noticeTimer);clearTimeout(filterTimer)}
 return {user,setUser,register,login,logout,notice,resumeLink,shareLink,unshare,design,editing,pageIndex,selected,selectedIds,selectOnly,toggleSelect,selectedElements,error,docId,revision,status,saved,folders,trashedCount,filters,libraryAction,lastSize,history,cursor,page,element,api,refresh,save,commit,travel,start,open,loadDesign,home,removeDesign,duplicateResized,unload,dispose}
}
export type Studio=ReturnType<typeof useStudio>
