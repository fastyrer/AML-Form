const stage=0;
const formTitle='Initial Questionnaire for the potential Correspondent Account Services product';
const chapters=['General Information About the Company','','','Licences / Authorisations / Regulatory Registrations','Requested Services','','Signatures & Declarations'];

function formQuestions(context){
  const {section,field,ask,yes,heading,detail,note,repeat,wide,v,other,getList}=context;
  ask('hasLei',"Does the Company have a Legal Entity Identifier (LEI)?");
  if(yes('hasLei'))field('lei',"LEI (Legal Entity Identifier) number:",'lei',wide);
  field('status',"Current status of the Company:",statuses,wide);
  other('status');
  detail('model','Description of the business model, including the role of the Correspondent Account Services product in the overall business model.');
  field('email','E-mail address:','email');
  field('phone','Company phone number:','tel');
  field('web','Website (URL):','url');
  field('social','Social networks profiles:');
  section('Addresses','');
  function address(prefix) {
    for(const [part,label] of Object.entries(addressParts))field(prefix+'.'+part,label,'text',{addressPart:true});
  }
  heading('Registered/legal Address');
  address('registered');
  for(const k of addressTargets){
    const first=k==='operating';
    const choices=first?[registeredChoice,'Other']:[registeredChoice,operatingChoice,'Other'];
    field(k,first?'Operational Address (Headquarters)':'Correspondence Address',choices,{addressHeading:true});
    if(v[k])address(k);
  }
  section('People & legal matters','Add each person separately. Include ongoing matters and proceedings from the past five years.');
  heading('UBO Information');
  peopleRows('ubos','UBO','Full name, nationality, % of shares:');
  heading("Directors' Information");
  peopleRows('directors','director','Full name, nationality:');
  heading('MLRO information');
  field('officer.summary','Full name, nationality:','area',{personFormat:'person'});
  heading('Legal and operational sustainability');
  for(const [k,question] of [
    ['cases',"Does your Company have/had any legal cases or obligations/restrictions? / Does the Company currently provide or intend to provide customer-facing financial services? / Has the Company been subject to any legal proceedings, regulatory enforcement actions or restrictions within the last five years, or is it currently subject to any such matters?"],
    ['peopleCases',"Does/did any of UBOs or directors of your Company have any legal cases or obligations/restrictions? / Have any of the Company's UBOs or directors been subject to any legal proceedings, regulatory enforcement actions or restrictions within the last five years, or are they currently subject to any such matters?"]
  ]){
    field(k,question,['Yes, less than 5 years ago','Yes, currently','No, never',...(yesNo.includes(v[k])?[v[k]]:[])],wide);
    if(v[k]?.startsWith('Yes')) repeat(k+'List','Matter',p=>{
      if(k==='peopleCases') field(p+'person','Full name of the person concerned / Position / Relationship to the Company','text',wide);
      detail(p+'details',k==='cases'?"If “Yes” - please specify all details and the final resolution (including but not limited to: reason, authority(ies), dates, resolutions and imposed obligations, current status):":"If “Yes” - please specify all details and the final resolution (including but not limited to: reason, authority(ies), dates, resolutions and imposed obligations, outcome): / Full name of the person concerned; Position / Relationship to the Company; Details of the matter.");
    });
  }
  heading('Customer-facing financial services');
  ask('facing',"Does the Company currently provide or intend to provide customer-facing financial services?");
  if(yes('facing'))detail('facingInfo',"If yes, describe types of customers served:");
  section('Licences & permissions','Include licences, authorisations and regulatory registrations. Add each permission separately.');
  ask('fi',"Please indicate whether the Company qualifies as a Financial Institution (FI) under EU/EEA regulatory definitions.");
  if(yes('fi')){
    field('fiType',"If “The Company IS a financial institution” — choose from the list:",['Credit institution','Payment institution','Electronic money institution','Crypto-asset service provider','Corporate service provider','Brokerage company','Loan institution','Investment firm','Asset management company','Other'],wide);
    other('fiType');
  }
  ask('lic',"Does the Entity have a license or authorization? / Does the Company hold any licences, authorisations or regulatory registrations?");
  if(yes('lic')) repeat('permits','Permission',k=>{
    field(k+'type',"Type of regulatory permission",['Licence','Authorisation','Regulatory registration','SRO membership or affiliation','Other']);
    other(k+'type');
    field(k+'state','Current status',['Active or registered','Suspended','Expired','Revoked','Other']);
    const status=v[k+'state'];
    if(status&&status!=='Active or registered') detail(k+'reason',status==='Other'?'If “Other” — please specify:':'Explain the current status');
    field(k+'number',"Licence / authorisation / registration number:");field(k+'issued',"The date of issuance of license / authorization / regulatory registration:",'past');
    field(k+'authority',"Name of the issuing authority:");field(k+'country',"Country of the license/ authorization / registration issuer:");
    field(k+'expiry',"Expiration date of license:",'date',{minDate:v[k+'issued'],allowNoExpiry:true});
    field(k+'url',"Web-link for the license at the regulator's portal:",'url');
    detail(k+'scope',"Please briefly describe the scope of services, products, and regulated activities authorised under the license:");
    ask(k+'passport',"Does the license include passporting rights?");
    if(yes(k+'passport')) field(k+'places',"If “Yes” — please specify the relevant jurisdictions:",'text',wide);
  });
  section('Services & markets','Distinguish current operations from planned activity.');
  note('Banking rail you would like to integrate:');
  ask('sepa','SEPA payment rail:');
  if(v.sepa==='No') detail('instead','Which services do you require?');
  note('Which kind of clients will you serve?');
  ask('plan0','Individual (retail) clients');
  ask('plan1','Business (corporate) clients');
  field('otherCustomers','If “Other” — please specify:','text',{wide:true,optional:!(v.plan0==='No'&&v.plan1==='No')});
  note('Currencies you are going to use:');
  field('eur','EUR:',[...yesNo,'Other'],wide);
  field('currencies','If “Other” — please specify:','text',{optional:!v.eur||v.eur==='Yes',wide:true});
  heading("Countries of Business Operations");
  ask('operatingNow',"Has the Company commenced business operations?");
  if(yes('operatingNow')){
    field('markets',"Please list all countries where the Company conducts actual business operations:");field('clients',"Please list all countries where the Company's current clients are based:");
  }else if(v.operatingNow==='No'){
    field('marketsPlan',"Please list all countries where the Company intends to conduct business operations:");
    field('clientsPlan',"Please list all countries where the Company's prospective clients are expected to be based:");
  }
  heading('High-Risk Jurisdictions');
  ask('highRisk',"Does the Company engage with clients from jurisdictions included in the FATF lists of High-Risk Jurisdictions subject to a Call for Action or Jurisdictions under Increased Monitoring, the EU list of high-risk third countries, or other applicable AML/CFT-related lists?");
  if(yes('highRisk')) repeat('exposures','Exposure',k=>{
    field(k+'country',"Please specify the jurisdictions:");field(k+'nature','Nature of exposure',['Existing','Planned','Both']);
  });
  initialFlows(context);

  function peopleRows(key,label,prompt) {
    const count=Math.max(2,Number.isInteger(v[key])?v[key]:0);
    for(let i=0;i<count;i++)field(key+'.'+i+'.summary',prompt,'area',{optional:i>0,personFormat:key==='ubos'?'owner':'person'});
    getList().push({kind:'add',key,label,count,min:2,inline:true});
  }
}

function initialFlows({section,field,heading,ask,yes,v,note}) {
  section('SEPA summary','Report the total volume in EUR and the total number of transactions for each 3-month period.');
  ask('history',"Has the Company conducted SEPA transactions within the last 3 months?");
  if(!yesNo.includes(v.history))return;
  for(const plan of [false,true]) {
    if(!plan&&!yes('history'))continue;
    heading(plan?'SEPA Transactions – Forecast':'SEPA Transactions - Actual',{sepaPart:plan?2:1});
    if(!plan)note('For each row, enter the total amount in EUR and the total number of transactions for the last 3 months combined.');
    const k=plan?'estimate':'history';
    for(const [i,segment] of ['Individuals','Corporate'].entries()){
      const p=k+'.'+i+'.';
      const period=plan?'next 3 months':'last 3 months';
      heading('Please provide '+(plan?'forecasted ':'')+'SEPA totals for the '+period+':',{sepaTotals:true,plan,segment});
      for(const [j,label] of sides.entries()){
        const money=field(p+j+'Amount',label+' total volume (EUR)','amount');
        const count=field(p+j+'Count',label+' total number of transactions','integer');
        if(numeric(v[money.key])>0&&numeric(v[count.key])===0) count.problem='Payment count must be positive for this volume.';
      }
    }
  }
}
