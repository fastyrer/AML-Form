const stage=1;
const formTitle='Due Diligence Questionnaire for the Correspondent Account Services Product';
const chapters=['General Information About the Company','','','Ownership, Management and Control Structure','Actual Clients and Flows Breakdown','Forecast of Clients and Flows','AML/CFT and Sanctions Inspections and Sanctions-Related Enforcement Actions','Signatures & Declarations'];

function formQuestions(context){
  const {section,field,ask,yes,heading,detail,note,repeat,wide,v,other,getList,calc,attachment,explain,opt}=context;
  field('capital',"Share capital amount (please specify the amount and currency):",'amount');field('currency','Currency (e.g. EUR)','currency');
  field('staff',"Current number of employees and/or independent contractors working for your company:",'integer');
  heading("NACE / Industry Classification");
  field('nace',"Please indicate the relevant NACE code(s) and corresponding industry classification: / Please indicate the relevant NACE code(s) and corresponding industry classification under the EU classification of economic activities:",'text',wide);
  field('secondary',"If applicable, please indicate any additional/secondary NACE code(s) related to other business activities, products, or services conducted by the Company:",'text',{...opt,...wide});
  explain('extreme',"Does your company serve clients from \"extreme\" risk industries?","If yes - please provide the description of your scoring and the list of industries:");
  field('operations',"Please list all countries where the Company conducts actual business operations:",'text',{...opt,...wide});
  explain('serviceTypes','Is the Company providing customer-facing financial services?',"If yes, describe types of customers served:");
  explain('crossBorder',"Does the Company provide regulated services in other EU/EEA jurisdictions under passporting rights?");
  section('Partners & group','Identify current partners and describe any plans that are still in progress.');
  heading('Financial and Banking Partners');
  note('Please provide your banking partner(s):');
  for (const [i,name] of ["Safeguarding partner", "Correspondent Banking", "Banking-as-a-Service", "Payment Service Providers", "Crypto / Liquidity Providers"].entries()){
    const k='partner'+i;
    field(k,name,['Established','None','Planned','Not yet established','Other'],wide);
    if(v[k]==='Established') repeat(k+'List','Partner',p=>field(p+'name','Full legal name','text',wide));
    else if(v[k] && v[k]!=='None') detail(k+'Info',"If “Other / Planned / Not yet established” — please specify:");
  }
  heading("Authorised Representative as contact person");
  person('contact.',true);
  field('contact.role',"Position / Role:");field('contact.id',"Identification document (type & number):");
  field('contact.email',"E-mail address:",'email');field('contact.phone',"Contact phone number:",'tel');field('contact.address',"Аddress:",'text',wide);
  heading("Subsidiaries, Branches, Representative Offices");
  ask('group',"Is the Company part of a group?");
  if(yes('group')){
    note('Group Structure Overview');
    detail('structure',"Please provide a description of the corporate group to which the Company belongs, including all entities directly or indirectly owned, controlled, or otherwise legally connected with the Company: / Description of the group structure: / Position / Role:");
    attachment('groupChart',"Corporate structure chart attached:");
    note('Countries where the Group operates');
    field('groupCountries',"Please list all countries where the Company or any entity within the group conducts actual business activities:",'text',wide);
  }
  for(const [k,label] of [['subs','Subsidiary'],['branches','Branch or representative office'],['control','Other controlled entity']]){
    note({subs:"Subsidiaries (Companies directly or indirectly owned or controlled)",branches:"Branches, Representative Offices, Permanent Establishments",control:"Other Entities Under Control or Significant Influence (Entities where the Company holds voting rights, economic rights, board control, or other form of decisive influence)"}[k]);
    ask(k,{subs:"Does the Company have any subsidiaries?",branches:"Does the Company have any branches, representative offices, or permanent establishments?",control:"Does the Company have any other entities under its control or significant influence?"}[k]);
    if(yes(k)) repeat(k+'List',label,p=>{
      field(p+'name',k==='branches'?'Type (Branch / RO / PE): / Address:':k==='subs'?'Name of the subsidiary:':'Name of entity:');
      field(p+'country',k==='subs'?'Country of registration:':'Country:');field(p+'reg',k==='branches'?'Registration/reference number:':'Registration number:');
      if(k==='subs'){field(p+'share','% of ownership:','percent');field(p+'tax','Tax Country:');field(p+'ops',"Country of actual operations:");}
      if(k==='control')detail(p+'basis',"Basis of control (shares / voting rights / contractual / other): / Ownership % or control description:");
      field(p+'activity',k==='branches'?'Nature of activities:':k==='subs'?'Type of activity:':'Activity:','text',wide);
    });
  }
  section('Tax & reporting','Add each jurisdiction separately. Specify a reason if a tax number is unavailable.');
  function tax(p){
    field(p+'country',"Country of tax residency (please indicate all applicable countries, separated by commas):");ask(p+'issued','Is a tax identification number (TIN) available?');
    if(yes(p+'issued')) field(p+'tin','Tax Identification Number (TIN):');
    if(v[p+'issued']==='No'){
      field(p+'reason','If no TIN is available, select the applicable reason:',['Not issued by jurisdiction','Not required to obtain one','Other'],wide);
      other(p+'reason');
    }
  }
  note('Tax Residency & CRS Self-Certification');
  note('Tax Residency of the Company');
  repeat('tax','Tax jurisdiction',tax);
  heading('FATCA Status');
  ask('us','Please select one:');
  if(yes('us'))attachment('w9','W-9');
  heading('CRS Classification');
  field('crs',"Please select the applicable CRS classification to the Company:",['Reporting FI','Non-reporting FI','Active NFE','Passive NFE'],wide);
  if(v.crs==='Passive NFE')note('If the Company is a Passive NFE, list ALL controlling persons (UBOs):');
  if(v.crs==='Passive NFE')repeat('controlling','Controlling person',k=>{
    person(k,true);detail(k+'type',"Ownership % or control description: / Type of control:");
    repeat(k+'tax','Tax jurisdiction',tax);
  });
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
    if(v[k+'kind']==='Individual'){person(k,true);field(k+'res','Residence');}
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
    findings('inspection.');
  }
  for(const who of ['company',...(yes('group')?['parent company','other group members']:[])]){
    const k='enforce'+who.replaceAll(' ','');
    if(who==='parent company')note('Complete Sections 5.2 and 5.3 only if the Company is part of a group.');
    if(who!=='company')heading(who==='parent company'?"Information Relating to Parent Company(ies) This section applies where the Entity has a parent company that is subject to AML/CFT and sanctions compliance obligations.":"Information Relating to Group Entities This section is applicable if the Entity forms part of a group in which other group members are also subject to AML/CFT and sanctions compliance obligations.");
    field(k,"Has the Entity been subject to any regulatory or supervisory enforcement action in relation to inadequate AML/CFT policies and procedures or breaches of AML/CFT obligations within the last five (5) years?",who==='company'?yesNo:[...yesNo,'Not applicable'],wide);
    if(yes(k))repeat(k+'List','Action',p=>{
      field(p+'entity','Entity and authority');field(p+'date','Action date','past');
      detail(p+'info',"(a) If yes, what measures were imposed:");findings(p);
    });
  }
  heading('Correspondent Banking Relationships',{sub:4});
  explain('ended',"Have any correspondent banking relationships been terminated due to AML/CFT or Sanctions concerns?",'If yes, please provide details (name of financial institution, date, reason):');
  heading("AML/CFT audits and Compliance Reviews");
  ask('audit',"Has the Company undergone any internal and/or independent (external) audits or reviews related to AML/CFT or sanctions compliance?");
  if(yes('audit')){
    field('auditDate',"Date of the most recent audit:",'past');field('frequency',"AML/CFT audit/review frequency:");
    detail('scope',"If yes, please provide details, including the type of audit or review (internal and/or independent external and/or reviews related to AML/CFT or sanctions compliance): / Scope of the audit (AML/CFT, sanctions, KYC, etc.): / Summary of key findings:");findings('audit.');
    attachment('auditReport',"Audit report attached:");
  }
  field('nextAudit',"When is the next audit planned to be conducted?",'text',wide);
  field('period','Latest financial reporting period','text',wide);
  attachment('financial',"Please provide the company’s most recent audited financial statement or balance sheet for 2025:");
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
    if(birth)field(k+'dob',k==='contact.'?'Date of birth (DD/MM/YYYY):':'Date of birth:','past');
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
  function findings(k){
    ask(k+'issues',k==='audit.'?"Were any material deficiencies or issues identified?":'(b) Were any deficiencies identified during the examination that were assessed as Critical/Severe or Material/Major:');
    if(yes(k+'issues')){
      detail(k+'details',"If yes, please describe the findings:");
      field(k+'status',k==='audit.'?"Have all issues been remediated?":'(c) Have the identified deficiencies been remediated?',['Completed','Partial','Ongoing','Not started'],wide);
      detail(k+'action',"Provide details of remediation measures:");
    }
  }
}

function dueFlows({section,field,heading,ask,yes,v,note,calc,repeat,detail}) {
  for (const forecast of [false,true]){
    const base=forecast?'future.':'current.';
    const months=forecast?12:3;
    section(forecast?'Forecast':'Actual activity',forecast?"Please provide your forecast for the next 12 months. Please carefully specify figures. / Please provide the projected cumulative totals for the entire 12-month period.":"Transactions for the last 3 months. Please carefully specify current figures. / Please provide the cumulative totals for the entire last 3-month period.");
    ask(base+'has',forecast?'Is any client or payment activity planned?':'Has the company started serving clients or processing payments?');
    if(v[base+'has']==='No')detail(base+'reason','Explain why no activity is reported');
    if(!yes(base+'has')) continue;
    field(base+'period',forecast?'First month of forecast':'Last month of actuals','month');
    const types=field(base+'segments','Client segments',[...segments,'Both']);
    detail(base+'method','Define active clients, your risk tiers and the exchange rates used for EUR amounts');
    const selected=segments.filter(s=>v[types.key]===s||v[types.key]==='Both');
    const total=selected.reduce((sum,s)=>sum+numeric(v[base+segments.indexOf(s)+'.clients']),0);
    for(const segment of selected){
      const k=base+segments.indexOf(segment)+'.';
      heading(segment+' · clients');
      if(forecast)field(k+'new',"Average number of newly opened accounts:",'amount',{wide:true});
      field(k+'clients',forecast?'Clients at end of forecast':"Total number of clients as of the date of completion of this questionnaire:",'integer');
      const active=field(k+'active',"Total number of active clients:",'integer');
      const n=numeric(v[k+'clients']), a=numeric(v[active.key]);
      if(a>n) active.problem='Active clients cannot exceed the total.';
      calc('Total number of clients (in % from total): '+ratio(n,total)+' · Total number of active clients (in % from total): '+ratio(a,n));
      if(n>0 || (!Number.isFinite(n) && v[k+'geo'])){
        note(forecast?"Please provide the full geographical distribution of your clientele, indicating all regions and countries of origin separately for individual and corporate clients. Please include a detailed customer breakdown by region and country (in %). / Please provide a planned geographical breakdown of your individual / corporate client base, specifying all countries of origin and the corresponding percentage of clients from each country. The total percentage across all countries must equal 100%.":"Please provide the full geographical distribution of your clientele, indicating all regions and countries of origin separately for individual and corporate clients. Please include a detailed customer breakdown by region and country (in %). / Please provide a complete geographical breakdown of your individual client base, specifying all countries of origin and the corresponding percentage of clients from each country. The total percentage across all countries must equal 100%.",true);
        const countries=new Set(), shares=[];
        repeat(k+'geo','Country of origin',p=>{
          const country=field(p+'name',"country name:");
          const val=(v[country.key]||'').trim().toLowerCase();
          if(val && countries.has(val))country.problem='Country already entered.';
          countries.add(val);
          shares.push(field(p+'share','Share of clients (%)','percent'));
        });
        const sum=shares.reduce((s,f)=>s+numeric(v[f.key]),0);
        if(Number.isFinite(sum)&&Math.abs(sum-100)>0.01000001)shares.at(-1).problem='Country shares must add up to 100% (±0.01).';
        calc('Country total: '+fmt(sum)+'%');
      }
      ask(k+'payments','Any '+(forecast?'planned ':'')+'payments for '+segment.toLowerCase()+'?');
      if(!yes(k+'payments'))continue;
      field(k+'currencies','Please specify the currencies used in your operations:','text',{optional:true,wide:true});
      ask(k+'sepa','Do these payments include SEPA?');
      const tiers=['Low','Medium','High'];
      note('Select all risk tiers with activity. Enter totals for the full period, including SEPA in All payments.');
      const enabled=tiers.filter((level,i)=>{
        field(k+'risk'+i,level+' risk activity','check',{optional:true});
        return v[k+'risk'+i]===true;
      });
      if(!enabled.length) {
        field(k+'tier','Select at least one active risk tier','message',{problem:'Select at least one active risk tier.',wide:true});
      }
      for(const level of enabled) {
        const prefix=k+level+'.';
        for(const rail of yes(k+'sepa')?['All','SEPA']:['All']){
          const instructions=forecast?"Please provide your forecast for the next 12 months. Please carefully specify figures. / Please provide the projected cumulative totals for the entire 12-month period.":
            rail==='SEPA'?"SEPA transactions during last 3 months. Please carefully specify current figures. / Please provide the cumulative totals of SEPA transactions for the entire last 3-month period.":"Transactions for the last 3 months. Please carefully specify current figures. / Please provide the cumulative totals for the entire last 3-month period.";
          heading(segment+' · '+level.toLowerCase()+' risk · '+rail+' payments',
            {segment,risk:level.toLowerCase()+' risk',rail,instructions});
          const p=prefix+rail+'.';
          let volume=0,count=0;
          for(const [j,direction] of sides.entries()){
            const incoming=direction.toLowerCase();
            const volumeLabel=rail==='SEPA'?'Total volume of '+incoming+' SEPA transactions (EUR):':
              'Total volume of all '+incoming+' transactions '+(forecast&&segment==='Individuals'?'across':'in')+' all currencies (EUR equivalent):';
            const countLabel='Total number of '+incoming+(rail==='SEPA'?' SEPA transactions (EUR):':' transactions (EUR equivalent):');
            const amount=field(p+j+'Amount',volumeLabel,'amount');
            const quantity=field(p+j+'Count',countLabel,'integer');
            const money=numeric(v[amount.key]),num=numeric(v[quantity.key]);
            if(num===0 && money>0)quantity.problem='Payment count cannot be zero for this volume.';
            if(rail==='SEPA'){
              if(money>numeric(v[prefix+'All.'+j+'Amount']))amount.problem='SEPA exceeds total volume.';
              if(num>numeric(v[prefix+'All.'+j+'Count']))quantity.problem='SEPA exceeds total payment count.';
            }
            volume+=money;count+=num;
          }
          const average=rail==='SEPA'?'Average value per SEPA transaction (EUR): ':
            forecast?'Average value per transaction (EUR equivalent): ':'Average volume per transaction (EUR equivalent): ';
          calc('Average monthly number of '+(rail==='SEPA'?'SEPA ':'')+'transactions: '+fmt(count/months)+' · '+average+(count===0?'N/A':fmt(volume/count)));
        }
      }
    }
  }
}

function copyInitial(from){
  const to=current();
  if(!from.legal){alert('The Initial draft has no company name.');return;}
  if(to.legal&&from.legal!==to.legal){alert('The company names differ. Review both questionnaires first.');return;}
  if(!confirm('Copy company details, directors, beneficial owners and MLRO from Initial? Existing records will be kept. Review the copied answers.'))return;
  for(const key of ['legal','trade','country','status','statusOther','reg','regDate','hasLei','lei','model']){
    if(!to[key]&&from[key])to[key]=from[key];
  }
  // Initial uses one free-text row per person. Only split clear, comma-separated answers.
  const manual=[];
  for(const group of ['directors','ubos','officer']){
    const ubo=group==='ubos', mlro=group==='officer';
    const gate=ubo?'ubo':mlro?'mlro':null;
    if((gate&&to[gate]==='No')||Object.keys(to).some(k=>k.startsWith(group+'.')&&to[k]))continue;
    let count=0;
    const rows=mlro?1:Number.isInteger(from[group])?from[group]:0;
    for(let i=0;i<rows;i++){
      const row=String(from[mlro?'officer.summary':group+'.'+i+'.summary']??'').trim();
      if(!row)continue;
      const person=parsePerson(row,ubo);
      if(person.error){
        manual.push(mlro?'MLRO':(ubo?'UBO ':'Director ')+(i+1));continue;
      }
      const prefix=mlro?'officer.':group+'.'+count+'.';
      if(!mlro)count++;
      to[prefix+'name']=person.name;
      to[prefix+'nationality']=person.nationality;
      if(ubo)to[prefix+'share']=person.share;
      if(gate)to[gate]='Yes';
    }
    if(count)to[group]=count;
  }
  edit('legal',to.legal);draw();
  if(manual.length)alert('These Initial rows could not be split into separate fields. Please enter them manually in Due diligence: '+manual.join(', ')+'.');
}
