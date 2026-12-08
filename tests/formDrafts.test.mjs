import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRenderer, nextTick, ref } from 'vue'
import { readFormDrafts, saveFormDraft, removeFormDraft, retailDraftItems, restoreRetailDraftItems } from '../src/formDrafts.js'

const memory=()=>{const values=new Map();return {getItem:key=>values.get(key) || null,setItem:(key,value)=>values.set(key,value)}}
test('drafts are isolated by account and workflow and a new draft preserves older unfinished forms',()=>{
  const storage=memory()
  saveFormDraft(storage,'a','client',{id:'one',data:{name:'A'},saved_at:'2026-12-08T01:00:00Z'})
  saveFormDraft(storage,'a','client',{id:'two',data:{name:'B'},saved_at:'2026-12-08T02:00:00Z'})
  assert.equal(readFormDrafts(storage,'a','client').length,2)
  assert.equal(readFormDrafts(storage,'b','client').length,0)
  assert.equal(readFormDrafts(storage,'a','movement').length,0)
  removeFormDraft(storage,'a','client','two')
  assert.equal(readFormDrafts(storage,'a','client')[0].data.name,'A')
})
test('storage failure and a full draft collection never remove existing drafts',()=>{
  const storage=memory()
  for(let i=0;i<30;i++)saveFormDraft(storage,'a','retail',{id:String(i),data:{name:'saved'},saved_at:String(i)})
  assert.throws(()=>saveFormDraft(storage,'a','retail',{id:'extra',data:{name:'new'}}),/30/)
  assert.equal(readFormDrafts(storage,'a','retail').length,30)
  storage.setItem=()=>{throw new Error('quota')}
  assert.throws(()=>saveFormDraft(storage,'a','retail',{id:'0',data:{name:'changed'}}),/quota/)
  assert.equal(readFormDrafts(storage,'a','retail').find(row=>row.id==='0').data.name,'saved')
})
test('restoring a cart reads current catalogue prices and costs but keeps explicit manual pricing',()=>{
  const saved=retailDraftItems([{id:'p',name:'Product',qty:2,cost:1,price_standard:2,customUnitPrice:90}])
  assert.equal(Object.hasOwn(saved[0],'cost'),false)
  const restored=restoreRetailDraftItems(saved,[{id:'p',name:'Product',cost:70,price_standard:100}],[])
  assert.equal(restored[0].cost,70);assert.equal(restored[0].price_standard,100);assert.equal(restored[0].customUnitPrice,90);assert.equal(restored[0].qty,2)
})
test('missing products and changed flavours remain visible and blocked, while combo costs use current rules',()=>{
  const missing=restoreRetailDraftItems([{id:'gone',name:'Old',qty:1}],[],[])
  assert.equal(missing.length,1);assert.equal(missing[0].draftUnavailable,true)
  const flavor=restoreRetailDraftItems([{id:'p',qty:1,selectedFlavor:'舊味'}],[{id:'p',flavors:['新味'],cost:10}],[])
  assert.equal(flavor[0].draftUnavailable,true)
  const combo=restoreRetailDraftItems([{id:'combo_a_雲呢拿_none',isCombo:true,qty:2,shakeFlavor:'雲呢拿'}],[],[{id:'combo_a',needsShake:true,fixedPrice:150,fixedProfit:70,subItems:[{name:'new',qty:1}]}],['雲呢拿'])
  assert.equal(combo[0].fixedPrice,150);assert.equal(combo[0].subItems[0].name,'new')
})

const source=(await readFile(new URL('../src/useFormDraft.js',import.meta.url),'utf8'))
  .replace("from 'vue'",`from '${new URL('../node_modules/vue/index.mjs',import.meta.url).href}'`)
  .replace("from './formDrafts'",`from '${new URL('../src/formDrafts.js',import.meta.url).href}'`)
  .replace("import { isReadOnlyPreview } from './supabase'",'const isReadOnlyPreview=false')
const {useFormDraft}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
const renderer=createRenderer({createComment:()=>({}),insert(){},remove(){},parentNode:()=>null,nextSibling:()=>null,createElement:()=>({}),createText:()=>({}),setText(){},setElementText(){},patchProp(){}})
function mountedDraft(owner, kind='client'){
  const model=ref({name:''});let draft
  const app=renderer.createApp({setup(){draft=useFormDraft({account:()=>owner.value,kind,snapshot:()=>({...model.value}),meaningful:data=>Boolean(data.name),title:data=>data.name});return()=>null}})
  app.mount({})
  return {model,draft,close:()=>app.unmount()}
}
test('leaving a form saves it and resuming never submits or overwrites another draft',async()=>{
  globalThis.localStorage=memory()
  const first=mountedDraft(ref('owner'))
  first.model.value.name='Customer A';await nextTick();first.close()
  const second=mountedDraft(ref('owner'));assert.equal(second.draft.available.length,1)
  second.model.value.name='Customer B';await nextTick()
  await second.draft.restore(second.draft.available[0],data=>{second.model.value=data})
  assert.equal(second.model.value.name,'Customer A')
  assert.equal(second.draft.records.length,2)
  assert.equal(second.draft.available[0].data.name,'Customer B')
  second.close()
})
test('a submitted draft is locked for review and subsequent form edits cannot overwrite what was sent',async()=>{
  globalThis.localStorage=memory()
  const owner=ref('owner'),form=mountedDraft(owner,'movement')
  form.model.value.name='Original';await nextTick();form.draft.submitted()
  form.model.value.name='Changed while pending';await nextTick();form.close()
  const resumed=mountedDraft(owner,'movement'),record=resumed.draft.available[0]
  assert.equal(record.data.name,'Original');assert.equal(record.status,'review')
  await resumed.draft.restore(record,data=>{resumed.model.value=data})
  assert.equal(resumed.draft.locked,true);assert.equal(resumed.model.value.name,'Original')
  resumed.close()
})
test('confirmed completion removes only its draft and unmount cannot recreate a completed transaction',async()=>{
  globalThis.localStorage=memory()
  const form=mountedDraft(ref('owner'),'retail')
  form.model.value.name='Saved cart';await nextTick();form.draft.submitted(true)
  assert.equal(form.draft.complete(),true);form.close()
  assert.equal(readFormDrafts(localStorage,'owner','retail').length,0)
})
test('changing account cannot save the previous customer form into the next account',async()=>{
  globalThis.localStorage=memory()
  const owner=ref('a'),form=mountedDraft(owner)
  form.model.value.name='Private A';await nextTick();owner.value='b';form.model.value.name='More A';await nextTick();form.close()
  assert.equal(readFormDrafts(localStorage,'b','client').length,0)
  assert.equal(readFormDrafts(localStorage,'a','client')[0].data.name,'Private A')
})
