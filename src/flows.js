const numberFormat = new Intl.NumberFormat('en-GB',{maximumFractionDigits:2});
const fmt = n => Number.isFinite(n) ? numberFormat.format(n) : '—';
const ratio = (a,b) => !Number.isFinite(a)||!Number.isFinite(b)?'—':b===0?'N/A':fmt(100*a/b)+'%';
const numeric = s => /^\d+(?:[.,]\d+)?$/.test(s) ? Number(String(s).replace(',','.')) : NaN;
const sides=['Incoming','Outgoing'];

function initialFlows({section,field,heading,ask,yes,v,note}) {
  section('SEPA summary','Report monthly averages in EUR and number of payments. Count each payment once.');
  ask('history','Has the company conducted SEPA transactions in the last three months?');
  for(const plan of [false,true]) {
    if(!yes(plan?'sepa':'history')) continue;
    heading(plan?'Forecast · next 12 months':'Actual · last 3 months');
    const k=plan?'estimate':'history';
    field(k+'Period',plan?'First month of forecast':'Last completed month','month',{wide:true});
    const group=field(k+'Groups','Client segments',['Individuals','Corporate clients','Both','Other or mixed'],{wide:true});
    if(v[group.key]==='Other or mixed') field(k+'Other','Describe other clients','text',{wide:true});
    const chosen=v[group.key]==='Both'?segments:[v[group.key]];
    for(const segment of chosen.filter(Boolean)){
      const p=k+'.'+[...segments,'Other or mixed'].indexOf(segment)+'.';
      heading(segment+' · monthly average');
      for(const [j,label] of sides.entries()){
        const money=field(p+j+'Amount',label+' volume (EUR)','amount');
        const count=field(p+j+'Count',label+' payment count','amount');
        if(numeric(v[money.key])>0&&numeric(v[count.key])===0) count.problem='Payment count must be positive for this volume.';
      }
    }
  }
  if(v.history==='No'&&v.sepa==='No')note('No SEPA figures are needed for this application.');
}

function dueFlows({section,field,heading,ask,yes,v,note,calc,repeat,detail}) {
  for (const forecast of [false,true]){
    const base=forecast?'future.':'current.';
    const months=forecast?12:3;
    section(forecast?'Forecast':'Actual activity',forecast?'Enter cumulative totals for the next 12 months.':'Enter cumulative totals for the last three completed months.');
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
      if(forecast)field(k+'new','Average new accounts per month','amount',{wide:true});
      field(k+'clients',forecast?'Clients at end of forecast':'Clients at reporting date','integer');
      const active=field(k+'active','Active clients','integer');
      const n=numeric(v[k+'clients']), a=numeric(v[active.key]);
      if(a>n) active.problem='Active clients cannot exceed the total.';
      calc('Share of all clients: '+ratio(n,total)+' · Active within segment: '+ratio(a,n));
      if(n>0 || (!Number.isFinite(n) && v[k+'geo'])){
        note('Enter each country once. Shares must total 100% of this segment.');
        const countries=new Set(), shares=[];
        repeat(k+'geo','Country of origin',p=>{
          const country=field(p+'name','Country');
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
          heading(segment+' · '+level.toLowerCase()+' risk · '+rail+' payments');
          const p=prefix+rail+'.';
          let volume=0,count=0;
          for(const [j,direction] of sides.entries()){
            const amount=field(p+j+'Amount',direction+' volume (EUR)','amount');
            const quantity=field(p+j+'Count',direction+' payment count','integer');
            const money=numeric(v[amount.key]),num=numeric(v[quantity.key]);
            if(num===0 && money>0)quantity.problem='Payment count cannot be zero for this volume.';
            if(rail==='SEPA'){
              if(money>numeric(v[prefix+'All.'+j+'Amount']))amount.problem='SEPA exceeds total volume.';
              if(num>numeric(v[prefix+'All.'+j+'Count']))quantity.problem='SEPA exceeds total payment count.';
            }
            volume+=money;count+=num;
          }
          calc('Payments per month: '+fmt(count/months)+' · Average payment (EUR): '+(count===0?'N/A':fmt(volume/count)));
        }
      }
    }
  }
}
