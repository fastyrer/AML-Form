const $ = id=>document.getElementById(id);
const esc = value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let answers={}, pageIndex=0, dirty=false, checking=false, touched=new Set();
let sections, issues;
const current=()=>answers;
const activeList=()=>sections[pageIndex].list;
const fields=s=>s.list.filter(item=>item.kind==='field');
const noExpiry='No expiry date';
const personExample=format=>format==='owner'?'Alex Smith, Maltese, 25%':'Alex Smith, Maltese';
// Each name part starts with a letter. Allow diacritics, initials and compound names.
const namePart=/^\p{L}[\p{L}\p{M}]*(?:[’'ʼ‐‑-]\p{L}[\p{L}\p{M}]*)*\.?$/u;
function parsePerson(text,owner){
  const example=personExample(owner?'owner':'person');
  const error=message=>({error:message+' Example: '+example+'.'});
  if(/[\r\n]/.test(text))return error('Use one row per person.');
  const parts=text.trim().match(owner?/^([^,]+),([^,]+),\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*%$/:/^([^,]+),([^,]+)$/);
  if(!parts)return error(owner?'Separate full name, nationality and share with commas. Include the % sign.':'Enter full name and nationality, separated by a comma.');
  const name=parts[1].trim(),nationality=parts[2].trim(),share=parts[3];
  const words=name.split(/\s+/);
  if(words.length<2||!words.every(w=>namePart.test(w)))return error('Enter at least two parts of the full name using letters.');
  if(!nationality.split(/\s+/).every(w=>namePart.test(w))||!/\p{L}.*\p{L}/u.test(nationality))return error('Enter a nationality using letters.');
  if(owner&&!(numeric(share)>0&&numeric(share)<=100))return error('Ownership must be greater than 0% and at most 100%.');
  return {name,nationality,share};
}
function validate(f,v){
  if(f.problem)return f.problem;
  const raw=v[f.key];
  if(f.allowNoExpiry&&raw===noExpiry)return '';
  if(f.type==='check')return raw===true||f.optional?'':'Confirm this statement.';
  const s=String(raw??'').trim();
  if(!s)return f.optional?'':'This field is required.';
  if(f.personFormat)return parsePerson(s,f.personFormat==='owner').error||'';
  if(Array.isArray(f.type)&&!f.type.includes(raw))return 'Choose a listed option.';
  switch(f.type){
    case 'email':if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))return 'Enter a valid email address.';break;
    case 'tel':if(!/^\+?[\d\s().-]+$/.test(s)||!/^\d{7,15}$/.test(s.replace(/\D/g,'')))return 'Enter a phone number with 7–15 digits.';break;
    case 'url':try{if(!['http:','https:'].includes(new URL(s).protocol))throw Error();}catch{return 'Use a full URL starting with https:// or http://.';}break;
    case 'lei':if(!/^[A-Z0-9]{18}\d\d$/i.test(s))return 'Enter a 20-character LEI ending in two digits.';break;
    case 'currency':if(!/^[a-z]{3}$/i.test(s))return 'Enter a three-letter currency code.';break;
    case 'integer':if(!/^\d{1,15}$/.test(s))return 'Enter a non-negative whole number (up to 15 digits).';break;
    case 'percent':case 'amount':
      if(!/^\d{1,13}([.,]\d{1,2})?$/.test(raw))return groupedField(f)?
        'Enter a non-negative number with up to 13 digits and 2 decimals.':'Enter a non-negative number with up to 2 decimals and no thousands separators.';
      if(f.type==='percent'&&numeric(raw)>100)return 'Percentage must be between 0 and 100.';
      break;
    case 'month':
      if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s))return 'Enter a month as YYYY-MM.';
      if(/^(history|current)/.test(f.key)&&s>=today().slice(0,7))return 'Choose a completed month.';
      break;
    case 'past':case 'date':
      if(!/^\d{4}-\d\d-\d\d$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)return 'Enter a valid date.';
      if(f.type==='past'&&s>today())return 'Future dates are not allowed.';
      if(f.minDate&&s<f.minDate)return 'Expiry cannot precede issue.';
      break;
  }
  return '';
}
// Copy linked addresses in order so correspondence can follow the operational address.
// A manual change detaches that address only. Earlier drafts used shorter option labels.
function syncAddresses(v) {
  for(const key of addressTargets){
    if(v[key]==='Registered address')v[key]=registeredChoice;
    if(v[key]==='Operational address')v[key]=operatingChoice;
    const source=addressSources[v[key]];
    if(typeof source!=='string')continue;
    for(const part in addressParts)v[key+'.'+part]=v[source+'.'+part]??'';
  }
}
// Inactive answers are excluded from validation, printing and saved drafts.
function project(values) {
  values={...values};
  const legacyStatuses={'In formation':statuses[0],'In reorganisation or acquisition':statuses[4],'In insolvency or bankruptcy':statuses[5]};
  if(Object.hasOwn(legacyStatuses,values.status))values.status=legacyStatuses[values.status];
  if(stage===0)syncAddresses(values);
  const clean={};
  for(const s of questionnaire(values)) for(const f of s.list) {
    if(f.kind==='add')clean[f.key]=f.count;
    if(f.kind==='field' && f.type!=='message' && Object.hasOwn(values,f.key))clean[f.key]=values[f.key];
  }
  return clean;
}
function update(){
  answers=project(current());
  sections=questionnaire(current());
  issues=sections.map(s=>fields(s).map(f=>({...f,error:validate(f,current())})).filter(f=>f.error));
}
function changed(){
  dirty=true;
  $('status').textContent='Unsaved changes';
}
function resetChecks(){checking=false;touched.clear();}
function edit(key,value){
  current()[key]=value;
  if(!key.startsWith('agree')&&pageIndex!==sections.length-1)
    declarations.forEach((_,i)=>delete current()['agree'+i]);
  changed();
}
function renderNav(){
  document.body.classList.toggle('due',stage===1);
  $('title').textContent=document.title=formTitle;
  $('orientation').hidden=stage===1;
  $('equivalent').textContent=stage===1?'(or the equivalent option depending on your browser)':'(or the equivalent option in your browser)';
  const required=sections.flatMap(fields).filter(f=>!f.optional);
  const completed=required.filter(f=>!validate(f,current())).length;
  $('progress').textContent='Required answers: '+completed+' / '+required.length;
  document.querySelector('nav').innerHTML=sections.map((s,i)=>{
    const done=!issues[i].length, bad=!done&&checking;
    return '<button data-page="'+i+'" class="'+(bad?'bad':'')+'">'+s.name+(done?' ✓':bad?' ('+issues[i].length+')':'')+'</button>';
  }).join('');
  const errors=issues.flat().length;
  $('summary').innerHTML=!checking?'':errors?'<strong>'+errors+' answer'+(errors===1?' needs':'s need')+' attention</strong><div>'+issues.map((arr,i)=>arr.length?'<button class="link" data-jump="'+i+'">'+sections[i].name+' ('+arr.length+')</button>':'').join('')+'</div>':'All active fields pass the form checks. Review the content before signing.';
}
// Measure without the grid's stretch so a shorter answer can shrink the row again.
function fitAnswers(controls){
  for(const el of controls){
    el.style.minHeight='';
    el.style.alignSelf='start';
  }
  const heights=controls.map(el=>el.scrollHeight);
  controls.forEach((el,i)=>{
    el.style.minHeight=heights[i]+'px';
    el.style.alignSelf='';
  });
}
function fitAllAnswers(){
  if(stage===1)fitAnswers([...$('page').querySelectorAll('textarea')]);
}
function draw(focusKey){
  update();renderNav();
  $('page').innerHTML=tableHTML();
  fitAllAnswers();
  if(focusKey)$('f-'+focusKey)?.focus({preventScroll:true});
}
function navigate(i,firstError=false){
  pageIndex=i;
  $('sections').open=false;
  draw();
  const block=$('page').querySelector('[data-section="'+i+'"]');
  const error=firstError&&block.querySelector('[aria-invalid=true]');
  const target=error||block;
  target.focus({preventScroll:true});
  if(!error&&!i)window.scrollTo(0,0);
  else target.scrollIntoView({block:error?'center':'start'});
}
function selectSection(el){
  const block=el.closest('[data-section]');
  if(block)pageIndex=Number(block.dataset.section);
}
$('page').addEventListener('focusin',e=>selectSection(e.target));
function showError(f){
  const err=checking||touched.has(f.key)||f.type==='message'?validate(f,current()):'';
  $('f-'+f.key).setAttribute('aria-invalid',String(!!err));
  $('e-'+f.key).textContent=err;
  $('e-'+f.key).hidden=!err;
}
function inputChanged(e){
  const el=e.target,k=el.dataset.key||el.dataset.perpetual;
  if(!k)return;
  selectSection(el);
  if(el.dataset.perpetual){
    if(el.checked&&current()[k]&&!confirm('Replace the expiry date with “No expiry date”?')){
      el.checked=false;return;
    }
    edit(k,el.checked?noExpiry:'');
    draw();
    const target=el.checked?$('page').querySelector('[data-perpetual="'+k+'"]'):$('f-'+k);
    target.focus({preventScroll:true});
    return;
  }
  const value=el.type==='checkbox'?el.checked:el.hasAttribute('data-grouped')?readGroupedInput(el):el.value;
  if(el.tagName==='SELECT'||el.type==='checkbox'||k.endsWith('.clients')){
    // Only an explicit menu action resets a block. Editing a copied field keeps its siblings.
    if(stage===0&&addressTargets.includes(k)&&value==='Other'){
      for(const part in addressParts){
        const fieldKey=k+'.'+part;
        current()[fieldKey]='';
        touched.delete(fieldKey);
      }
    }
    const nextValues=project({...current(),[k]:value});
    if(stage===0&&addressTargets.includes(k)&&addressSources[value]&&current()[k]==='Other'){
      const replacing=Object.keys(addressParts).some(part=>{
        const key=k+'.'+part;
        return current()[key]&&current()[key]!==nextValues[key];
      });
      if(replacing&&!confirm('Replace the address you entered with the selected address?')){
        el.value=current()[k];return;
      }
    }
    const lost=Object.keys(current()).some(key=>!(key in nextValues)&&current()[key]&&typeof current()[key]!=='number');
    if(lost && !confirm('This change will clear answers that no longer apply. Continue?')){
      if(el.type==='checkbox')el.checked=current()[k]===true;
      else el.value=current()[k]??'';
      return;
    }
  }
  if(stage===1&&k==='holders.0.fromUBO'&&value==='Yes'&&canCopyUBO(current())){
    const changes=shareholderChanges(current());
    if(Object.keys(changes).some(key=>current()[key])&&!confirm('Replace existing shareholder details with the corresponding UBO details?')){
      el.value=current()[k]??'';
      return;
    }
    Object.assign(current(),changes);
  }
  if(stage===1&&current()['holders.0.fromUBO']==='Yes'&&value!==current()[k]&&
      ownerDetails.some(part=>k==='holders.0.'+part||k==='ubos.0.'+part)){
    current()['holders.0.fromUBO']='No';
  }
  const destination=addressTargets.find(target=>k.startsWith(target+'.'));
  if(stage===0&&destination&&value!==current()[k])current()[destination]='Other';
  edit(k,value);
  const old=activeList();
  const confirmed=declarations.some((_,i)=>$('f-agree'+i)?.checked);
  update();
  const next=activeList();
  // Retain the native editing control and caret while entering numbers or text.
  if(el.tagName==='SELECT'||el.type==='checkbox'||old.length!==next.length||next.some((f,i)=>f.key!==old[i].key)){
    const pos=el.selectionStart;
    const top=el.getBoundingClientRect().top;
    draw(k);
    const replacement=$('f-'+k);
    if(replacement)window.scrollBy(0,replacement.getBoundingClientRect().top-top);
    if(pos!=null)$('f-'+k)?.setSelectionRange(pos,pos);
    return;
  }
  if(stage===1&&el.tagName==='TEXTAREA')fitAnswers([el]);
  renderNav();
  for(const f of next)if(f.kind==='field'){
    if(f.countryRow||f.countryShare)$('f-'+f.key).required=!f.optional;
    if(f.key==='holders.0.fromUBO')$('f-'+f.key).value=current()[f.key]??'';
    if(f.key!==k && (f.addressHeading||f.addressPart)){
      const control=$('f-'+f.key), linked=current()[f.key]??'';
      if(control.value!==linked){
        if(f.addressHeading&&linked==='Other'){
          const option=new Option('Other','Other',true,true);
          option.hidden=true;
          control.add(option);
        }else control.value=linked;
      }
      if(f.addressHeading)$('page').querySelector('[data-other="'+f.key+'"]').hidden=linked!=='Other';
    }
    showError(f);
  }
  if(confirmed && pageIndex!==sections.length-1){
    declarations.forEach((_,i)=>{$('f-agree'+i).checked=false;});
    for(const f of fields(sections.at(-1)))showError(f);
  }
  next.forEach((f,i)=>{
    if(f.kind==='calc'&&old[i]?.label!==f.label){
      $('page').querySelector('[data-calc="'+pageIndex+'-'+i+'"]').textContent=f.label;
    }
  });
}
// Backspace and Delete next to a generated space should remove a digit on the same keystroke.
$('page').addEventListener('beforeinput',e=>{
  const el=e.target;
  if(!el.hasAttribute('data-grouped')||el.selectionStart!==el.selectionEnd)return;
  const pos=el.selectionStart;
  if(e.inputType==='deleteContentBackward'&&el.value[pos-1]===' ')el.setSelectionRange(pos-1,pos-1);
  if(e.inputType==='deleteContentForward'&&el.value[pos]===' ')el.setSelectionRange(pos+1,pos+1);
});
$('page').addEventListener('input',inputChanged);
$('page').addEventListener('focusout',e=>{
  const k=e.target.dataset.key;
  if(!k||!e.target.isConnected)return;
  touched.add(k);
  const issue=issues.flat().find(f=>f.key===k);
  if(issue){
    $('e-'+k).hidden=false;$('e-'+k).textContent=issue.error;
    e.target.setAttribute('aria-invalid','true');
  }
});
function removeRecord(item,index){
  if(!confirm('Remove this record and its answers?'))return;
  const p=item.key+'.',v=current(),copy={};
  for(const [key,value] of Object.entries(v)){
    if(!key.startsWith(p)){copy[key]=value;continue;}
    const rest=key.slice(p.length),n=Number(rest.split('.')[0]);
    if(n!==index)copy[p+(n>index?n-1:n)+rest.slice(rest.indexOf('.'))]=value;
  }
  answers=copy;edit(item.key,item.count-1);draw();
}
$('screen').addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  selectSection(b);
  const d=b.dataset;
  if(d.page!=null)navigate(Number(d.page));
  if(d.jump!=null)navigate(Number(d.jump),true);
  if(d.add||d.remove){
    const item=activeList().find(f=>f.kind==='add'&&f.key===(d.add||d.remove));
    if(d.remove)return removeRecord(item,Number(d.index));
    edit(item.key,item.count+1);draw();
    const prefix=item.key+'.'+item.count+'.';
    const f=activeList().find(f=>f.kind==='field'&&f.key.startsWith(prefix));
    if(f)$('f-'+f.key).focus();
  }
});
document.addEventListener('click',e=>{
  if(!$('sections').contains(e.target))$('sections').open=false;
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('sections').open){
    $('sections').open=false;$('sections').querySelector('summary').focus();
  }
});
$('next').onclick=()=>checkAll(true);
$('check').onclick=()=>checkAll(false);
function checkAll(print){
  checking=true;update();
  const i=issues.findIndex(a=>a.length);
  if(i>=0){navigate(i,true);return;}
  if(print){preparePaper();window.print();}
  else navigate(sections.length-1);
}
function preparePaper(){
  update();
  const incomplete=issues.some(a=>a.length);
  $('paper').innerHTML=document.querySelector('.header').outerHTML+
    '<h1 class="title">'+formTitle+'</h1>'+
    (incomplete?'<p class="draftMark">INCOMPLETE DRAFT — DO NOT SUBMIT</p>':'')+
    tableHTML(true)+document.querySelector('.bank').outerHTML;
}
window.addEventListener('beforeprint',preparePaper);
window.addEventListener('afterprint',()=>{$('paper').replaceChildren();});
window.addEventListener('beforeunload',event=>{
  if(dirty){event.preventDefault();event.returnValue='';}
});
draw();
if(stage===1){
  window.addEventListener('resize',fitAllAnswers);
  document.fonts.ready.then(fitAllAnswers);
}
