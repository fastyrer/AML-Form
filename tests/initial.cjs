const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN});
  try {
    const p=await browser.newPage({offline:true,viewport:{width:671,height:787}});
    p.setDefaultTimeout(4000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(pathToFileURL(path.resolve('index.html')).href);
    const field=k=>p.locator('#page [data-key="'+k+'"]');
    const choose=(k,x)=>field(k).selectOption({value:x});
    const absent=async(...keys)=>{for(const key of keys)assert.equal(await field(key).count(),0,key)};
    const required=async(...keys)=>{for(const key of keys)assert(await field(key).evaluate(e=>e.required),key)};
    const accept=()=>p.once('dialog',d=>d.accept());
    const capture=async (i,file)=>{
      if(process.env.ARTIFACTS)await p.locator('#page tbody[data-section="'+i+'"]').screenshot({path:path.join(process.env.ARTIFACTS,file+'.png')});
    };
    await field('legal').fill('Example Ltd');
    await choose('status','In process of incorporation / formation');
    await absent('pending','ubo','mlro','directors.0.name','ubos.0.share','officer.name');
    await required('reg','regDate','officer.summary');
    await capture(2,'people-new');
    await p.click('#next');
    for(const key of ['ubos','directors']){
      await required(key+'.0.summary');
      assert.equal(await field(key+'.0.summary').getAttribute('aria-invalid'),'true');
      assert.equal(await field(key+'.1.summary').getAttribute('aria-invalid'),'false');
      assert.equal(await field(key+'.1.summary').evaluate(e=>e.required),false);
      const add=p.locator('[data-add="'+key+'"]'),remove=p.locator('[data-remove="'+key+'"]');
      assert.equal(await remove.count(),0);
      await add.click();
      await field(key+'.2.summary').fill('Extra, Maltese');
      accept();await remove.click();await absent(key+'.2.summary');
      await field(key+'.0.summary').fill(key==='ubos'?'Sample Owner, Maltese, 75.5%':'Sample Director, Dutch');
    }
    await field('ubos.1.summary').fill('Second Owner, German, 24,5%');
    await field('officer.summary').fill('Sample Officer, French');
    for(const key of ['cases','peopleCases']){
      await choose(key,'Yes, currently');
      await absent(key+'List.0.state',key+'List.0.start');
      const label=await field(key+'List.0.details').evaluate(el=>el.labels[0].textContent);
      assert.equal(label.split('“Yes”').length,2);
    }
    await choose('lic','Yes');
    const perm='permits.0.';
    await choose(perm+'type','Other');
    await choose(perm+'state','Other');
    const order=await p.locator('[data-key^="permits.0."]').evaluateAll(els=>els.map(e=>e.dataset.key.split('.')[2]));
    assert.deepEqual(order.slice(0,5),['type','typeOther','state','reason','number']);
    await required(perm+'typeOther',perm+'reason',perm+'url',perm+'expiry');
    await absent(perm+'expires',perm+'stateOther');
    await field(perm+'issued').fill('2020-02-01');
    await field(perm+'expiry').fill('2019-01-01');
    assert.equal(await field(perm+'expiry').getAttribute('aria-invalid'),'true');
    const perpetual=p.locator('[data-perpetual="permits.0.expiry"]');
    accept();await perpetual.check();
    assert(await field(perm+'expiry').isDisabled());
    assert.equal(await field(perm+'expiry').getAttribute('aria-invalid'),'false');
    await perpetual.uncheck();
    assert(await field(perm+'expiry').isEnabled());
    await perpetual.check();
    await choose(perm+'state','Revoked');
    await required(perm+'reason');
    await choose(perm+'state','Active or registered');await absent(perm+'reason');
    await choose('eur','No');await required('currencies');
    await choose('eur','Other');
    await required('currencies');
    assert((await field('currencies').evaluate(e=>e.labels[0].textContent)).includes('If “Other” — please specify'));
    await absent('markets','clients','marketsPlan','clientsPlan');
    await choose('operatingNow','Yes');await required('markets','clients');await absent('marketsPlan','clientsPlan');
    await choose('operatingNow','No');await required('marketsPlan','clientsPlan');await absent('markets','clients');
    await choose('highRisk','Yes');await absent('exposures.0.list');
    await required('exposures.0.country','exposures.0.nature');
    const matrix=k=>p.locator('#page [data-key^="'+k+'."]');
    for(const rail of ['Yes','No']){
      await choose('sepa',rail);
      await choose('history','');
      assert.equal(await matrix('estimate').count(),0);
      await choose('history','Yes');
      await absent('historyPeriod','historyGroups','estimatePeriod','estimateGroups');
      assert.equal(await matrix('history').count(),8);
      assert.equal(await matrix('estimate').count(),8);
      await field('estimate.1.1Amount').fill('200');
      await choose('history','No');
      assert.equal(await matrix('history').count(),0);
      assert.equal(await matrix('estimate').count(),8);
      assert.equal(await field('estimate.1.1Amount').inputValue(),'200');
      await field('estimate.1.1Amount').fill('');
    }
    await choose('history','Yes');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=671));
    await p.evaluate(()=>preparePaper());
    const paper=await p.locator('#paper').textContent();
    for(const token of ['No expiry date','Sample Owner','Sample Director','Sample Officer','3.3.1','3.3.2'])assert(paper.includes(token),token);
    for(const token of ['List and date checked','Client segments','Last completed month','First month of forecast','Has an MLRO'])assert(!paper.includes(token),token);
    const secret='temporary test value';
    const initial=await p.evaluate(async secret=>Array.from(new Uint8Array(await (await encryptDraft(secret)).arrayBuffer())),secret);
    await p.goto(pathToFileURL(path.resolve('due-diligence.html')).href);
    await p.click('#importInitial');
    await p.setInputFiles('#file',{name:'sample.aml-draft',mimeType:'application/octet-stream',buffer:Buffer.from(initial)});
    await p.fill('#pass',secret);accept();await p.click('#submitDraft');
    await p.waitForSelector('#dialog',{state:'hidden'});
    for(const [key,value] of Object.entries({'ubos.0.name':'Sample Owner','ubos.0.share':'75.5','ubos.1.share':'24,5','directors.0.nationality':'Dutch','officer.name':'Sample Officer'})){
      assert.equal(await field(key).inputValue(),value);
    }
    await absent('directors.1.name');
    await p.goto(pathToFileURL(path.resolve('index.html')).href);
    const restored=await p.evaluate(async()=>{
      answers={ubo:'Yes',ubos:1,'ubos.0.name':'Legacy Owner','ubos.0.nationality':'Dutch','ubos.0.share':'50',mlro:'Yes','officer.name':'Previous Officer','officer.nationality':'German',lic:'Yes','permits.0.expires':'No'};
      const key='temporary test value';
      return (await openDraft(await encryptDraft(key),key)).answers;
    });
    assert.equal(restored['ubos.0.summary'],'Legacy Owner, Dutch, 50%');
    assert.equal(restored['officer.summary'],'Previous Officer, German');
    assert.equal(restored['permits.0.expiry'],'No expiry date');
    assert.deepEqual(errors,[]);
    console.log('Initial passed: people, proceedings, licences, markets, SEPA, print, transfer and older drafts.');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
