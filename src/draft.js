// Password and plaintext remain in memory. The file contains a version, salt, IV and ciphertext.
const utf8=new TextEncoder();
const marker=utf8.encode('PAPAYA01');
const randomBytes=n=>crypto.getRandomValues(new Uint8Array(n));
async function fileKey(password,salt){
  const key=await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},key,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encryptDraft(password){
  const salt=randomBytes(16),iv=randomBytes(12);
  const draft={stage,answers,pageIndex};
  if(stage===0)draft.sepaBasis='threeMonthTotals';
  else draft.ddqVersion=4;
  const bytes=utf8.encode(JSON.stringify(draft));
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await fileKey(password,salt),bytes);
  return new Blob([marker,salt,iv,encrypted],{type:'application/octet-stream'});
}
// Convert the former separate Initial fields without changing the saved file.
function upgradeInitial(v){
  for(const [key,val] of Object.entries(v)){
    const match=key.match(/^(officer|directors\.\d+|ubos\.\d+)\.(name|nationality|share)$/);
    if(match){
      const prefix=match[1]+'.';
      const share=v[prefix+'share'];
      const parts=[v[prefix+'name'],v[prefix+'nationality'],share?share+'%':''];
      v[prefix+'summary']??=parts.filter(Boolean).join(', ');
    }
    if(/^permits\.\d+\.expires$/.test(key)&&val==='No')v[key.replace(/expires$/,'expiry')]=noExpiry;
  }
}
async function openDraft(file,password){
  const data=new Uint8Array(await file.arrayBuffer());
  if(!marker.every((v,i)=>data[i]===v))throw Error();
  const key=await fileKey(password,data.slice(8,24));
  const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(24,36)},key,data.slice(36));
  const obj=JSON.parse(new TextDecoder().decode(decoded));
  const legacy=Array.isArray(obj.states)&&Array.isArray(obj.pages);
  // Earlier drafts kept both forms. Only extract the requested one.
  if(!legacy&&obj.stage!==stage)throw new Error('wrongForm');
  const v=legacy?obj.states[stage]:obj.answers;
  const page=legacy?obj.pages[stage]:obj.pageIndex;
  if(!v||typeof v!=='object'||Array.isArray(v))throw Error();
  let rows=0;
  for(const [k,val] of Object.entries(v)){
    if(!/^[a-zA-Z0-9.]+$/.test(k))throw Error();
    if(typeof val==='number'&&Number.isInteger(val)&&val>=0){rows+=val;continue;}
    if(typeof val!=='boolean'&&typeof val!=='string')throw Error();
  }
  if(rows>10000||!Number.isInteger(page)||page<0)throw Error();
  const previousDDQ=stage===1&&(obj.ddqVersion??1)<2;
  const needsRisks=stage===1&&(obj.ddqVersion??1)<3&&v['current.has']==='Yes';
  const reviewAudit=stage===1&&(obj.ddqVersion??1)<4;
  if(stage===0)upgradeInitial(v);
  if(reviewAudit)upgradeAuditDraft(v);
  // Older drafts kept a separate explanation for Other.
  if(stage===1&&v.financial==='Other'&&v.financialOther){
    v.financialDetails=[v.financialDetails,v.financialOther].filter(Boolean).join('\n');
  }
  if(previousDDQ)upgradeDueDraft(v);
  if(needsRisks){
    // An aggregate client count cannot determine a risk distribution.
    const counts=segments.flatMap((segment,i)=>[segment,'Both'].includes(v['current.segments'])?[numeric(v['current.'+i+'.clients'])]:[]);
    if(counts.length&&counts.every(Number.isFinite))v['current.total']=String(counts.reduce((sum,n)=>sum+n,0));
    declarations.forEach((_,i)=>delete v['agree'+i]);
  }
  if(page>=questionnaire(v).length)throw Error();
  // The earlier forecast was a monthly average over a different period.
  // Never reuse those amounts or counts as three-month totals.
  let needsTotals=false;
  if(stage===0&&obj.sepaBasis!=='threeMonthTotals'){
    for(const k of Object.keys(v)){
      if(!/^(history|estimate)\.\d+\.\d+(Amount|Count)$/.test(k))continue;
      if(String(v[k]).trim())needsTotals=true;
      delete v[k];
    }
    if(needsTotals)declarations.forEach((_,i)=>delete v['agree'+i]);
  }
  return {answers:project(v),pageIndex:page,needsTotals,previousDDQ,needsRisks,reviewAudit};
}
let saving;
function showDraftDialog(save){
  if(!crypto.subtle){alert('Encrypted drafts require a browser with Web Crypto support.');return;}
  saving=save;
  $('draftForm').reset();$('draftError').textContent='';
  $('fileLabel').hidden=save;$('file').required=!save;
  $('repeatLabel').hidden=!save;$('repeat').required=save;
  $('pass').minLength=save?12:1;
  $('modalName').textContent=save?'Save encrypted draft':'Open encrypted draft';
  $('draftNote').textContent=save?'This file will contain only this questionnaire. Use at least 12 characters. A lost passphrase cannot be recovered. Keep this file private.':'Choose an .aml-draft file. Opening it replaces this questionnaire in this tab.';
  $('submitDraft').textContent=save?'Download draft':'Open draft';
  $('dialog').showModal();
}
$('save').onclick=()=>showDraftDialog(true);
$('load').onclick=()=>showDraftDialog(false);
$('cancel').onclick=()=>$('dialog').close();
$('dialog').onclose=()=>$('draftForm').reset();
$('dialog').oncancel=e=>{if($('submitDraft').disabled)e.preventDefault();};
$('draftForm').onsubmit=async e=>{
  e.preventDefault();
  const password=$('pass').value;
  if(saving&&password!==$('repeat').value){$('draftError').textContent='Passphrases do not match.';return;}
  $('submitDraft').disabled=$('cancel').disabled=true;
  try{
    if(saving){
      const a=document.createElement('a');
      a.href=URL.createObjectURL(await encryptDraft(password));
      a.download='Papaya-'+(stage?'DDQ':'Initial')+'-'+today()+'.aml-draft';
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      $('status').textContent='Draft download requested';
    }else{
      const data=await openDraft($('file').files[0],password);
      if(dirty&&!confirm('Discard unsaved changes in this questionnaire?'))return;
      answers=data.answers;pageIndex=data.pageIndex;
      resetChecks();navigate(pageIndex);$('status').textContent='Draft opened';
      if(data.previousDDQ)alert('This draft uses the previous DDQ format. Review the company, group and tax details in sections 1 and 2, then reconfirm the declarations. Your original file is unchanged.');
      if(data.needsRisks)alert('Please review the client total, complete the new risk breakdown in section 4.1 and reconfirm the declarations. Your original draft is unchanged.');
      if(data.reviewAudit)alert('Review the forecast geography in 5.3 and the revised questions in Section 6. Previous combined audit details are in Scope. Removed fields remain in the original draft only. Please reconfirm the declarations.');
      if(data.needsTotals)alert('This draft used monthly averages. Please enter the totals for the last and next 3 months as applicable in section 3.3 and reconfirm the declarations. Your original draft is unchanged.');
    }
    dirty=false;$('dialog').close();
  }catch(err){
    $('draftError').textContent=err.message==='wrongForm'?'This draft belongs to a different questionnaire.':saving?'Unable to save draft. Try another current browser.':'Check your passphrase and draft file. Your current answers are unchanged.';
  }finally{$('submitDraft').disabled=$('cancel').disabled=false;}
};
