const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN});
  try {
    const p=await browser.newPage({offline:true,viewport:{width:992,height:787}});
    p.setDefaultTimeout(4500);
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    await p.goto(pathToFileURL(path.resolve('due-diligence.html')).href);
    const area=p.locator('#page [data-section="6"]');
    const field=k=>p.locator('#page [data-key="'+k+'"]');
    const select=(k,x)=>field(k).selectOption({value:x});
    const options=k=>field(k).locator('option').allTextContents();
    const keys=()=>area.locator('[data-key]').evaluateAll(els=>els.map(e=>e.dataset.key));
    const headings=async()=>(await area.locator('.subsection').allTextContents()).map(s=>s.replace(/\s+/g,' '));
    const parent='enforceparentcompany',members='enforceothergroupmembers';
    for(const answer of ['', 'No','Yes']){
      if(answer)await select('group',answer);
      const titles=await headings();
      assert(titles[1].startsWith('6.2 Information Relating to Parent Company(ies) This section applies'));
      assert(titles[2].startsWith('6.3 Information Relating to Group Entities This section is applicable'));
      assert.equal(titles[3],'6.4 Correspondent Banking Relationships');
      assert.equal(titles[4],'6.5 AML/CFT audits and Compliance Reviews');
      assert.equal(await area.locator('.group-notice').textContent(),'Complete Sections 6.2 and 6.3 only if the Company is part of a group.');
      for(const k of [parent,members]){
        assert(await field(k).isVisible());
        assert(await field(k).isEnabled());
        assert.equal(await field(k).evaluate(el=>el.required),answer==='Yes');
        assert.equal(await p.evaluate(key=>issues.flat().some(f=>f.key===key),k),answer==='Yes');
      }
      if(!answer){
        assert.deepEqual(await options(parent),['Choose from the list','Yes','No','No applicable']);
        assert.deepEqual(await options(members),['Choose from the list','Yes','No','No applicable','Other']);
        await select(parent,'Yes');
        assert.deepEqual(await options(parent+'Time'),['Choose your answer','Less than 1 year ago','1– less than 3 years ago','> 3 years but less than 5 years ago']);
        await select(parent,'Not applicable');
        assert.equal(await field(parent+'Time').count(),0);
        await select(parent,'');
      }
      if(answer==='No'){
        await select(members,'Other');
        assert(await field(members+'Other').isVisible());
        await select(members,'');
        await p.evaluate(()=>preparePaper());
        assert.equal(await p.locator('#paper [data-section="6"] tr.subsection + tr').filter({hasText:'Has the Entity been subject to any regulatory'}).count(),2);
      }
    }
    await select('inspected','Yes');
    assert.deepEqual((await keys()).slice(0,4),['inspected','when','inspection','enforcecompany']);
    await select('enforcecompany','Yes');
    const a='enforcecompanyList.0.',b='enforcecompanyList.1.';
    assert.deepEqual((await keys()).filter(k=>k.startsWith(a)),['entity','date','info','issues','status'].map(k=>a+k));
    await select(a+'issues','Yes');
    assert.deepEqual((await keys()).filter(k=>k.startsWith(a)),['entity','date','info','issues','areas','status'].map(k=>a+k));
    assert(await field(a+'areas').evaluate(el=>el.required&&el.tagName==='TEXTAREA'));
    assert(await p.evaluate(key=>issues.flat().some(f=>f.key===key),a+'areas'));
    await field(a+'areas').fill('CRA and sanctions screening');
    assert.deepEqual((await options(a+'status')).slice(1),['Fully remediated','Partially remediated','Remediation ongoing','Not yet remediated']);
    await select(a+'status','Partial');
    await p.click('[data-add="enforcecompanyList"]');
    await select(b+'issues','Yes');
    assert(await field(b+'areas').isVisible());
    await select(b+'issues','No');
    assert.equal(await field(b+'areas').count(),0);
    assert.equal(await field(a+'areas').inputValue(),'CRA and sanctions screening');
    assert.equal(await field(b+'status').count(),0);
    assert.equal(await field(a+'status').inputValue(),'Partial');
    await select(parent,'Yes');
    await select(parent+'Time','Less than 1 year ago');
    await select(members,'Other');
    assert.equal(await field(members+'Other').count(),1);
    await select(members,'Yes');
    await select(members+'Time','> 3 years but less than 5 years ago');
    assert.equal(await field(members+'Other').count(),0);
    assert.deepEqual(await options(members+'Time'),await options(parent+'Time'));
    assert.deepEqual(await options(members+'Measures'),['Choose your answer','Administrative penalties or monetary fines','Formal reprimands or warnings','Regulatory directives or remedial measures','Regulatory restrictions on business activities or services','Other']);
    assert.equal(await area.locator('td.follow-up').count(),3);
    await select(members+'Measures','Other');
    await field(members+'MeasuresOther').fill('Group measure');
    await select('audit','No');
    for(const k of ['auditType','auditDate','scope','auditSummary','period'])assert.equal(await field(k).count(),0);
    await select('audit','Yes');
    await select('audit.issues','Yes');
    await select('audit.remediated','Yes');
    const list=await keys();
    assert.deepEqual(list.slice(list.indexOf('audit'),list.indexOf('mlro')),['audit','auditType','auditDate','scope','auditSummary','audit.issues','audit.details','audit.remediated','audit.action','auditReport','frequency','nextAudit','financial']);
    assert.deepEqual(await options('auditReport'),['Choose your answer','Yes','No','Previously provided']);
    await field('auditType').fill('Internal audit');
    await field('auditDate').fill('02/03/2025');
    await field('scope').fill('KYC');
    await field('auditSummary').fill('Audit summary');
    await select('auditReport','Previously provided');
    const reason=field('financialDetails');
    const missingReason=()=>p.evaluate(()=>issues.flat().some(f=>f.key==='financialDetails'));
    assert.equal(await reason.count(),0);
    for(const choice of ['Not available','Previously provided','Other']){
      await select('financial',choice);
      assert.equal(await field('financialOther').count(),0);
      assert.equal(await reason.getAttribute('placeholder'),'Please explain why the report is not attached.');
      assert(await reason.evaluate(el=>el.required&&el.closest('tr').previousElementSibling.querySelector('select').id==='f-financial'));
      assert(await missingReason());
      await reason.fill('Separate file');
      assert(!await missingReason());
      p.once('dialog',d=>d.accept());
      await select('financial','Attached separately');
      assert.equal(await reason.count(),0);
      assert(!await missingReason());
      await p.evaluate(()=>preparePaper());
      assert(!(await p.locator('#paper').textContent()).includes('Separate file'));
    }
    await select('financial','Other');
    assert.equal(await reason.inputValue(),'');
    await reason.fill('Separate file');
    if(process.env.ARTIFACTS)await area.screenshot({path:path.join(process.env.ARTIFACTS,'audit-review.png')});
    await p.evaluate(async()=>{
      const pass='audit-review-test';
      const restored=await openDraft(await encryptDraft(pass),pass);
      if(restored.reviewAudit)throw Error('Unexpected draft migration');
      answers=restored.answers;
      draw();preparePaper();
    });
    const text=await p.locator('#paper [data-section="6"]').textContent();
    for(const s of ['CRA and sanctions screening','Partially remediated','Audit summary','Group measure','Separate file','Internal audit','02/03/2025'])assert(text.includes(s),s);
    assert(!text.includes('Latest financial reporting period'));
    await select('audit.issues','No');
    await select('audit.remediated','No');
    assert.equal(await field('audit.details').count(),0);
    assert.equal(await field('audit.action').count(),0);
    await select('group','No');
    assert.equal(await field(members+'MeasuresOther').inputValue(),'Group measure');
    p.once('dialog',d=>d.accept());await select(members,'No');
    assert.equal(await field(members+'MeasuresOther').count(),0);
    await p.evaluate(()=>preparePaper());
    assert(!(await p.locator('#paper').textContent()).includes('Group measure'));
    assert.deepEqual(errors,[]);
    console.log('Passed: inspection, multiple actions, group eligibility, audit fields, encrypted draft and PDF layout.');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
