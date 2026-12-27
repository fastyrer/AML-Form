const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN});
  try {
    const p=await browser.newPage({offline:true,viewport:{width:992,height:787}});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    p.setDefaultTimeout(4000);
    await p.goto(pathToFileURL(path.resolve('due-diligence.html')).href);
    const field=k=>p.locator('#page [data-key="'+k+'"]');
    const select=(k,x)=>field(k).selectOption({value:x});
    const options=k=>field(k).locator('option').allTextContents();
    const keys=async n=>p.locator('#page tbody[data-section="'+n+'"] [data-key]').evaluateAll(els=>els.map(e=>e.dataset.key));
    const section=n=>p.locator('#page tbody[data-section="'+n+'"]');
    const capture=async (n,name)=>{
      if(process.env.ARTIFACTS)await section(n).screenshot({path:path.join(process.env.ARTIFACTS,'ddq-'+name+'.png')});
    };
    const headings=async n=>(await section(n).locator('tr.section, tr.subsection').allTextContents()).map(s=>s.replace(/\s+/g,' '));
    assert.deepEqual(await keys(0),['legal','trade','reg','regDate','country','capital','staff','model','nace','secondary','extreme']);
    assert.equal(await p.locator('#importInitial,canvas,#clearSignature').count(),0);
    await field('capital').fill('120000 EUR');
    await field('staff').fill('45');
    await capture(0,'start');
    assert.deepEqual(await headings(1),['1.3 Financial and Banking Partners','1.4 Authorised Representative as contact person','1.5 Subsidiaries, Branches, Representative Offices']);
    const partnerLabels=[
      'Please provide your banking partner(s) for safeguarding accounts:',
      'Please list your partner banks for correspondent accounts:',
      'Please list your partner banks for Banking-as-a-Service (BaaS) arrangements:',
      'Please list your payment service providers:',
      'Please list your crypto and liquidity providers:'
    ];
    for(const [i,label] of partnerLabels.entries()){
      const k='partner'+i;
      await select(k,'Planned');
      assert.equal(await field(k+'Info').count(),1);
      assert.equal(await field(k+'List.0.name').count(),0);
      await select(k,'Established');
      const name=field(k+'List.0.name');
      assert.equal(await name.evaluate(e=>e.labels[0].textContent),label);
      assert.equal(await name.getAttribute('placeholder'),'Full legal name');
      assert(await name.evaluate(e=>e.required));
      await name.fill('Example Partner '+i);
    }
    await p.click('[data-add="partner1List"]');
    assert.equal(await field('partner1List.1.name').evaluate(e=>e.labels[0].textContent),partnerLabels[1]);
    await field('partner1List.1.name').fill('Additional Bank');
    await p.evaluate(()=>preparePaper());
    const printed=await p.locator('#paper [data-section="1"]').textContent();
    for(const label of [...partnerLabels,'Additional Bank'])assert(printed.includes(label),label);
    await capture(1,'partners');
    await select('group','No');
    assert.equal(await section(1).locator('.group-heading').count(),0);
    await select('group','Yes');
    assert.deepEqual((await headings(1)).slice(-5),[
      '1.5.1 Group Structure Overview','1.5.2 Subsidiaries (Companies directly or indirectly owned or controlled)',
      '1.5.3 Branches, Representative Offices, Permanent Establishments','1.5.4 Other Entities Under Control or Significant Influence','1.5.5 Countries where the Group operates'
    ]);
    await select('groupChart','Previously provided');
    assert.equal(await field('groupChartRef').count(),0);
    assert.deepEqual(await options('groupChart'),['Choose your answer','Yes','No','Previously provided']);
    assert.deepEqual((await keys(1)).slice(-9),['group','structure','groupDescription','groupRole','groupChart','subs','branches','control','groupCountries']);
    const cases={
      subs:['name','country','reg','share','activity','tax','ops'],
      branches:['name','country','address','reg','activity'],
      control:['name','reg','country','basis','ownership','activity']
    };
    async function repeat(key){
      const add=p.locator('[data-add="'+key+'"]'),remove=p.locator('[data-remove="'+key+'"]');
      await add.click();
      await field(key+'.1.name').fill('Additional record');
      p.once('dialog',d=>d.accept());await remove.click();
      assert.equal(await field(key+'.1.name').count(),0);
      assert.equal(await field(key+'.0.name').count(),1);
    }
    for(const [k,names] of Object.entries(cases)){
      await select(k,'No');
      assert.equal(await field(k+'List.0.name').count(),0);
      await select(k,'Yes');
      assert.deepEqual((await keys(1)).filter(x=>x.startsWith(k+'List.')),names.map(n=>k+'List.0.'+n));
      await repeat(k+'List');
    }
    await field('branchesList.0.address').fill('Test Street 25');
    await field('controlList.0.ownership').fill('27%');
    await capture(1,'group');
    await select('us','Yes');
    assert.equal(await field('w9').count(),0);
    assert.deepEqual(await options('tax.0.reason'),['Choose from the list','The jurisdiction does not issue TINs','The entity is not required to obtain a TIN','Other']);
    assert.deepEqual(await keys(2),['tax.0.country','tax.0.tin','tax.0.reason','us','crs']);
    const invalid=key=>p.evaluate(k=>issues.flat().some(f=>f.key===k),key);
    assert(await invalid('tax.0.tin'));
    await field('tax.0.tin').fill('TIN-TEST');
    assert(!await invalid('tax.0.tin'));
    await field('tax.0.tin').fill('');
    await select('tax.0.reason','Other');
    assert(!await invalid('tax.0.tin'));
    assert(await invalid('tax.0.reasonOther'));
    await field('tax.0.reasonOther').fill('Reason provided');
    await select('crs','Active NFE');
    assert.equal(await field('controlling.0.name').count(),0);
    await select('crs','Passive NFE');
    assert.deepEqual(await headings(2),['2 TAX RESIDENCY & CRS SELF-CERTIFICATION','2.1 Tax Residency of the Company','2.2 FATCA Status','2.3 CRS Classification','2.4 CRS — Controlling Persons (only if Passive NFE)']);
    assert.deepEqual((await keys(2)).slice(-6),['name','dob','tax.0.country','tax.0.tin','ownership','type'].map(s=>'controlling.0.'+s));
    await repeat('controlling');
    await capture(2,'tax');
    assert((await headings(3))[0].startsWith('3 OWNERSHIP'));
    const paper=p.locator('#paper');
    await select('ubo','Yes');
    await select('owners','Yes');
    await select('holders.0.kind','Individual');
    const people={directors:'Director',signers:'Signatory',ubos:'Beneficial owner',holders:'Shareholder'};
    for(const [key,label] of Object.entries(people)){
      const headers=root=>root.locator('tr.rowhead').filter({hasText:new RegExp('^'+label+' [0-9]')});
      const name='First '+label.toLowerCase();
      assert.equal(await headers(section(3)).count(),0);
      await field(key+'.0.name').fill(name);
      await p.click('[data-add="'+key+'"]');
      assert.equal(await headers(section(3)).count(),2);
      await p.evaluate(()=>preparePaper());
      assert.deepEqual(await headers(paper).allTextContents(),[label+' 1',label+' 2']);
      p.once('dialog',d=>d.accept());
      await p.click('[data-remove="'+key+'"][data-index="1"]');
      assert.equal(await field(key+'.0.name').inputValue(),name);
      assert.equal(await headers(section(3)).count(),0);
      await p.evaluate(()=>preparePaper());
      assert.equal(await headers(paper).count(),0);
      assert((await paper.textContent()).includes(name));
    }
    const print=await p.locator('#paper').textContent();
    for(const s of ['120000 EUR','Test Street 25','27%','Reason provided','6.2 and 6.3'])assert(print.includes(s),s);
    assert.equal(await p.locator('#paper .signature').innerHTML(),'');
    p.once('dialog',d=>d.accept());await select('group','No');
    assert.equal(await field('branchesList.0.address').count(),0);
    await p.evaluate(()=>preparePaper());
    assert(!(await p.locator('#paper').textContent()).includes('Test Street 25'));
    assert.deepEqual(errors,[]);
    console.log('DDQ passed: sections 1–3, people headings, group logic, original labels and options, repeats, TIN alternatives and PDF.');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
