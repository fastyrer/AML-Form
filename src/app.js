const $ = id=>document.getElementById(id);
const esc = value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let states=[{},{}], stage=0, pages=[0,0], dirty=false, checking=false, touched=new Set();
let sections, issues;
const current=()=>states[stage];
const activeList=()=>sections[pages[stage]].list;
const fields=s=>s.list.filter(item=>item.kind==='field');
function validate(f,v){
  if(f.problem)return f.problem;
  const raw=v[f.key];
  if(f.type==='check')return raw===true||f.optional?'':'Confirm this statement.';
  const s=String(raw??'').trim();
  if(!s)return f.optional?'':'This field is required.';
  if(Array.isArray(f.type)&&!f.type.includes(raw))return 'Choose a listed option.';
  switch(f.type){
    case 'email':if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))return 'Enter a valid email address.';break;
    case 'tel':if(!/^\+?[\d\s().-]+$/.test(s)||!/^\d{7,15}$/.test(s.replace(/\D/g,'')))return 'Enter a phone number with 7–15 digits.';break;
    case 'url':try{if(!['http:','https:'].includes(new URL(s).protocol))throw Error();}catch{return 'Use a full URL starting with https:// or http://.';}break;
    case 'lei':if(!/^[A-Z0-9]{18}\d\d$/i.test(s))return 'Enter a 20-character LEI ending in two digits.';break;
    case 'currency':if(!/^[a-z]{3}$/i.test(s))return 'Enter a three-letter currency code.';break;
    case 'integer':if(!/^\d{1,15}$/.test(s))return 'Enter a non-negative whole number (up to 15 digits).';break;
    case 'percent':case 'amount':
      if(!/^\d{1,13}([.,]\d{1,2})?$/.test(raw))return 'Enter a non-negative number with up to 2 decimals and no thousands separators.';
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
// Keep only reachable answers. Inactive branches are also excluded from exported drafts.
function project(index,values) {
  const clean={};
  for(const s of questionnaire(index,values)) for(const f of s.list) {
    if(f.kind==='add')clean[f.key]=f.count;
    if(f.kind==='field' && f.type!=='message' && Object.hasOwn(values,f.key))clean[f.key]=values[f.key];
  }
  return clean;
}
function update(){
  states[stage]=project(stage,current());
  sections=questionnaire(stage,current());
  issues=sections.map(s=>fields(s).map(f=>({...f,error:validate(f,current())})).filter(f=>f.error));
}
function changed(){
  dirty=true;
  $('status').textContent='Unsaved changes';
}
function resetChecks(){checking=false;touched.clear();}
function edit(key,value){
  current()[key]=value;
  if(!key.startsWith('agree')&&pages[stage]!==sections.length-1)
    declarations.forEach((_,i)=>delete current()['agree'+i]);
  changed();
}
function renderNav(){
  const page=pages[stage];
  $('stages').innerHTML=stages.map((s,i)=>'<button data-stage="'+i+'" aria-pressed="'+(i===stage)+'">'+s+'</button>').join('');
  const required=sections.flatMap(fields).filter(f=>!f.optional);
  const completed=required.filter(f=>!validate(f,current())).length;
  $('progress').innerHTML='<div class="between"><b>Required answers</b><span>'+completed+' / '+required.length+'</span></div><progress aria-label="Required answers completed" value="'+completed+'" max="'+required.length+'"></progress>';
  document.querySelector('nav').innerHTML=sections.map((s,i)=>{
    const done=!issues[i].length, bad=!done&&checking;
    return '<button data-page="'+i+'" class="'+(done?'done':bad?'bad':'')+'" '+(i===page?'aria-current="step"':'')+'><span>'+(done?'✓':bad?'!':i+1)+'</span>'+s.name+'</button>';
  }).join('');
  const nav=document.querySelector('nav'),btn=nav.children[page];
  if(nav.scrollWidth>nav.clientWidth)nav.scrollLeft=btn.offsetLeft-nav.firstElementChild.offsetLeft;
  const errors=issues.flat().length;
  $('summary').innerHTML=!checking?'':errors?'<strong>'+errors+' answer'+(errors===1?' needs':'s need')+' attention</strong><div>'+issues.map((arr,i)=>arr.length?'<button class="link" data-jump="'+i+'">'+sections[i].name+' ('+arr.length+')</button>':'').join('')+'</div>':'All active fields pass the form checks. Review the content before signing.';
  $('back').hidden=page===0;
  $('next').textContent=page===sections.length-1?'Print / Save PDF':'Continue →';
}
function control(f) {
  const k=esc(f.key), value=current()[f.key]??'';
  const id='f-'+k, err=checking||touched.has(f.key)||f.type==='message'?validate(f,current()):'';
  const desc=' aria-describedby="e-'+k+'" aria-invalid="'+!!err+'"';
  const attrs=' id="'+id+'" data-key="'+k+'" '+(f.optional?'':'required')+desc;
  const label=esc(f.label)+(f.optional&&f.type!=='check'?'<small>Optional</small>':'');
  let field='';
  if(f.type==='message') field='<span tabindex="-1" id="'+id+'"></span>';
  else if(f.type==='check')field='<label class="tick"><input type="checkbox"'+attrs+(value===true?' checked':'')+'><span>'+label+'</span></label>';
  else {
    field='<label for="'+id+'">'+label+'</label>';
    if(Array.isArray(f.type)){
      field+='<select'+attrs+'><option value="">Select an option</option>'+f.type.map(s=>'<option '+(s===value?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select>';
    }else if(f.type==='area')field+='<textarea maxlength="16000" rows="3"'+attrs+'>'+esc(value)+'</textarea>';
    else{
      const type=f.type==='past'?'date':['email','tel','url','date','month'].includes(f.type)?f.type:'text';
      const range=f.type==='past'?' max="'+today()+'"':f.minDate?' min="'+esc(f.minDate)+'"':'';
      const mode=['amount','percent'].includes(f.type)?' inputmode="decimal"':f.type==='integer'?' inputmode="numeric"':'';
      field+='<input autocomplete="off" type="'+type+'" maxlength="1000"'+mode+range+attrs+' value="'+esc(value)+'">';
    }
  }
  return '<div class="field '+(f.wide?'wide':'')+'">'+field+'<div class="error" id="e-'+k+'"'+(err?'':' hidden')+'>'+esc(err)+'</div></div>';
}
function itemHTML(item){
  const k=esc(item.key),label=esc(item.label);
  switch(item.kind){
    case 'field':return control(item);
    case 'heading':return '<h3>'+label+'</h3>';
    case 'record':return '<div class="rowhead">'+label+(item.count>item.min?'<button data-remove="'+k+'" data-index="'+item.index+'">Remove</button>':'')+'</div>';
    case 'add':return '<button data-add="'+k+'">+ Add '+label.toLowerCase()+'</button>';
    case 'copy':return '<button id="copy" '+(!states[0].legal?'disabled':'')+'>Copy matching answers from Initial</button>';
    default:return '<div class="'+item.kind+'">'+label+'</div>';
  }
}
function draw(focusKey){
  update();renderNav();
  const i=pages[stage],s=sections[i];
  $('page').innerHTML='<div class="eyebrow">'+stages[stage]+' &nbsp; / &nbsp; Section '+(i+1)+' of '+sections.length+'</div><h2>'+s.name+'</h2><p class="sub">'+s.intro+' All fields are required unless marked optional.</p><div class="grid">'+s.list.map(itemHTML).join('')+'</div>';
  if(focusKey)$('f-'+focusKey)?.focus({preventScroll:true});
}
function navigate(i,firstError=false){
  pages[stage]=i;draw();
  const f=firstError&&issues[i][0];
  const target=f?$('f-'+f.key):$('main');
  target.focus({preventScroll:true});
  if(f)target.scrollIntoView({block:'center'});
  else window.scrollTo(0,0);
}
function inputChanged(e){
  const el=e.target,k=el.dataset.key;
  if(!k)return;
  const value=el.type==='checkbox'?el.checked:el.value;
  if(el.tagName==='SELECT'||el.type==='checkbox'||k.endsWith('.clients')){
    const nextValues=project(stage,{...current(),[k]:value});
    const lost=Object.keys(current()).some(key=>!(key in nextValues)&&current()[key]&&typeof current()[key]!=='number');
    if(lost && !confirm('This change will clear answers that no longer apply. Continue?')){
      if(el.type==='checkbox')el.checked=current()[k]===true;
      else el.value=current()[k]??'';
      return;
    }
  }
  edit(k,value);
  const old=activeList();
  update();
  const next=activeList();
  // Retain the native editing control and caret while entering numbers or text.
  if(el.tagName==='SELECT'||el.type==='checkbox'||old.length!==next.length||next.some((f,i)=>f.key!==old[i].key)){
    const pos=el.selectionStart;
    draw(k);
    if(pos!=null)$('f-'+k)?.setSelectionRange(pos,pos);
    return;
  }
  renderNav();
  const nodes=document.querySelector('.grid').children;
  next.forEach((f,i)=>{
    if(f.kind==='calc')nodes[i].textContent=f.label;
    if(f.kind==='field'){
      const err=checking||touched.has(f.key)?validate(f,current()):'';
      $('f-'+f.key).setAttribute('aria-invalid',String(!!err));
      $('e-'+f.key).textContent=err;
      $('e-'+f.key).hidden=!err;
    }
  });
}
$('page').addEventListener('input',inputChanged);
$('page').addEventListener('focusout',e=>{
  const k=e.target.dataset.key;
  if(!k||!e.target.isConnected)return;
  touched.add(k);
  const issue=issues[pages[stage]].find(f=>f.key===k);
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
  states[stage]=copy;edit(item.key,item.count-1);draw();
}
function copyInitial(){
  const from=states[0],to=states[1];
  if(!from.legal)return;
  if(to.legal&&from.legal!==to.legal){alert('The company names differ. Review both questionnaires first.');return;}
  if(!confirm('Copy company details, directors, beneficial owners and MLRO from Initial? Existing records will be kept. Review the copied answers.'))return;
  const shared=new Set(['legal','trade','country','status','statusOther','pending','reg','regDate','hasLei','lei','model','mlro','mlroPlan','ubo','uboReason']);
  const personal=['directors','ubos','officer'];
  const skip=personal.filter(p=>Object.keys(to).some(k=>k.startsWith(p+'.')&&to[k]));
  for(const [k,value] of Object.entries(from)){
    if(!shared.has(k)&&!personal.some(p=>k===p||k.startsWith(p+'.')))continue;
    if(skip.some(p=>k===p||k.startsWith(p+'.')))continue;
    if((!to[k]||personal.includes(k))&&!/^(agree|completed|rep$|position$)/.test(k))to[k]=value;
  }
  edit('legal',to.legal);draw();
}
$('screen').addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const d=b.dataset;
  if(d.stage!=null){stage=Number(d.stage);resetChecks();navigate(pages[stage]);}
  if(d.page!=null)navigate(Number(d.page));
  if(d.jump!=null)navigate(Number(d.jump),true);
  if(b.id==='copy')copyInitial();
  if(d.add||d.remove){
    const item=activeList().find(f=>f.kind==='add'&&f.key===(d.add||d.remove));
    if(d.remove)return removeRecord(item,Number(d.index));
    edit(item.key,item.count+1);draw();
    const prefix=item.key+'.'+item.count+'.';
    const f=activeList().find(f=>f.kind==='field'&&f.key.startsWith(prefix));
    if(f)$('f-'+f.key).focus();
  }
});
$('back').onclick=()=>navigate(pages[stage]-1);
$('next').onclick=()=>{
  if(pages[stage]<sections.length-1)return navigate(pages[stage]+1);
  checkAll(true);
};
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
  const v=current();
  const incomplete=issues.some(a=>a.length);
  let html='<img alt="Papaya" src="'+$('logo').src+'"><h1>'+stages[stage]+' questionnaire · Correspondent Account Services</h1>';
  if(incomplete)html+='<p class="draftMark">INCOMPLETE DRAFT — DO NOT SUBMIT</p>';
  html+='<p>'+esc(v.legal)+' · Form 0.1 · '+today()+'</p>';
  for(const [i,s] of sections.entries()){
    html+='<h2>'+(i+1)+'. '+s.name+'</h2>';
    for(const f of s.list){
      const t=esc(f.label);
      if(f.kind==='heading'||f.kind==='record')html+='<h3>'+t+'</h3>';
      if(f.kind==='calc')html+='<p class="answer">'+t+'</p>';
      if(f.kind!=='field'||f.type==='message')continue;
      let value=v[f.key];
      if(f.type==='check')value=value===true?'Yes':f.optional?'No':'Not confirmed';
      if(!value&&f.optional)continue;
      if(['date','past'].includes(f.type)&&value)value=value.split('-').reverse().join('/');
      const layout=String(value).length>260?'narrative':f.label.length<78?'compact':'';
      html+='<div class="answer '+layout+'"><b>'+t+'</b><div>'+esc(value||'Unanswered')+'</div></div>';
    }
  }
  $('paper').innerHTML=html+'<div class="signature">Authorised representative’s signature ____________________________<br>Date ____________________</div><p>Papaya Ltd · 31 Sliema Road, Gzira, GZR1637, Malta · C55146</p>';
}
window.addEventListener('beforeprint',preparePaper);
window.addEventListener('afterprint',()=>{$('paper').replaceChildren();});
window.addEventListener('beforeunload',event=>{
  if(dirty){event.preventDefault();event.returnValue='';}
});
draw();
