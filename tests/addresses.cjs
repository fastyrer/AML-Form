const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1250,height:940}});
    page.setDefaultTimeout(4000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve('index.html')).href);
    const field=k=>page.locator('[data-key="'+k+'"]');
    const chosen=(k,value)=>field(k).selectOption({label:value});
    const same='Same as registered address',operating='Same as operating address';
    const address={country:'Malta',region:'Central',city:'Gzira',street:'Test Street',building:'42',office:'2C',postal:'GZR1637'};
    const checkValues=async (prefix,values)=>{
      for(const [part,val] of Object.entries(values)){
        const control=field(prefix+'.'+part);
        assert.equal(await control.inputValue(),val,prefix+'.'+part);
        assert(await control.evaluate(e=>e.required));
      }
    };
    const headings=await page.locator('#page .subsection th').allTextContents();
    assert.deepEqual(headings.slice(0,5).map(t=>t.replace(/\s+/g,' ')),[
      '1.1 Basic Company Details','1.2 Registered/legal Address','1.3 Operational Address (Headquarters)',
      '1.4 Correspondence Address','1.5 UBO Information'
    ]);
    for(const k of ['email','phone','web','social']){
      assert(await field(k).evaluate(e=>e.required&&e.closest('tbody').dataset.section==='0'));
    }
    await chosen('operating','Other');await chosen('correspondence','Other');
    await page.click('#next');
    for(const prefix of ['registered','operating','correspondence']){
      for(const part in address)assert.equal(await field(prefix+'.'+part).getAttribute('aria-invalid'),'true');
    }
    for(const [part,val] of Object.entries(address))await field('registered.'+part).fill(val);
    await chosen('operating',same);await chosen('correspondence',same);
    for(const prefix of ['operating','correspondence'])await checkValues(prefix,address);
    await chosen('correspondence',operating);
    await field('registered.office').fill('3A');
    await checkValues('correspondence',{...address,office:'3A'});
    await field('operating.city').fill('OPERATIONAL_CITY');
    assert.equal(await field('operating').inputValue(),'Other');
    assert.equal(await field('registered.city').inputValue(),address.city);
    assert.equal(await field('correspondence.city').inputValue(),'OPERATIONAL_CITY');
    await field('correspondence.office').fill('POSTAL_OFFICE');
    assert.equal(await field('correspondence').inputValue(),'Other');
    await field('registered.office').fill('REGISTERED_OFFICE');
    await checkValues('operating',{...address,city:'OPERATIONAL_CITY',office:'3A'});
    await checkValues('correspondence',{...address,city:'OPERATIONAL_CITY',office:'POSTAL_OFFICE'});
    page.once('dialog',d=>d.dismiss());
    await chosen('operating',same);
    assert.equal(await field('operating.city').inputValue(),'OPERATIONAL_CITY');
    await field('operating.postal').fill('');
    assert.equal(await field('operating.postal').getAttribute('aria-invalid'),'true');
    await field('operating.postal').fill(address.postal);
    const pass='dummy-test-password';
    await page.click('#save');await page.fill('#pass',pass);await page.fill('#repeat',pass);
    const down=page.waitForEvent('download');await page.click('#submitDraft');
    const bytes=await fs.readFile(await (await down).path());
    await page.reload();await page.click('#load');
    await page.setInputFiles('#file',{name:'example.aml-draft',mimeType:'application/octet-stream',buffer:bytes});
    await page.fill('#pass',pass);await page.click('#submitDraft');await page.waitForSelector('#dialog',{state:'hidden'});
    await checkValues('operating',{...address,city:'OPERATIONAL_CITY',office:'3A'});
    await checkValues('correspondence',{...address,city:'OPERATIONAL_CITY',office:'POSTAL_OFFICE'});
    await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
    const html=await page.locator('#paper').textContent();
    assert.equal(html.match(/OPERATIONAL_CITY/g).length,2);
    assert.equal(html.match(/POSTAL_OFFICE/g).length,1);
    assert.equal(html.match(/REGISTERED_OFFICE/g).length,1);
    assert(html.includes('restrictions? / Have any of the Company'));
    if(process.env.ARTIFACTS){
      await page.locator('[data-section="1"]').first().screenshot({path:path.join(process.env.ARTIFACTS,'address.png')});
      await page.pdf({path:path.join(process.env.ARTIFACTS,'address.pdf'),preferCSSPageSize:true});
    }
    assert.deepEqual(errors,[]);
    console.log('Passed: mandatory fields, both copy sources, manual changes, draft restoration and print.');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
