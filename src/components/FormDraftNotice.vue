<script setup>
import { ref } from 'vue'
defineProps({ draft:{type:Object,required:true} })
defineEmits(['restore','review'])
const expanded=ref(false)
const formatDate=value=>new Date(value).toLocaleString('zh-HK',{timeZone:'Asia/Hong_Kong',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
</script>
<template>
  <aside v-if="draft.error || draft.activeId || draft.available.length" class="bz-form-drafts" aria-label="未完成草稿">
    <p v-if="draft.error" class="draft-error" role="alert">{{ draft.error }}</p>
    <p v-if="draft.locked" class="draft-error" role="alert">{{ draft.notice }} <button type="button" @click="$emit('review')">開啟紀錄核對</button><button v-if="draft.status==='review'" type="button" @click="draft.unlock()">已核對未儲存，繼續編輯</button></p>
    <p v-else-if="draft.activeId" role="status">{{ draft.notice || '草稿已保留喺呢部裝置，未提交紀錄。' }}</p>
    <button v-if="draft.available.length" type="button" class="draft-list-toggle" :aria-expanded="expanded" @click="expanded=!expanded">另有 {{ draft.available.length }} 份未完成草稿 · {{ expanded?'收起':'繼續填寫' }} <span aria-hidden="true">{{ expanded?'⌃':'⌄' }}</span></button>
    <ul v-if="expanded"><li v-for="record in draft.available" :key="record.id"><div><b>{{ record.title }}</b><small>{{ formatDate(record.saved_at) }} · {{ record.status==='editing'?'未提交':'提交結果待核對' }}</small></div><button type="button" @click="$emit('restore',record)">繼續</button><button type="button" @click="draft.discard(record)">清除</button></li></ul>
  </aside>
</template>
<style>
.bz-form-drafts{margin:0 0 15px;padding:11px 14px;border:1px solid #e4d9bd;border-radius:13px;background:#faf5e8;color:#786647;font-size:12px;line-height:1.6}.bz-form-drafts p{margin:0}.bz-form-drafts button{min-height:36px;border:1px solid #e0d3bd;border-radius:8px;background:#fffdf7;color:#786044;padding:5px 9px;font:inherit;font-weight:700;cursor:pointer}.bz-form-drafts .draft-list-toggle{width:100%;display:flex;justify-content:space-between;border:0;background:transparent;padding:5px 0;text-align:left}.bz-form-drafts ul{list-style:none;margin:7px 0 0;padding:0;max-height:190px;overflow:auto}.bz-form-drafts li{display:flex;gap:7px;align-items:center;padding:9px 0;border-top:1px solid #e9dfca}.bz-form-drafts li>div{flex:1;min-width:0}.bz-form-drafts b,.bz-form-drafts small{display:block;overflow-wrap:anywhere}.bz-form-drafts small{color:#99876d;font-size:10px}.bz-form-drafts .draft-error{color:#a04c39}.bz-form-drafts .draft-error button{margin:6px 5px 0 0}
#app-main .bz-client-form .sticky-action-row .draft-save-next{background:#efe4d6;color:#865a3e;font-size:13px}#app-main .bz-client-form .sticky-action-row>button{flex:1;min-width:0}
</style>
