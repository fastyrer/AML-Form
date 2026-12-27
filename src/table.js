// Display order and headings only. Form keys and applicability come from questionnaire().
// Keep stored answers stable when the display text changes.
function optionText(f,value){
  const options={
    fi:['The Company IS a financial institution','The Company is NOT a financial institution'],
    fiType:['Credit Institution (CI)','Payment Institution (PI)','Electronic Money Institution (EMI)','Crypto-Asset Service Provider (CASP)','Corporate Sevice Provide (CSP), including Trust and Fiduciaries','Brokerage Company (BC)','Loan Institution (LI)','Investment Firm (IF)','Asset Management Company (AMC)','Other'],
    us:['The Company is NOT a U.S. Person for tax purposes','The Company IS a U.S. Person for tax purposes (requires W-9)'],
    crs:['Reporting FI','Non-reporting FI','Active NFE','Passive NFE → Controlling Persons must be listed below'],
    inspection:['Ongoing examination','Examination completed; report pending','Examination completed; report received'],
    group:['No','Yes — please provide details below.'],
    enforceparentcompany:['Yes','No','No applicable'],
    enforceothergroupmembers:['Yes','No','No applicable','Other'],
    subs:['The Company has no subsidiaries','The Company has the following subsidiaries:'],
    branches:['The Company has no branches or representative offices','The Company has the following:'],
    control:['No such entities','Yes — please specify:'],
    committee:['Yes. Please provide details of all AML Committee members','No'],
    pep:['Yes. Please provide details:','No'],
    chart:['Ownership chart attached','Previously provided','Ownership chart not attached'],
    financial:['Finansial statement / balance sheet attached','Finansial statement / balance sheet not attached','Previously provided','Other'],
    'officer.cv':['Yes','Previously provided','No']
  };
  if(stage===1)options.ubo=['The Company has UBOs — please list below:','The Company has no UBOs under the 25% rule (explain control structure and provide the full ownership chain as a separate document)'];
  let labels=options[f.key];
  if(/^partner[0-9]$/.test(f.key))labels=['Yes','No','Planned','Not yet established','Other'];
  if(f.key.endsWith('.reason')&&Array.isArray(f.type))labels=['The jurisdiction does not issue TINs','The entity is not required to obtain a TIN','Other'];
  if(f.key.endsWith('.status')&&Array.isArray(f.type))labels=['Fully remediated','Partially remediated','Remediation ongoing','Not yet remediated'];
  if(f.key.startsWith('holders.')&&f.key.endsWith('.kind'))labels=['Shareholders — Natural Persons','Shareholders — Legal Entities'];
  if(f.key.endsWith('.nature'))labels=['Existing clients','Planned clients','Both'];
  if(f.key.startsWith('permits.')&&f.key.endsWith('.state')&&value==='Active or registered')return 'Active / Registered';
  return labels?.[f.type.indexOf(value)]??value;
}
function fieldLabel(f){
  const text=f.key==='completed'?'Questionnaire Completion Date:':f.label;
  return esc(text)+(/[?:.]$/.test(text)?'':':')+(f.optional&&!f.hideOptional&&!/if applicable|if different/i.test(text)?'<span class="optional"> (optional)</span>':'');
}
function editor(f,accessibleLabel){
  const key=esc(f.key), value=displayValue(f);
  const id='f-'+key;
  const err=(checking||touched.has(f.key)||f.type==='message')?validate(f,current()):'';
  const attrs=' id="'+id+'" data-key="'+key+'"'+(f.optional?'':' required')+
    (groupedField(f)?' data-grouped':'')+
    (accessibleLabel?' aria-label="'+esc(accessibleLabel)+'"':'')+
    (f.placeholder?' placeholder="'+esc(f.placeholder)+'"':'')+
    ' aria-describedby="e-'+key+'" aria-invalid="'+!!err+'"';
  let input;
  if(f.type==='message')input='<span tabindex="-1" id="'+id+'"></span>';
  else if(f.type==='check')input='<p><label class="tick"><input type="checkbox"'+attrs+(value===true?' checked':'')+'>'+esc(f.label)+'</label></p>';
  else if(Array.isArray(f.type)){
    const prompt=f.prompt||(f.addressHeading||f.key==='fi'?'Choose from the list':'Choose your answer');
    // A native select only emits input on a changed selection. Keep Other selectable again.
    const reselect=f.addressHeading&&value==='Other';
    input='<select'+attrs+'><option value="">'+prompt+'</option>'+
      f.type.map(s=>'<option value="'+esc(s)+'" '+(s===value&&!reselect?'selected':'')+'>'+esc(optionText(f,s))+'</option>').join('')+
      (reselect?'<option hidden selected value="Other">Other</option>':'')+'</select>';
    if(stage===1&&value&&(f.wrap||['group','subs','branches','control','tax.0.reason','us','crs'].includes(f.key))){
      // Native selects truncate long choices. Keep the native control over its wrapping label.
      input='<div class="wrapped-choice"><span aria-hidden="true">'+esc(optionText(f,value))+'</span>'+input+'</div>';
    }
  }else if(f.type==='area'){
    const hint=f.personFormat?' placeholder="'+personExample(f.personFormat)+'"':'';
    input='<textarea maxlength="16000" rows="1"'+hint+attrs+'>'+esc(value)+'</textarea>';
  }else{
    const type=f.type==='past'?'date':['email','tel','url','date','month'].includes(f.type)?f.type:'text';
    const range=f.type==='past'?' max="'+today()+'"':f.minDate?' min="'+esc(f.minDate)+'"':'';
    const mode=['amount','percent'].includes(f.type)?' inputmode="decimal"':f.type==='integer'?' inputmode="numeric"':'';
    const perpetual=f.allowNoExpiry&&value===noExpiry;
    input='<input autocomplete="off" type="'+type+'" maxlength="1000"'+mode+range+attrs+(perpetual?' disabled':'')+' value="'+(perpetual?'':esc(value))+'">';
    if(f.allowNoExpiry)input+='<label class="tick expiry"><input type="checkbox" data-perpetual="'+key+'"'+(perpetual?' checked':'')+'>'+noExpiry+'</label>';
  }
  const error='<div class="error" id="e-'+key+'"'+(err?'':' hidden')+'>'+esc(err)+'</div>';
  if(f.type==='check'||f.type==='message')return input+error;
  return '<div class="cell-editor">'+input+error+'</div>';
}
function printedValue(f){
  let value=displayValue(f);
  if(!value&&f.optional&&f.printBlank)return '<p class="printed"></p>';
  if(Array.isArray(f.type)&&value)value=optionText(f,value);
  if(f.type==='check')value=value===true?'Yes':f.optional?'No':'Not confirmed';
  if(['date','past'].includes(f.type)&&value&&value!==noExpiry)value=value.split('-').reverse().join('/');
  return '<p class="printed">'+esc(value||'Unanswered')+'</p>';
}
function fullRow(content,cls='',tag='td'){
  return '<tr class="'+cls+'"><'+tag+' colspan="7"><p>'+content+'</p></'+tag+'></tr>';
}
function questionRow(f,print){
  if(print&&(f.screenOnly||f.type==='message'||(!current()[f.key]&&f.optional&&!f.printBlank&&f.type!=='check')))return '';
  const label=fieldLabel(f);
  if(!print && ['check','message'].includes(f.type))return '<tr><td colspan="7">'+editor(f)+'</td></tr>';
  if(print&&f.type==='check')return fullRow('<b>'+(current()[f.key]?'☑':'☐')+'</b>&nbsp; '+esc(f.label));
  const title=print?label:'<label for="f-'+esc(f.key)+'">'+label+'</label>';
  const cls=Array.isArray(f.type)?'td_select':'answer';
  const labelClass=f.followUp?'follow-up':'grey_field';
  return '<tr'+(print&&String(current()[f.key]).length>260?' class="long"':'')+'><td class="'+labelClass+'"><p>'+title+
    '</p></td><td colspan="6" class="'+cls+'">'+(print?printedValue(f):editor(f))+'</td></tr>';
}
function countryRow(country,share,print){
  if(print&&country.optional)return '';
  if(print)return '<tr class="country-row"><td>'+printedValue(country)+'</td><td colspan="6"><p>'+
    (current()[share.key]?esc(current()[share.key])+'%':'Unanswered')+'</p></td></tr>';
  const context=country.countryRow;
  return '<tr class="country-row"><td class="answer"><div class="country-name">'+
    '<label for="f-'+esc(country.key)+'">Country name:</label>'+editor(country,context+' name')+
    '</div></td><td class="answer" colspan="6"><div class="country-percent">'+
    editor(share,context+' '+share.label)+'<span aria-hidden="true">%</span></div></td></tr>';
}
function matrixRow(label,columns,print){
  const span=6/columns.length;
  const cells=columns.map(({field,context,text})=>{
    if(!field)return '<th colspan="'+span+'"><p>'+esc(text)+'</p></th>';
    return '<td class="answer" colspan="'+span+'">'+(print?printedValue(field):editor(field,context+' '+field.label))+'</td>';
  });
  return '<tr class="matrix"><td class="grey_field"><p>'+esc(label)+'</p></td>'+cells.join('')+'</tr>';
}
function tableHTML(print=false){
  let html='<table><colgroup><col class="question"><col span="6"></colgroup>';
  let chapter=0,sub=0;
  function heading(label,description){
    const suffix=description?' <span class="section-description">'+esc(description)+'</span>':'';
    return fullRow(chapter+'.'+(++sub)+' &nbsp; '+esc(label)+suffix,'subsection','th');
  }
  for(const [index,s] of sections.entries()){
    html+='<tbody data-section="'+index+'"'+(print?'':' tabindex="-1"')+'>';
    const list=s.list.slice();
    function calculation(item){
      const id=index+'-'+s.list.indexOf(item);
      return fullRow('<span data-calc="'+id+'">'+esc(item.label)+'</span>','calc');
    }
    if(index===0&&!stage)html+=questionRow(list.shift(),print);
    const title=chapters[index];
    if(title){
      sub=0;
      html+=fullRow((++chapter)+' &nbsp; '+esc(title.toUpperCase()),'section','th');
    }
    if(index===0)html+=heading('Basic Company Details');
    else if(s.name==='SEPA summary')html+=heading('SEPA Transactions');
    if(s.name==='Review & sign'&&!print)html+=fullRow(esc(s.intro),'note');
    if(s.name==='Actual activity')html+=heading('Client Base');
    for(let i=0;i<list.length;i++){
      const f=list[i],label=esc(f.label),key=esc(f.key);
      if(f.addressHeading){
        const caption=chapter+'.'+(++sub)+' &nbsp; '+label;
        const left=print?caption:'<label for="f-'+key+'">'+caption+'</label>';
        html+='<tr class="subsection"><th><p>'+left+'</p></th><td class="td_select" colspan="6">'+(print?printedValue(f):editor(f))+'</td></tr>';
        if(!print||current()[f.key]==='Other')html+='<tr class="note" data-other="'+key+'"'+(current()[f.key]==='Other'?'':' hidden')+'><td colspan="7"><p>Other - please specify:</p></td></tr>';
        continue;
      }
      if(f.paired){
        const reason=list[++i];
        const prompt=print?label:'<label for="f-'+key+'">'+label+'</label>';
        html+='<tr class="paired"><td class="grey_field" rowspan="2"><p>'+prompt+'</p></td>'+
          '<td class="td_select" colspan="6">'+(print?printedValue(f):editor(f))+'</td></tr>'+
          '<tr><td class="answer" colspan="6">'+(print?printedValue(reason):editor(reason,reason.label))+'</td></tr>';
        continue;
      }
      if(f.layout?.segment===true){
        html+=fullRow(label,'segment','th');
        continue;
      }
      if(f.layout?.sepaPart){
        html+=fullRow('3.3.'+f.layout.sepaPart+' &nbsp; '+label,'subsection','th');
        continue;
      }
      if(f.layout?.sepaTotals){
        const columns=f.layout.plan?['Forecasted total volume (EUR)','Forecasted total number of transactions']:['Total volume (EUR)','Total number of transactions'];
        html+=fullRow(esc(f.layout.segment),'segment','th');
        html+=matrixRow(f.label,columns.map(text=>({text})),print);
        for(const direction of sides)html+=matrixRow(direction+' SEPA transactions:',[list[++i],list[++i]].map(field=>({field,context:f.layout.segment+' '+f.label})),print);
        continue;
      }
      if(f.countryRow){
        html+=countryRow(f,list[++i],print);
        continue;
      }
      if(f.layout?.tiers){
        const {tiers,instructions,rows,railName}=f.layout;
        html+='<tr class="matrix"><td rowspan="2" class="grey_field"><p><i>'+esc(instructions)+'</i></p></td>'+
          '<th class="risk-segment" colspan="6"><p>'+label+'</p></th></tr>'+
          '<tr class="matrix">'+tiers.map(tier=>'<th colspan="2"><p>'+esc(tier.toLowerCase())+' risk</p></th>').join('')+'</tr>';
        for(const calculatedLabel of rows){
          if(!calculatedLabel){
            const columns=tiers.map(tier=>({field:list[++i],context:[f.label,tier+' risk',railName].filter(Boolean).join(' ')}));
            html+=matrixRow(columns[0].field.label,columns,print);
            continue;
          }
          html+='<tr class="matrix"><td class="grey_field"><p>'+esc(calculatedLabel)+'</p></td>';
          for(const tier of tiers){
            const item=list[++i];
            html+='<td colspan="2" class="risk-share"><p data-calc="'+index+'-'+i+'">'+esc(item.label)+'</p></td>';
          }
          html+='</tr>';
        }
        continue;
      }
      switch(f.kind){
        case 'field':html+=questionRow(f,print);break;
        case 'heading':
          if(f.label==='DECLARATION')html+=fullRow((++chapter)+' &nbsp; DECLARATION','section','th');
          else if(f.layout?.child)html+=fullRow(chapter+'.'+sub+'.'+f.layout.child+' &nbsp; '+label,f.layout.group?'subsection group-heading':'subsection','th');
          else {
            if(f.layout?.sub)sub=f.layout.sub-1;
            html+=heading(f.label,f.layout?.description);
          }
          break;
        case 'groupNotice':html+=fullRow(label,'group-notice');break;
        case 'inactive':
          html+='<tr><td class="grey_field"><p>'+label+'</p></td><td colspan="6"><p>'+esc(f.value)+'</p></td></tr>';
          break;
        case 'note':if(!print||f.print)html+=fullRow(label,'note');break;
        case 'calc':html+=calculation(f);break;
        case 'record':{
          if(stage===1&&f.count===1&&['directors','signers','ubos','holders'].includes(key))break;
          const removeLabel=f.index===f.count-1?({ubos:'Remove last UBO',directors:'Remove last director'}[key]||'Remove'):'Remove';
          const remove=!print&&f.count>f.min?'<button data-remove="'+key+'" data-index="'+f.index+'">'+removeLabel+'</button>':'';
          html+=fullRow(label+remove,'rowhead','th');
          break;
        }
        case 'add':{
          const addLabel={ubos:'Add another UBO',directors:'Add another director',permits:'Add another licence / authorisation / regulatory registration (if applicable).'}[key]||'Add new '+(f.inline?label:label.toLowerCase());
          const remove=f.inline&&f.count>f.min?'<button class="row-button" data-remove="'+key+'" data-index="'+(f.count-1)+'">Remove last '+label+'</button>':'';
          if(!print)html+=fullRow('<button class="row-button" data-add="'+key+'">'+addLabel+'</button>'+remove,'actions');
          break;
        }
      }
    }
    html+='</tbody>';
  }
  if(print)html+='<tbody><tr><td class="grey_field"><p>Client’s representative: Signature</p></td><td class="signature" colspan="6"></td></tr></tbody>';
  return html+'</table>';
}
