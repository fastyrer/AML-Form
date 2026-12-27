const stage=1;
const formTitle='Due Diligence Questionnaire for the Correspondent Account Services Product';
const chapters=['General Information About the Company','','Tax Residency & CRS Self-Certification','Ownership, Management and Control Structure','Actual Clients and Flows Breakdown','Forecast of Clients and Flows','AML/CFT and Sanctions Inspections and Sanctions-Related Enforcement Actions','Signatures & Declarations'];

function formQuestions(context){
  const {section,field,ask,yes,heading,detail,note,repeat,wide,v,other,getList,calc,attachment,explain,opt}=context;
  field('capital',"Share capital amount (please specify the amount and currency):",'text',{placeholder:'for example EUR 100 000'});
  field('staff',"Current number of employees and/or independent contractors working for your company:",'integer');
  detail('model','Description of the business model, including the role of the Correspondent Account Services product in the overall business model:');
  heading("NACE / Industry Classification");
  field('nace',"Please indicate the relevant NACE code(s) and corresponding industry classification: / Please indicate the relevant NACE code(s) and corresponding industry classification under the EU classification of economic activities:",'area',wide);
  field('secondary',"If applicable, please indicate any additional/secondary NACE code(s) related to other business activities, products, or services conducted by the Company:",'area',{...opt,...wide});
  explain('extreme',"Does your company serve clients from \"extreme\" risk industries?","If yes - please provide the description of your scoring and the list of industries:");
  section('Partners & group','Identify current partners and describe any plans that are still in progress.');
  heading('Financial and Banking Partners');
  note('Please provide your banking partner(s):');
  const partnerTypes=[
    ['Safeguarding partner','Please provide your banking partner(s) for safeguarding accounts:'],
    ['Correspondent Banking','Please list your partner banks for correspondent accounts:'],
    ['Banking-as-a-Service','Please list your partner banks for Banking-as-a-Service (BaaS) arrangements:'],
    ['Payment Service Providers','Please list your payment service providers:'],
    ['Crypto / Liquidity Providers','Please list your crypto and liquidity providers:']
  ];
  for(const [i,[name,prompt]] of partnerTypes.entries()){
    const k='partner'+i;
    field(k,name,['Established','None','Planned','Not yet established','Other'],wide);
    if(v[k]==='Established') repeat(k+'List','Partner',p=>field(p+'name',prompt,'area',{...wide,placeholder:'Full legal name'}));
    else if(v[k] && v[k]!=='None') detail(k+'Info',"If “Other / Planned / Not yet established” — please specify:");
  }
  heading("Authorised Representative as contact person");
  field('contact.name','Full name:');
  field('contact.role','Position / Role:');
  field('contact.id','Identification document (type & number):');
  field('contact.phone','Contact phone number:','tel');
  field('contact.dob','Date of birth (DD/MM/YYYY):','past');
  field('contact.address','Аddress:','text',wide);
  field('contact.email','E-mail address:','email');

  // The original DDQ starts with one record and adds further records at the end.
  function records(key,label,build){
    const count=Math.max(1,Number.isInteger(v[key])?v[key]:0);
    for(let i=0;i<count;i++){
      if(i)note('New '+label);
      build(key+'.'+i+'.');
    }
    getList().push({kind:'add',label,key,count,min:1,inline:true});
  }
  const noYes=['No','Yes'];
  heading('Subsidiaries, Branches, Representative Offices');
  field('group','Is the Company part of a group?',noYes,wide);
  if(yes('group')){
    heading('Group Structure Overview',{child:1,group:true});
    detail('structure','Please provide a description of the corporate group to which the Company belongs, including all entities directly or indirectly owned, controlled, or otherwise legally connected with the Company:');
    detail('groupDescription','Description of the group structure:');
    field('groupRole','Position / Role:');
    field('groupChart','Corporate structure chart attached:',['Yes','No','Previously provided'],wide);

    heading('Subsidiaries (Companies directly or indirectly owned or controlled)',{child:2,group:true});
    field('subs','Does the Company have any subsidiaries?',noYes,wide);
    if(yes('subs'))records('subsList','subsidiary',p=>{
      field(p+'name','Name of the subsidiary:');
      field(p+'country','Country of registration:');
      field(p+'reg','Registration number:');
      field(p+'share','% of ownership:','percent');
      field(p+'activity','Type of activity:');
      field(p+'tax','Tax Country:');
      field(p+'ops','Country of actual operations:');
    });

    heading('Branches, Representative Offices, Permanent Establishments',{child:3,group:true});
    field('branches','Does the Company have any branches, representative offices, or permanent establishments?',noYes,wide);
    if(yes('branches'))records('branchesList','branch',p=>{
      field(p+'name','Type (Branch / RO / PE):');
      field(p+'country','Country:');
      field(p+'address','Address:','area');
      field(p+'reg','Registration/reference number:');
      field(p+'activity','Nature of activities:');
    });

    heading('Other Entities Under Control or Significant Influence',{child:4,group:true});
    note('(Entities where the Company holds voting rights, economic rights, board control, or other form of decisive influence)');
    field('control','Does the Company have any other entities under its control or significant influence?',noYes,wide);
    if(yes('control'))records('controlList','entity',p=>{
      field(p+'name','Name of entity:');
      field(p+'reg','Registration Number:');
      field(p+'country','Country:');
      detail(p+'basis','Basis of control (shares / voting rights / contractual / other):');
      detail(p+'ownership','Ownership % or control description:');
      field(p+'activity','Activity:');
    });

    heading('Countries where the Group operates',{child:5,group:true});
    detail('groupCountries','Please list all countries where the Company or any entity within the group conducts actual business activities:');
  }

  section('Tax Residency & CRS Self-Certification','');
  heading('Tax Residency of the Company');
  field('tax.0.country','Country of tax residency (please indicate all applicable countries, separated by commas):','area');
  const tin=field('tax.0.tin','Tax Identification Number (TIN):','area',{optional:!!v['tax.0.reason'],hideOptional:true});
  if(!v['tax.0.reason']&&!String(v[tin.key]??'').trim())tin.problem='Enter a TIN or select a reason below.';
  field('tax.0.reason','If no TIN is available, select the applicable reason:',
    ['Not issued by jurisdiction','Not required to obtain one','Other'],{optional:true,hideOptional:true,prompt:'Choose from the list'});
  other('tax.0.reason','If other, please specify:');

  heading('FATCA Status');
  field('us','Please select one:',noYes,wide);
  heading('CRS Classification');
  field('crs','Please select the applicable CRS classification to the Company:',['Reporting FI','Non-reporting FI','Active NFE','Passive NFE'],wide);
  if(v.crs==='Passive NFE'){
    heading('CRS — Controlling Persons (only if Passive NFE)');
    note('If the Company is a Passive NFE, list ALL controlling persons (UBOs):');
    records('controlling','UBO',p=>{
      field(p+'name','Full name:');
      field(p+'dob','Date of birth:','past');
      field(p+'tax.0.country','Country of tax residence:');
      field(p+'tax.0.tin','TIN:');
      detail(p+'ownership','Ownership % or control description:');
      field(p+'type','Type of control:');
    });
  }
  section('People & ownership','Identify management, beneficial owners and direct shareholders.');
  heading("Directors / Members of the Management");
  note('Please list all directors, board members, or persons with executive authority.');
  repeat('directors','Director',k=>{
    field(k+'name',"Full name / Entity name:");field(k+'nationality','Nationality or country of incorporation');
    field(k+'dob',"Date of birth / Date of incorporation:",'past');field(k+'tax',"Country of tax residence / Country of incorporation:");
    field(k+'number',"TIN / Registration Number:",'text',opt);detail(k+'role',"Ownership % or control description: / Nature of control:");
    field(k+'cv',"CV attached / Weblink:",'text',wide);
  });
  heading("Authorized Representatives / Signatories");
  note('Include persons authorized to act on behalf of the Company:');
  repeat('signers','Signatory',k=>{
    person(k,true);field(k+'id',"Identification document (type/number):");detail(k+'scope',"Role / Authorization: / Scope of authority:");
  });
  beneficialOwners();
  heading("Legal Owners / Shareholders");
  ask('owners','Does the company have direct shareholders?');
  if(yes('owners'))repeat('holders','Shareholder',k=>{
    field(k+'kind','Shareholder type',['Individual','Legal entity'],wide);
    if(v[k+'kind']==='Individual'){
      if(canCopyUBO(v))field(k+'fromUBO','Would you like to fill in this section using the details from the UBO section?',yesNo,{optional:true,hideOptional:true,screenOnly:true});
      person(k,true);
      field(k+'res','Residence');
    }
    if(v[k+'kind']==='Legal entity'){
      field(k+'name','Entity name');field(k+'reg','Registration number');field(k+'country','Country of registration:');field(k+'ops',"Country of actual operations:");
      field(k+'control','Nature of control');
    }
    field(k+'share',"% of shares:",'percent');field(k+'votes',"% of voting rights:",'percent');
  });
  else if(v.owners==='No') detail('ownerReason','Describe the ownership arrangements');
  if(yes('owners')){
    const shares=getList().filter(f=>f.key?.startsWith('holders.')&&f.key.endsWith('.share'));
    const sum=shares.reduce((a,f)=>a+numeric(v[f.key]),0);
    if(Number.isFinite(sum)&&Math.abs(sum-100)>0.01000001)shares.at(-1).problem='Direct shareholdings must total 100% (±0.01).';
    calc('Total share capital: '+fmt(sum)+'%');
  }
  heading('Ownership and Control Chain');
  detail('chain',"Please describe the full chain of ownership from the Company up to the ultimate beneficial owner(s):");
  attachment('chart','UBO structure attached: / Ownership chart');
  heading('Politically Exposed Persons (PEPs)');
  note('(For directors, UBOs, shareholders, representatives)');
  ask('pep',"Does any listed person qualify as a PEP, former PEP, family member of a PEP, or close associate of a PEP?");
  if(yes('pep'))repeat('peps','PEP disclosure',k=>{
    field(k+'name','Full name');field(k+'kind',"Type of PEP:",['Current PEP','Former PEP','Family','Close associate','Other']);
    other(k+'kind');field(k+'country','Country');detail(k+'role',"Role: / Position:");
  });
  heading('Penalties and Enforcement Actions');
  explain('penalties',"Has the institution been subject to AML/CFT or Sanctions-related penalties or enforcement actions?");
  dueFlows(context);
  section('AML & governance','Include the relevant entity, authority, date, findings and action taken for every event.');
  heading('Information about Entity (Respondent)');
  ask('inspected',"Has the Entity ever been subject to an inspection or review by a supervisory or regulator authority in relation to AML/CFT and Sanctions matters?");
  if(yes('inspected')){
    field('when',"If yes, when was the most recent inspection or review?",'past');field('inspection','If yes, current status of the inspection or review:',['Ongoing','Report pending','Report received']);
  }
  const enforcementQuestion='Has the Entity been subject to any regulatory or supervisory enforcement action in relation to inadequate AML/CFT policies and procedures or breaches of AML/CFT obligations within the last five (5) years?';
  const choose={prompt:'Choose from the list'};
  const timeFrames=['Less than 1 year ago','1– less than 3 years ago','> 3 years but less than 5 years ago'];
  const measures=['Administrative penalties or monetary fines','Formal reprimands or warnings','Regulatory directives or remedial measures','Regulatory restrictions on business activities or services','Other'];
  const remediation='(c) Have the identified deficiencies been remediated?';
  field('enforcecompany',enforcementQuestion,yesNo);
  if(yes('enforcecompany'))repeat('enforcecompanyList','Action',p=>{
    field(p+'entity','Entity and authority');field(p+'date','Action date','past');
    detail(p+'info','(a) If yes, what measures were imposed:');
    field(p+'issues','(b) Were any deficiencies identified during the examination that were assessed as Critical/Severe or Material/Major:',noYes,choose);
    if(yes(p+'issues'))detail(p+'areas','If yes, please provide detailed information on the AML/CFT areas in which these deficiencies were identified (e.g. Customer Risk Assessment (CRA), Enhanced Due Diligence (EDD), transaction monitoring, sanctions screening, governance):');
    if(v[p+'issues']==='No')inactive(remediation,'Not applicable');
    else field(p+'status',remediation,['Completed','Partial','Ongoing','Not started'],choose);
  });

  getList().push({kind:'groupNotice',label:'Complete Sections 6.2 and 6.3 only if the Company is part of a group.'});
  heading('Information Relating to Parent Company(ies)',{description:'This section applies where the Entity has a parent company that is subject to AML/CFT and sanctions compliance obligations.'});
  groupEnforcement('enforceparentcompany',false);
  heading('Information Relating to Group Entities',{description:'This section is applicable if the Entity forms part of a group in which other group members are also subject to AML/CFT and sanctions compliance obligations.'});
  groupEnforcement('enforceothergroupmembers',true);

  heading('Correspondent Banking Relationships');
  explain('ended',"Have any correspondent banking relationships been terminated due to AML/CFT or Sanctions concerns?",'If yes, please provide details (name of financial institution, date, reason):');
  heading('AML/CFT audits and Compliance Reviews');
  field('audit','Has the Company undergone any internal and/or independent (external) audits or reviews related to AML/CFT or sanctions compliance?',yesNo,choose);
  if(yes('audit')){
    detail('auditType','If yes, please provide details, including the type of audit or review (internal and/or independent external and/or reviews related to AML/CFT or sanctions compliance):');
    detail('auditDate','Date of the most recent audit:');
    detail('scope','Scope of the audit (AML/CFT, sanctions, KYC, etc.):');
    detail('auditSummary','Summary of key findings:');
  }
  field('audit.issues','Were any material deficiencies or issues identified?',yesNo,choose);
  if(yes('audit.issues'))detail('audit.details','If yes, please describe the findings:');
  field('audit.remediated','Have all issues been remediated?',yesNo,choose);
  if(yes('audit.remediated'))detail('audit.action','Provide details of remediation measures:');
  field('auditReport','Audit report attached:', ['Yes','No','Previously provided'],{optional:true,hideOptional:true});
  detail('frequency','AML/CFT audit/review frequency:');
  detail('nextAudit','When is the next audit planned to be conducted?');
  const statement='Please provide the company’s most recent audited financial statement or balance sheet for 2025:';
  const needsReason=['Not available','Previously provided','Other'].includes(v.financial);
  field('financial',statement,['Attached separately','Not available','Previously provided','Other'],{...choose,wrap:true,paired:needsReason});
  if(needsReason)field('financialDetails','Reason for not attaching the report','area',{
    placeholder:'Please explain why the report is not attached.'
  });
  heading("AML/CFT and Compliance Governance");
  heading('Money Laundering Reporting Officer (MLRO)',{child:1});
  ask('mlro','Has an MLRO been appointed?');
  if(yes('mlro')){
    person('officer.');field('officer.role','Position');field('officer.email','Email','email');
    field('officer.phone','Phone','tel');field('officer.months',"Experience in AML/ CFT area: (months)",'integer');
    attachment('officer.cv',"MLRO CV attached:");
  } else if(v.mlro==='No')detail('mlroPlan','Explain the arrangements for this function');
  heading('AML Committee',{child:2});
  ask('committee',"Does the Company have an AML Committee or any other equivalent management or governance body responsible for overseeing AML/CTF matters?");
  if(yes('committee'))repeat('members','Member',p=>{field(p+'name','Full name');field(p+'role','Position');});

  function person(k,birth=false) {
    field(k+'name','Full name');field(k+'nationality','Nationality');
    if(birth)field(k+'dob','Date of birth:','past');
  }
  function beneficialOwners() {
    heading('Ultimate Beneficial Owners (UBOs)');
    ask('ubo','Has the company identified any ultimate beneficial owners?');
    if(yes('ubo')) repeat('ubos','Beneficial owner',k=>{
      person(k,true);field(k+'share',"% of shares:",'percent');
      field(k+'res','Country of residence:');field(k+'votes',"% of voting rights:",'percent');detail(k+'basis',"Basis of control (ownership / agreement / other):");
    });
    else if(v.ubo==='No') detail('uboReason','Explain the control structure and reference the ownership chain document');
  }
  function inactive(label,value){
    getList().push({kind:'inactive',label,value});
  }
  function groupEnforcement(key,members){
    // DDQ (3) keeps both questions available. Section 1.5 controls whether a response is required.
    const options=[...yesNo,'Not applicable'];
    if(members)options.push('Other');
    field(key,enforcementQuestion,options,{...choose,optional:!yes('group'),hideOptional:true,printBlank:true});
    const followUp={followUp:true,wrap:true};
    if(v[key]==='Other')field(key+'Other','If other, please specify:','area',followUp);
    if(!yes(key))return;
    field(key+'Time',members?'If yes, please specify the time frame:':'If yes, please specify:',timeFrames,followUp);
    if(members){
      field(key+'Measures','If yes, what measures were imposed:',measures,followUp);
      if(v[key+'Measures']==='Other')field(key+'MeasuresOther','If other, please specify:','area',followUp);
    }
  }
}

// A UBO can also be the sole direct shareholder. Never infer this without an explicit action.
function canCopyUBO(v){
  return v.ubo==='Yes'&&(v.ubos??1)===1&&/^100(?:[.,]0{1,2})?$/.test(v['ubos.0.share'])&&
    v.owners==='Yes'&&(v.holders??1)===1&&v['holders.0.kind']==='Individual';
}
const ownerDetails=['name','nationality','dob','res','share','votes'];
function shareholderChanges(v){
  const changes={};
  for(const key of ownerDetails){
    const source=v['ubos.0.'+key]??'', target='holders.0.'+key;
    if((v[target]??'')!==source)changes[target]=source;
  }
  return changes;
}

const riskTiers=['Low','Medium','High'];
function actualClientBase({field,heading,calc,v}){
  const total=field('current.total','Total number of clients as of the date of completion of this questionnaire:','integer');
  const reported=numeric(v[total.key]);
  const counts=[];
  const subtotals=segments.map((segment,i)=>{
    const label=i===0?segment:'Corporate';
    const prefix='current.'+i+'.';
    heading(label,{tiers:riskTiers,instructions:'Please carefully specify current figures.',
      rows:[null,'Total number of clients (in % from total):',null,'Active clients (% of clients in this risk category):']});
    const clients=riskTiers.map(tier=>{
      const item=field(prefix+tier+'.clients','Total number of clients:','integer');
      const count=numeric(v[item.key]);
      counts.push(count);
      return count;
    });
    clients.forEach(n=>calc(ratio(n,reported)));
    const active=riskTiers.map((tier,j)=>{
      const item=field(prefix+tier+'.active','Total number of active clients:','integer');
      const n=numeric(v[item.key]);
      if(n>clients[j])item.problem='Active clients cannot exceed the number of clients in this risk category.';
      return n;
    });
    active.forEach((n,j)=>calc(ratio(n,clients[j])));
    return clients.reduce((sum,n)=>sum+n,0);
  });
  const sum=counts.reduce((sum,n)=>sum+n,0);
  if(Number.isFinite(reported)&&Number.isFinite(sum)&&sum!==reported){
    total.problem='The six risk categories total '+fmt(sum)+'. This must match the total number of clients.';
  }
  return subtotals;
}

function countryRows({field,calc,getList,v},key,segment,noClients){
  const min=5, count=Math.max(min,Number.isInteger(v[key])?v[key]:0);
  const countries=new Set(), shares=[];
  for(let i=0;i<count;i++){
    const p=key+'.'+i+'.';
    const name=String(v[p+'name']??'').trim().toLowerCase();
    const optional=(i>0||noClients)&&!name&&!String(v[p+'share']??'').trim();
    const label=segment+' · Country '+(i+1);
    const country=field(p+'name','Country name','text',{countryRow:label,optional,placeholder:'please, enter text here'});
    const share=field(p+'share','Share of clients (%)','percent',{optional,countryShare:true});
    if(optional)continue;
    if(name&&countries.has(name))country.problem='Country already entered.';
    countries.add(name);
    shares.push(share);
  }
  getList().push({kind:'add',label:'country',key,count,min,inline:true});
  if(!shares.length){
    calc('Country total: N/A');
    return;
  }
  const sum=shares.reduce((s,f)=>s+numeric(v[f.key]),0);
  if(Number.isFinite(sum)&&Math.abs(sum-100)>0.01000001)shares.at(-1).problem='Country shares must add up to 100% (±0.01).';
  calc('Country total: '+fmt(sum)+'%');
}

function paymentValue({field,v},prefix,rail,j,metric,label){
  const suffix=j+metric;
  const f=field(prefix+rail+'.'+suffix,label,metric==='Count'?'integer':'amount');
  const value=numeric(v[f.key]);
  if(metric==='Count'&&value===0&&numeric(v[prefix+rail+'.'+j+'Amount'])>0)
    f.problem='Payment count cannot be zero for this volume.';
  if(rail==='SEPA'&&value>numeric(v[prefix+'All.'+suffix]))
    f.problem=metric==='Count'?'SEPA exceeds total payment count.':'SEPA exceeds total volume.';
  return value;
}

function transactionTable(context,k,segment,rail,months){
  const {heading,calc}=context, sepa=rail==='SEPA';
  const instructions=months===12?'Please provide your forecast for the next 12 months. Please carefully specify figures.':
    sepa?'SEPA transactions during last 3 months. Please carefully specify current figures.':
    'Transactions for the last 3 months. Please carefully specify current figures.';
  heading(segment,{tiers:riskTiers,instructions,railName:rail,rows:[null,null,null,null,
    sepa?'Average monthly number of SEPA transactions:':'Average monthly number of transactions:',
    sepa?'Average value per SEPA transaction (EUR):':'Average volume per transaction (EUR equivalent):']});
  const totals=riskTiers.map(tier=>({prefix:k+tier+'.',amount:0,count:0}));
  for(const metric of ['Amount','Count']){
    for(const [j,side] of sides.entries()){
      const direction=side.toLowerCase();
      const label=metric==='Count'?'Total number of '+direction+(sepa?' SEPA':'')+' transactions:':
        sepa?'Total volume of '+direction+' SEPA transactions (EUR):':
          'Total volume of all '+direction+' transactions in all currencies (EUR equivalent):';
      for(const row of totals)row[metric.toLowerCase()]+=paymentValue(context,row.prefix,rail,j,metric,label);
    }
  }
  for(const row of totals)calc(fmt(row.count/months));
  for(const row of totals)calc(row.count===0?'N/A':fmt(row.amount/row.count));
}

function geography(context,groups,forecast){
  const {heading,note}=context;
  // Show both tables immediately. Only an explicit zero across all three tiers waives the first row.
  const counts=forecast?[]:actualClientBase(context);
  heading('Geography Distribution');
  note('Please provide the full geographical distribution of your planned clientele, indicating all regions and countries of origin separately for individual and planned corporate clients. Please include a detailed customer breakdown by region and country (in %). / Please provide a planned geographical breakdown of your individual / corporate client base, specifying all countries of origin and the corresponding percentage of clients from each country. The total percentage across all countries must equal 100%.');
  for(const [index,{k,label}] of groups.entries()){
    heading(label,{segment:true});
    countryRows(context,k+'geo',label,counts[index]===0);
  }
}

function transactionSections(context,forecast){
  const {heading,field,note,ask,yes}=context;
  const base=forecast?'future.':'current.';
  const months=forecast?12:3;
  const groups=segments.map((segment,index)=>({k:base+index+'.',label:index===0?segment:'Corporate'}));
  if(!forecast)geography(context,groups,false);

  heading('All Transactions');
  note(forecast?'Enter totals for the next 12 months, including SEPA. Enter 0 where no transactions are expected.':
    'Enter totals for the full three months, including SEPA. Enter 0 where there were no transactions.',false);
  for(const {k,label} of groups){
    transactionTable(context,k,label,'All',months);
    field(k+'currencies','Please specify the currencies used in your operations:');
    if(!forecast)ask(k+'sepa','Do these payments include SEPA?');
  }
  const withSepa=groups.filter(({k})=>forecast||yes(k+'sepa'));
  if(withSepa.length)heading('SEPA Transactions');
  for(const {k,label} of withSepa)transactionTable(context,k,label,'SEPA',months);
  if(forecast)geography(context,groups,true);
}

function dueFlows(context){
  const {section,ask,yes,v,detail}=context;
  section('Actual activity','Transactions for the last 3 months. Please carefully specify current figures.');
  ask('current.has','Has the company started serving clients or processing payments?');
  if(v['current.has']==='No')detail('current.reason','Explain why no activity is reported');
  if(yes('current.has'))transactionSections(context,false);

  section('Forecast','Please provide your forecast for the next 12 months.');
  transactionSections(context,true);
}

// Preserve the original free text in the first field of each split question.
// Additional fields require review instead of guessing how to divide an answer.
function upgradeDueDraft(v){
  if(v.currency)v.capital=[v.capital,v.currency].filter(Boolean).join(' ');
  if(v.groupChart==='Attached separately')v.groupChart='Yes';
  if(v.groupChart==='Not available')v.groupChart='No';
  function mergeTax(key){
    const count=v[key];
    if(!Number.isInteger(count)||count<=1)return;
    const entries=Array.from({length:count},(_,i)=>key+'.'+i+'.');
    for(const part of ['country','tin']){
      const values=entries.map(p=>v[p+part]).filter(Boolean);
      if(values.length)v[key+'.0.'+part]=values.join(', ');
    }
    const missing=entries.filter(p=>v[p+'reason']);
    if(key==='tax'&&missing.length){
      v['tax.0.reason']='Other';
      const reasons={'Not issued by jurisdiction':'The jurisdiction does not issue TINs','Not required to obtain one':'The entity is not required to obtain a TIN'};
      v['tax.0.reasonOther']=missing.map(p=>[v[p+'country'],v[p+'reasonOther']||reasons[v[p+'reason']]||v[p+'reason']].filter(Boolean).join(' — ')).join(', ');
    }
  }
  mergeTax('tax');
  if(Number.isInteger(v.controlling)){
    for(let i=0;i<v.controlling;i++)mergeTax('controlling.'+i+'.tax');
  }
  declarations.forEach((_,i)=>delete v['agree'+i]);
}

// Keep the original combined audit narrative in Scope for manual review.
// An inspection-level finding cannot be assigned to any particular enforcement action.
function upgradeAuditDraft(v){
  if(v.auditReport==='Attached separately')v.auditReport='Yes';
  if(v.auditReport==='Not available')v.auditReport='No';
  if(v['audit.status']==='Completed')v['audit.remediated']='Yes';
  else if(['Partial','Ongoing','Not started'].includes(v['audit.status']))v['audit.remediated']='No';
  declarations.forEach((_,i)=>delete v['agree'+i]);
}
