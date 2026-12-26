// The same active field list drives the editor, validation, draft and print views.
const yesNo = ['Yes','No'];
const statuses = ['In process of incorporation / formation','Registered (not yet operational)','Registered (operational)','In liquidation','In reorganisation / acquisition','In insolvency / bankruptcy','Other'];
const segments = ['Individuals','Corporate clients'];
const addressParts = {
  country:'Country:', region:'Region / Municipality:', city:'City / Town / Village:',
  street:'Street:', building:'Building No.:', office:'Office / Suite:', postal:'Postal code:'
};
const registeredChoice='Same as registered address';
const operatingChoice='Same as operating address';
const addressSources={[registeredChoice]:'registered',[operatingChoice]:'operating'};
const addressTargets=['operating','correspondence'];
const today = () => {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
};

function questionnaire(v) {
  const sections = [];
  let list;
  const section = (name, intro) => {
    list = [];
    sections.push({name, intro, list});
  };
  const yes = key => v[key] === 'Yes';
  const heading = (label,layout) => list.push({kind:'heading',label,layout});
  const note = (label,print=true) => list.push({kind:'note',label,print});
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
  const explain = (k,l,prompt='If yes, please specify:') => { ask(k,l); if(yes(k)) detail(k+'Info',prompt); };
  const other = (k,label='If “Other” — please specify:') => { if(v[k]==='Other') field(k+'Other',label,'text',wide); };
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
  const context = {section,field,ask,yes,heading,detail,note,calc,repeat,wide,v,other,getList:()=>list,attachment,explain,opt};
  const dd = stage===1;
  section('Company details',dd?'Verify the company details against the initial submission.':'Enter the legal details of the company applying for a correspondent account.');
  if(dd) {
    list.push({kind:'import'});
    field('initialRef','Initial submission date or reference','text',wide);
    explain('changed',"Has any information provided in the Initial Questionnaire changed since its submission?");
  } else ask('existing',"Are you currently a client of Papaya?");
  field('legal',"Full legal name of the Company:",'text',wide);
  field('trade',dd?'Trading Name of the Company (if different):':"Trading Name of the Company (if applicable):",'text',opt);
  field('country',"Country of registration:");
  field('status',"Current status of the Company:",statuses,wide);
  other('status');
  field('reg',"Registration Number:");
  field('regDate',"Date of registration (DD/MM/YYYY):",'past');
  ask('hasLei',"Does the Company have a Legal Entity Identifier (LEI)?");
  if(yes('hasLei')) field('lei',"LEI (Legal Entity Identifier) number:",'lei',wide);
  detail('model',dd?"Description of the business model, including the role of the Correspondent Account Services product in the overall business model:":"Description of the business model, including the role of the Correspondent Account Services product in the overall business model.");
  formQuestions(context);
  section('Review & sign','Check your answers before confirming each statement. '+(dd?'Sign below or sign the exported PDF.':'Sign the exported PDF.'));
  note('Use Save as PDF in the print dialog. Check every page and send the signed file and any attachments through the channel agreed with Papaya. This form does not upload documents.',false);
  note('By submitting this Questionnaire, the Company and its Authorised Representative confirm the following:');
  declarations.forEach((text,i)=>{
    if(i===10)heading("DECLARATION");
    field('agree'+i,text,'check');
  });
  field('rep','Full name');field('position','Position');field('completed','Questionnaire completion date','past');
  return sections;
}
