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
  const bytes=utf8.encode(JSON.stringify({states,stage,pages}));
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await fileKey(password,salt),bytes);
  return new Blob([marker,salt,iv,encrypted],{type:'application/octet-stream'});
}
async function openDraft(file,password){
  const data=new Uint8Array(await file.arrayBuffer());
  if(!marker.every((v,i)=>data[i]===v))throw Error();
  const key=await fileKey(password,data.slice(8,24));
  const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(24,36)},key,data.slice(36));
  const obj=JSON.parse(new TextDecoder().decode(decoded));
  if(![0,1].includes(obj.stage)||!Array.isArray(obj.states)||obj.states.length!==2||!Array.isArray(obj.pages)||obj.pages.length!==2)throw Error();
  obj.states=obj.states.map((v,i)=>{
    if(!v||typeof v!=='object'||Array.isArray(v))throw Error();
    let rows=0;
    for(const [k,val] of Object.entries(v)){
      if(!/^[a-zA-Z0-9.]+$/.test(k))throw Error();
      if(typeof val==='number'&&Number.isInteger(val)&&val>=0){rows+=val;continue;}
      if(typeof val!=='boolean'&&typeof val!=='string')throw Error();
    }
    if(rows>10000||!Number.isInteger(obj.pages[i])||obj.pages[i]<0||obj.pages[i]>=questionnaire(i,v).length)throw Error();
    return project(i,v);
  });
  return obj;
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
  $('draftNote').textContent=save?'Both questionnaires will be saved in one file. Use at least 12 characters. A lost passphrase cannot be recovered. Keep this file private.':'Choose an .aml-draft file and enter its passphrase. Opening it replaces both questionnaires in this tab.';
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
      a.download='Papaya-'+today()+'.aml-draft';
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      $('status').textContent='Draft download requested';
    }else{
      const data=await openDraft($('file').files[0],password);
      if(dirty&&!confirm('Discard unsaved changes in both questionnaires?'))return;
      states=data.states;stage=data.stage;pages=data.pages;
      resetChecks();navigate(pages[stage]);$('status').textContent='Draft opened';
    }
    dirty=false;$('dialog').close();
  }catch{
    $('draftError').textContent=saving?'Unable to save draft. Try another current browser.':'Check your passphrase and draft file. Your current answers are unchanged.';
  }finally{$('submitDraft').disabled=$('cancel').disabled=false;}
};
