// The same active field list drives the editor, validation, draft and print views.
const yesNo = ['Yes','No'];
const statuses = ['In formation','Registered (not yet operational)','Registered (operational)','In liquidation','In reorganisation or acquisition','In insolvency or bankruptcy','Other'];
const segments = ['Individuals','Corporate clients'];
const stages = ['Initial','Due diligence'];
const today = () => {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
};

function questionnaire(stage, v) {
  const sections = [];
  let list;
  const section = (name, intro) => {
    list = [];
    sections.push({name, intro, list});
  };
  const yes = key => v[key] === 'Yes';
  const heading = label => list.push({kind:'heading',label});
  const note = label => list.push({kind:'note',label});
  const calc = label => list.push({kind:'calc',label});
  function field(key,label,type='text',opts={}) {
    const item = {key,label,type,kind:'field',wide:type==='area'||type==='check', ...opts};
    list.push(item);
    return item;
  }
  const opt = {optional:true};
  const wide = {wide:true};
  const ask = (k,l) => field(k,l,yesNo,wide);
  const detail = (k,l) => field(k,l,'area');
  const explain = (k,l) => { ask(k,l); if(yes(k)) detail(k+'Info','Please provide details'); };
  const other = (k,label='Please specify') => { if(v[k]==='Other') field(k+'Other',label,'text',wide); };
  function repeat(key,name,build,min=1) {
    const count=Math.max(min,Number.isInteger(v[key]) ? v[key] : 0);
    for(let i=0;i<count;i++) {
      list.push({kind:'record',label:name+' '+(i+1),key,index:i,count,min});
      build(key+'.'+i+'.',i);
    }
    list.push({kind:'add',label:name,key,count,min});
  }
  function attachment(k,l) {
    field(k,l,['Attached separately','Previously provided','Not available'],wide);
    if(v[k]) field(k+'Ref',v[k]==='Not available'?'Reason and expected availability':'File name or previous submission reference','text',wide);
  }
  const context = {section,field,ask,yes,heading,detail,note,calc,repeat,wide,v};
  const dd = stage===1;
  section('Company details',dd?'Verify the company details against the initial submission.':'Enter the legal details of the company applying for a correspondent account.');
  if(dd) {
    list.push({kind:'copy'});
    field('initialRef','Initial submission date or reference','text',wide);
    explain('changed','Has any information changed since the initial questionnaire?');
  } else ask('existing','Is the company currently a Papaya client?');
  field('legal','Full legal name','text',wide);
  field('trade','Trading name','text',opt);
  field('country','Country of registration');
  field('status','Company status',statuses,wide);
  other('status');
  if(v.status==='In formation') ask('pending','Are registration details still pending?');
  if(!yes('pending') || v.status!=='In formation'){
    field('reg','Registration number');
    field('regDate','Date of registration','past');
  }
  ask('hasLei','Does the company have a Legal Entity Identifier (LEI)?');
  if(yes('hasLei')) field('lei','LEI','lei',wide);
  detail('model','Business model and intended use of the correspondent account');
  if(!dd) {
    section('Addresses & contact','Use the address on the registration documents. Shared addresses follow any edits to the source.');
    function address(k) {
      field(k+'country','Country');field(k+'region','Region or municipality','text',opt);
      field(k+'city','City or town');field(k+'postal','Postal code','text',opt);
      field(k+'street','Street and building','text',wide);field(k+'office','Office or suite','text',opt);
      return ['street','office','city','region','postal','country'].map(x=>v[k+x]).filter(Boolean).join(', ');
    }
    heading('Registered address');
    const registered=address('registered.');
    let operating;
    for(const k of ['operating','correspondence']) {
      const first=k==='operating';
      heading(first?'Operational address':'Correspondence address');
      field(k,'Use address',first?['Registered address','Other']:['Registered address','Operational address','Other'],wide);
      const full=v[k]==='Other'?address(k+'.'):v[k]==='Operational address'?operating:registered;
      if(v[k] && v[k]!=='Other') calc(full||'Complete the source address above.');
      if(first) operating=full;
    }
    heading('Company contacts');
    field('email','Company email','email');field('phone','Phone with country code','tel');
    field('web','Website','url',opt);field('social','Social profiles','text',opt);
    section('People & legal matters','Add each person separately. Include ongoing matters and proceedings from the past five years.');
    beneficialOwners(false);
    heading('Directors');
    repeat('directors','Director',k=>person(k));
    heading('Money laundering reporting officer (MLRO)');
    ask('mlro','Has an MLRO been appointed?');
    if(yes('mlro')) person('officer.');
    else if(v.mlro==='No') detail('mlroPlan','Explain the arrangements for this function');
    heading('Legal proceedings and restrictions');
    for(const [k,who] of [['cases','the company'],['peopleCases','any director or beneficial owner']]){
      ask(k,'Have legal proceedings, enforcement actions or restrictions affected '+who+' in the past five years, or are any ongoing?');
      if(yes(k)) repeat(k+'List','Matter',p=>{
        if(k==='peopleCases') field(p+'person','Full name and relationship to company','text',wide);
        field(p+'state','Status',['Ongoing','Closed']);field(p+'start','Start date','past');
        detail(p+'details','Authority, reason, obligations and current outcome');
      });
    }
    section('Licences & permissions','Include licences, authorisations and regulatory registrations. Add each permission separately.');
    ask('fi','Is the company a financial institution under EU/EEA definitions?');
    if(yes('fi')){
      field('fiType','Institution type',['Credit institution','Payment institution','Electronic money institution','Crypto-asset service provider','Corporate service provider','Brokerage company','Loan institution','Investment firm','Asset management company','Other'],wide);
      other('fiType');
    }
    ask('lic','Does the company hold any licences, authorisations or regulatory registrations?');
    if(yes('lic')) repeat('permits','Permission',k=>{
      field(k+'type','Permission type',['Licence','Authorisation','Regulatory registration','SRO membership or affiliation','Other']);
      field(k+'state','Current status',['Active or registered','Suspended','Expired','Revoked','Other']);
      other(k+'type');
      if(v[k+'state']&&v[k+'state']!=='Active or registered') detail(k+'reason','Explain the current status');
      field(k+'number','Reference number');field(k+'issued','Date issued','past');
      field(k+'authority','Issuing authority');field(k+'country','Issuing country');
      ask(k+'expires','Does this permission expire?');
      if(yes(k+'expires')) field(k+'expiry','Expiry date','date',{minDate:v[k+'issued']});
      field(k+'url','Regulator’s public record URL','url',opt);
      detail(k+'scope','Authorised services, products and activities');
      ask(k+'passport','Does this permission include passporting rights?');
      if(yes(k+'passport')) field(k+'places','Relevant jurisdictions','text',wide);
    });
    section('Services & markets','Distinguish current operations from planned activity.');
    ask('facing','Does the company provide or plan to provide customer-facing financial services?');
    if(yes('facing'))detail('facingInfo','Describe the customers served');
    ask('sepa','Do you plan to use SEPA payment services?');
    if(v.sepa==='No') detail('instead','Which services do you require?');
    for(const [i,s] of segments.entries()) ask('plan'+i,'Will you serve '+s.toLowerCase()+'?');
    field('otherCustomers','Other client types','text',{wide:true,optional:!(v.plan0==='No'&&v.plan1==='No')});
    ask('eur','Will you use EUR?');
    field('currencies','Other currencies (three-letter codes)','text',{optional:v.eur!=='No',wide:true});
    heading('Geographical coverage');
    ask('operatingNow','Has the company started operating?');
    if(yes('operatingNow')){
      field('markets','Current countries of operation');field('clients','Countries of current clients');
    }
    field('marketsPlan','Planned countries of operation');field('clientsPlan','Countries of prospective clients');
    ask('highRisk','Are any existing or planned clients based in jurisdictions on applicable FATF, EU or other AML/CFT risk lists?');
    if(yes('highRisk')) repeat('exposures','Exposure',k=>{
      field(k+'country','Jurisdiction');field(k+'nature','Exposure',['Existing','Planned','Both']);
      field(k+'list','List and date checked','text',wide);
    });
    initialFlows(context);
  } else {
    field('capital','Share capital','amount');field('currency','Currency (e.g. EUR)','currency');
    field('staff','Employees and contractors','integer');
    heading('Industry and operations');
    field('nace','Primary NACE code and industry','text',wide);
    field('secondary','Additional NACE codes','text',{...opt,...wide});
    explain('extreme','Do you serve clients in industries rated as extreme risk? Include your scoring method and industries.');
    field('operations','Countries of actual operations','text',{...opt,...wide});
    explain('serviceTypes','Do you provide customer-facing financial services? Describe the client types.');
    explain('crossBorder','Do you use EU/EEA passporting rights? Specify jurisdictions.');
    section('Partners & group','Identify current partners and describe any plans that are still in progress.');
    for (const [i,name] of ['Safeguarding','Correspondent banking','Banking as a service','Payment service providers','Crypto or liquidity providers'].entries()){
      const k='partner'+i;
      field(k,name,['Established','None','Planned','Not yet established','Other'],wide);
      if(v[k]==='Established') repeat(k+'List','Partner',p=>field(p+'name',name+' · full legal name','text',wide));
      else if(v[k] && v[k]!=='None') detail(k+'Info',name+' · details');
    }
    heading('Group structure');
    ask('group','Is the company part of a group?');
    if(yes('group')){
      detail('structure','Group structure, connected entities and the company’s role');
      attachment('groupChart','Group chart');
      field('groupCountries','Group countries of operation','text',wide);
    }
    for(const [k,label] of [['subs','Subsidiary'],['branches','Branch or representative office'],['control','Other controlled entity']]){
      ask(k,{subs:'Does the company have any subsidiaries?',branches:'Does the company have branches, representative offices or permanent establishments?',control:'Does the company control or significantly influence other entities?'}[k]);
      if(yes(k)) repeat(k+'List',label,p=>{
        field(p+'name',k==='branches'?'Type and address':'Full legal name');
        field(p+'country','Country');field(p+'reg','Registration or reference number');
        if(k==='subs'){field(p+'share','Ownership (%)','percent');field(p+'tax','Tax jurisdiction');field(p+'ops','Country of operations');}
        if(k==='control')detail(p+'basis','Basis of control and ownership percentage, if applicable');
        field(p+'activity','Nature of activity','text',wide);
      });
    }
    section('Tax & reporting','Add each jurisdiction separately. Specify a reason if a tax number is unavailable.');
    function tax(p){
      field(p+'country','Tax residence');ask(p+'issued','Is a tax identification number (TIN) available?');
      if(yes(p+'issued')) field(p+'tin','TIN');
      if(v[p+'issued']==='No'){
        field(p+'reason','Reason',['Not issued by jurisdiction','Not required to obtain one','Other'],wide);
        other(p+'reason');
      }
    }
    repeat('tax','Tax jurisdiction',tax);
    ask('us','Is the company a U.S. person for tax purposes?');
    if(yes('us'))attachment('w9','W-9');
    field('crs','CRS classification',['Reporting FI','Non-reporting FI','Active NFE','Passive NFE'],wide);
    if(v.crs==='Passive NFE')repeat('controlling','Controlling person',k=>{
      person(k,true);detail(k+'type','Type of control and ownership percentage or other basis');
      repeat(k+'tax','Tax jurisdiction',tax);
    });
    section('People & ownership','Identify the representative, management, beneficial owners and direct shareholders.');
    heading('Authorised contact');
    person('contact.',true);
    field('contact.role','Role');field('contact.id','ID type and number');
    field('contact.email','Email','email');field('contact.phone','Phone','tel');field('contact.address','Address','text',wide);
    heading('Directors and management');
    repeat('directors','Director',k=>{
      field(k+'name','Full name or entity name');field(k+'nationality','Nationality or country of incorporation');
      field(k+'dob','Birth or incorporation date','past');field(k+'tax','Country of tax residence');
      field(k+'number','TIN or registration number','text',opt);detail(k+'role','Role, nature of control and ownership, if applicable');
      field(k+'cv','CV file name or web link','text',wide);
    });
    heading('Authorised signatories');
    repeat('signers','Signatory',k=>{
      person(k,true);field(k+'id','ID type and number');detail(k+'scope','Role and scope of authority');
    });
    beneficialOwners(true);
    heading('Legal shareholders');
    ask('owners','Does the company have direct shareholders?');
    if(yes('owners'))repeat('holders','Shareholder',k=>{
      field(k+'kind','Shareholder type',['Individual','Legal entity'],wide);
      if(v[k+'kind']==='Individual'){person(k,true);field(k+'res','Residence');}
      if(v[k+'kind']==='Legal entity'){
        field(k+'name','Entity name');field(k+'reg','Registration number');field(k+'country','Registration country');field(k+'ops','Country of operations');
        field(k+'control','Nature of control');
      }
      field(k+'share','Share capital (%)','percent');field(k+'votes','Voting rights (%)','percent');
    });
    else if(v.owners==='No') detail('ownerReason','Describe the ownership arrangements');
    if(yes('owners')){
      const shares=list.filter(f=>f.key?.startsWith('holders.')&&f.key.endsWith('.share'));
      const sum=shares.reduce((a,f)=>a+numeric(v[f.key]),0);
      if(Number.isFinite(sum)&&Math.abs(sum-100)>0.01000001)shares.at(-1).problem='Direct shareholdings must total 100% (±0.01).';
      calc('Total share capital: '+fmt(sum)+'%');
    }
    detail('chain','Full chain of ownership and control');
    attachment('chart','Ownership chart');
    ask('pep','Is any listed person a current or former PEP, family member or close associate?');
    if(yes('pep'))repeat('peps','PEP disclosure',k=>{
      field(k+'name','Full name');field(k+'kind','Relationship',['Current PEP','Former PEP','Family','Close associate','Other']);
      other(k+'kind');field(k+'country','Country');detail(k+'role','Role, public office, dates and connection to company');
    });
    dueFlows(context);
    section('AML & governance','Include the relevant entity, authority, date, findings and action taken for every event.');
    explain('penalties','Has the institution ever faced AML/CFT or sanctions penalties or enforcement actions?');
    ask('inspected','Has there been a supervisory AML/CFT or sanctions inspection?');
    if(yes('inspected')){
      field('when','Most recent inspection','past');field('inspection','Status',['Ongoing','Report pending','Report received']);
      findings('inspection.');
    }
    for(const who of ['company',...(yes('group')?['parent company','other group members']:[])]){
      const k='enforce'+who.replaceAll(' ','');
      field(k,'AML/CFT enforcement during the last five years involving the '+who+'?',who==='company'?yesNo:[...yesNo,'Not applicable'],wide);
      if(yes(k))repeat(k+'List','Action',p=>{
        field(p+'entity','Entity and authority');field(p+'date','Action date','past');
        detail(p+'info','Measures imposed and outcome');findings(p);
      });
    }
    explain('ended','Has a correspondent relationship ended over AML/CFT or sanctions concerns? Provide the institution, date and reason.');
    heading('Audits and financial reporting');
    ask('audit','Has the company undergone an internal or external AML/CFT or sanctions audit or review?');
    if(yes('audit')){
      field('auditDate','Most recent audit','past');field('frequency','Review frequency');
      detail('scope','Audit type, scope and findings');findings('audit.');
      attachment('auditReport','Audit report');
    }
    field('nextAudit','Next audit date or planning status','text',wide);
    field('period','Latest financial reporting period','text',wide);
    attachment('financial','Audited statement or balance sheet');
    heading('MLRO and governance');
    ask('mlro','Has an MLRO been appointed?');
    if(yes('mlro')){
      person('officer.');field('officer.role','Position');field('officer.email','Email','email');
      field('officer.phone','Phone','tel');field('officer.months','AML/CFT experience (months)','integer');
      attachment('officer.cv','MLRO CV');
    } else if(v.mlro==='No')detail('mlroPlan','Explain the arrangements for this function');
    ask('committee','Does an AML committee or equivalent body oversee compliance?');
    if(yes('committee'))repeat('members','Member',p=>{field(p+'name','Full name');field(p+'role','Position');});
  }
  section('Review & sign','Check your answers before confirming each statement. Export a PDF and sign it separately.');
  note('Use Save as PDF in the print dialog. Check every page and send the signed file and any attachments through the channel agreed with Papaya. This form does not upload documents.');
  heading('Company and authorised representative declarations');
  declarations.forEach((text,i)=>{
    if(i===10)heading('Representative confirmation');
    field('agree'+i,text,'check');
  });
  field('rep','Full name');field('position','Position');field('completed','Questionnaire completion date','past');
  return sections;

  function person(k,birth=false) {
    field(k+'name','Full name');field(k+'nationality','Nationality');
    if(birth)field(k+'dob','Date of birth','past');
  }
  function beneficialOwners(full) {
    heading('Ultimate beneficial owners (UBOs)');
    ask('ubo','Has the company identified any ultimate beneficial owners?');
    if(yes('ubo')) repeat('ubos','Beneficial owner',k=>{
      person(k,full);field(k+'share','Shares (%)','percent');
      if(full){field(k+'res','Country of residence');field(k+'votes','Voting rights (%)','percent');detail(k+'basis','Basis of control');}
    });
    else if(v.ubo==='No') detail('uboReason','Explain the control structure and reference the ownership chain document');
  }
  function findings(k){
    ask(k+'issues','Were material deficiencies identified?');
    if(yes(k+'issues')){
      detail(k+'details','Affected areas and findings');
      field(k+'status','Remediation',['Completed','Partial','Ongoing','Not started'],wide);
      detail(k+'action','Remediation measures or outstanding plans');
    }
  }
}
