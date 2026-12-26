const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN});
  try {
    const p=await browser.newPage({offline:true,viewport:{width:992,height:787},hasTouch:true});
    p.setDefaultTimeout(4500);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const open=file=>p.goto(pathToFileURL(path.resolve(file)).href);
    const field=k=>p.locator('#page [data-key="'+k+'"]');
    const choose=(k,x)=>field(k).selectOption({value:x});
    const tmp=process.env.ARTIFACTS;
    const pass='example-only-password';
    await open('index.html');
    assert.equal(await p.locator('#stages,[data-stage],a,#importInitial').count(),0);
    assert(!(await p.locator('body').innerText()).includes('Due Diligence'));
    const address=['country','region','city','street','building','office','postal'];
    const values=async key=>p.locator('[data-key^="'+key+'."]').evaluateAll(els=>els.map(e=>e.value));
    const empty=address.map(()=>'');
    for(const key of address)await field('registered.'+key).fill(key);
    for(const target of ['operating','correspondence']){
      await choose(target,'Same as registered address');
      assert.deepEqual(await values(target),address);
      await choose(target,'Other');
      assert.deepEqual(await values(target),empty);
      await field(target+'.city').fill('custom text');
      await choose(target,'Other');
      assert.deepEqual(await values(target),empty);
      await choose(target,'Same as registered address');
      await field(target+'.city').fill('edited');
      assert.deepEqual(await values(target),address.map(x=>x==='city'?'edited':x));
      await choose(target,'Other');
      assert.deepEqual(await values(target),empty);
    }
    await choose('operating','Same as registered address');
    await choose('correspondence','Same as operating address');
    await choose('operating','Other');
    assert.deepEqual(await values('correspondence'),empty);
    assert.deepEqual(await values('registered'),address);
    await choose('lic','Yes');
    assert.equal(await field('permits.0.expiry').evaluate(e=>e.labels[0].textContent),'Expiration date of license:');
    const totalsNote=p.locator('#page [data-section="5"] .note').filter({hasText:'last 3 months combined'});
    await choose('history','No');
    assert.equal(await totalsNote.count(),0);
    await choose('history','Yes');
    assert.equal(await totalsNote.count(),1);
    const seg=p.locator('#page tr.segment');
    assert.deepEqual(await seg.allTextContents(),['Individuals','Corporate','Individuals','Corporate']);
    assert((await p.locator('#page tr.segment+tr.matrix .grey_field').allTextContents()).every(t=>t.startsWith('Please provide ')));
    if(tmp)await p.locator('#page [data-section="5"]').screenshot({path:tmp+'/sepa-split.png'});
    await p.click('[data-add=ubos]');await p.click('[data-add=directors]');
    await p.click('#next');
    for(const k of ['ubos.0','ubos.1','ubos.2','directors.0','directors.1','directors.2','officer']){
      const el=field(k+'.summary'),owner=k.startsWith('ubos');
      const invalid=async bad=>assert.equal(await el.getAttribute('aria-invalid'),String(bad),k+' '+await el.inputValue());
      await invalid(!k.endsWith('.1')&&!k.endsWith('.2'));
      for(const row of ['a','Jorge, Spanish','John Doe, 777','A 42, Mexico','Jane Doe,','Maria Smith, UK, UK']){
        await el.fill(row+(owner?', 50%':''));
        await invalid(true);
      }
      if(owner)for(const share of ['0%','-5%','100.01%','50.345%','50','30%%']){
        await el.fill('Anna Smith, Dutch, '+share);await invalid(true);
      }
      for(const name of ['Jean-Luc O’Neill, Irish','Иван Петров, Российская Федерация','María José Díaz, Spanish']){
        await el.fill(name+(owner?', 23,50%':''));await invalid(false);
      }
      if(k.endsWith('.1')){await el.fill('');await invalid(false)}
    }
    const tables=p.locator('#page tbody[data-section="5"]');
    const checkTotals=async section=>{
      const text=await section.innerText();
      assert(text.includes('last 3 months combined'));
      assert(!/average|monthly|12 months/i.test(text));
      assert.deepEqual(await section.locator('.matrix th').allTextContents(),[
        ...Array(2).fill(['Total volume (EUR)','Total number of transactions']).flat(),
        ...Array(2).fill(['Forecasted total volume (EUR)','Forecasted total number of transactions']).flat()
      ]);
      const descriptions=await section.locator('tr.segment + tr.matrix .grey_field').allTextContents();
      assert.equal(descriptions.length,4);
      descriptions.forEach((text,i)=>assert(text.includes(i<2?'last 3 months':'next 3 months')));
    };
    await checkTotals(tables);
    for(const period of ['history','estimate'])for(const segment of [0,1])for(const direction of [0,1]){
      const key=period+'.'+segment+'.'+direction;
      await field(key+'Amount').fill('12345.67');
      await field(key+'Count').fill('2.5');
      assert.equal(await field(key+'Count').getAttribute('aria-invalid'),'true');
      await field(key+'Count').fill('17');
      assert.equal(await field(key+'Count').getAttribute('aria-invalid'),'false');
    }
    const saved=await p.evaluate(async secret=>Array.from(new Uint8Array(await (await encryptDraft(secret)).arrayBuffer())),pass);
    await p.reload();
    await p.click('#load');
    await p.setInputFiles('#file',{name:'example.aml-draft',mimeType:'application/octet-stream',buffer:Buffer.from(saved)});
    await p.fill('#pass',pass);await p.click('#submitDraft');await p.waitForSelector('#dialog',{state:'hidden'});
    assert.equal(await field('estimate.1.1Amount').inputValue(),'12345.67');
    assert.equal(await field('history.0.0Count').inputValue(),'17');
    assert.equal(await p.locator('canvas,#signHint,#clearSignature').count(),0);
    await p.evaluate(()=>preparePaper());
    await p.emulateMedia({media:'print'});
    await checkTotals(p.locator('#paper tbody[data-section="5"]'));
    assert.equal(await p.locator('#paper [data-section="5"] .printed').filter({hasText:'12345.67'}).count(),8);
    await p.emulateMedia({media:'screen'});
    for(const selector of ['.sign-table .signature','#paper .signature']){
      assert.equal(await p.locator(selector).innerHTML(),'');
    }
    if(tmp)await p.locator('.sign-table').screenshot({path:tmp+'/blank-signature.png'});
    await open('due-diligence.html');
    assert.equal(await p.locator('[data-stage]').count(),0);
    await p.click('#load');
    await p.setInputFiles('#file',{name:'example.aml-draft',mimeType:'application/octet-stream',buffer:Buffer.from(saved)});
    await p.fill('#pass',pass);await p.click('#submitDraft');
    await p.waitForSelector('#draftError:not(:empty)');
    assert((await p.textContent('#draftError')).includes('different questionnaire'));
    await p.click('#cancel');
    const pad=p.locator('#signature');
    await pad.scrollIntoViewIfNeeded();
    const r=await pad.boundingBox();
    await p.mouse.move(r.x+50,r.y+50);await p.mouse.down();
    for(const [x,y] of [[100,90],[280,55],[170,110],[200,45]])await p.mouse.move(r.x+x,r.y+y,{steps:10});
    await p.mouse.up();
    const signed=await p.evaluate(()=>signatureData());
    assert(signed.startsWith('data:image/png;base64,'));
    await p.click('summary');await p.click('#check');
    assert.equal(await p.evaluate(()=>signatureData()),signed);
    const savedDD=await p.evaluate(async secret=>Array.from(new Uint8Array(await (await encryptDraft(secret)).arrayBuffer())),pass);
    await p.click('#clearSignature');
    assert.equal(await p.evaluate(()=>signatureData()),'');
    await p.reload();
    await p.click('#load');
    await p.setInputFiles('#file',{name:'example.aml-draft',mimeType:'application/octet-stream',buffer:Buffer.from(savedDD)});
    await p.fill('#pass',pass);await p.click('#submitDraft');await p.waitForSelector('#dialog',{state:'hidden'});
    assert(await p.evaluate(()=>hasSignature));
    await p.evaluate(()=>preparePaper());
    assert.equal(await p.locator('#paper .signature img').count(),1);
    if(tmp){
      await p.locator('.sign-table').screenshot({path:tmp+'/signature-split.png'});
      await p.pdf({path:tmp+'/signature-split.pdf',preferCSSPageSize:true});
    }
    await field('legal').fill('Changed');
    assert.equal(await p.evaluate(()=>signatureData()),'');
    assert.deepEqual(errors,[]);
    console.log('Passed: separate files, address resets, person formats, three-month totals, blank Initial signature, DD signature and draft isolation.');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
