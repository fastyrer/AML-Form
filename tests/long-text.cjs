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
    const field=k=>p.locator('#page [data-key="'+k+'"]');
    const keys=['nace','secondary','groupDescription'];
    await field('group').selectOption({value:'Yes'});
    for(let i=0;i<5;i++){
      await field('partner'+i).selectOption({value:'Established'});
      keys.push('partner'+i+'List.0.name');
    }
    await p.click('[data-add="partner0List"]');
    keys.push('partner0List.1.name');
    await p.evaluate(()=>document.fonts.ready);
    const long='po'.repeat(240)+'\nExample banking group '.repeat(3)+'end of answer';
    const height=k=>field(k).evaluate(el=>el.clientHeight);
    const check=async()=>{
      for(const k of keys){
        assert.equal(await field(k).inputValue(),long);
        const sizes=await field(k).evaluate(el=>[el.clientHeight,el.scrollHeight,el.clientWidth,el.scrollWidth,el.closest('td').clientHeight,el.scrollTop]);
        const [h,sh,w,sw,row,top]=sizes;
        assert(sh<=h+1&&sw<=w+1&&row>=h-1&&top===0,k+' '+sizes);
      }
    };
    const original={};
    for(const k of keys){
      await field(k).fill('Short');
      original[k]=await height(k);
      await field(k).fill(long);
      assert(await height(k)>original[k],k);
    }
    await check();
    await p.evaluate(async()=>{
      const pass='long-answer-test';
      answers=(await openDraft(await encryptDraft(pass),pass)).answers;
      draw();preparePaper();
    });
    assert.equal((await p.locator('#paper').textContent()).split('end of answer').length-1,keys.length);
    await check();
    for(const width of [375,992]){
      await p.setViewportSize({width,height:787});
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      await check();
    }
    for(const k of keys){
      await field(k).fill('Short');
      assert.equal(await height(k),original[k],k);
    }
    assert.deepEqual(errors,[]);
    console.log('Passed: wrapped answers, repeated partners, resizing, draft and print layout.');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
