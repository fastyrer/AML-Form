const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN});
  try{
    const p=await browser.newPage({offline:true});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    for(const i of [0,1]){
      await p.goto(pathToFileURL(path.resolve(i?'due-diligence.html':'index.html')).href);
      const failures=await p.evaluate(index=>{
        if(stage!==index)throw Error('Incorrect questionnaire');
        const v=current();
        const special={
          legal:'Example company',status:'Registered (operational)',country:'Malta',crs:'Passive NFE',
          fiType:'Other',lei:'12345678901234567890',capital:'100000 EUR',operating:'Other',correspondence:'Same as operating address',
          model:'STORYBEGIN '+('A synthetic answer on multiple lines. '.repeat(130))+' STORYEND',
          'current.total':'48','future.0.Low.All.0Amount':'1000000.50','future.0.Low.All.0Count':'12000',
          group:'Yes',subs:'Yes',branches:'Yes',control:'Yes','tax.0.tin':'','tax.0.reason':'Other','tax.0.reasonOther':'NO_TIN_REASON',
          'directors':2,[index?'directors.1.name':'directors.1.summary']:'Second Director, Dutch','holders.0.kind':'Individual',
          'peps.0.kind':'Other','controlList':2,'controlList.1.activity':'FINAL_ACTIVITY'
        };
        Object.assign(v,special);
        for(let round=0;round<10;round++){
          for(const s of questionnaire(v))for(const f of fields(s)){
            if(f.key in v||f.optional&&f.key.includes('.geo.'))continue;
            if(f.personFormat){v[f.key]=personExample(f.personFormat);continue;}
            v[f.key]=Array.isArray(f.type)?f.type[0]:({
              check:true,amount:'75.50',integer:'8',email:'example@example.org',tel:'+356 12345678',percent:'100',
              past:'2020-02-20',date:'2030-01-01',url:'https://example.org',month:/^(history|current)/.test(f.key)?'2020-02':'2099-01'
            }[f.type]||'Sample answer');
          }
        }
        pageIndex=questionnaire(v).length-1;
        draw();window.print=()=>window.didPrint=true;
        return issues.flat().map(f=>[f.key,f.error]);
      },i);
      assert.deepEqual(failures,[]);
      assert.deepEqual(await p.evaluate(()=>{
        const expected=sections.flatMap(fields).map(f=>f.key).sort();
        const actual=[...document.querySelectorAll('#page [data-key]')].map(e=>e.dataset.key).sort();
        return actual.filter((k,i)=>expected[i]!==k).concat(expected.slice(actual.length));
      }),[]);
      await p.click('#next');
      assert(await p.evaluate(()=>window.didPrint));
      const text=await p.locator('#paper').textContent();
      assert(!text.includes('INCOMPLETE DRAFT'));
      assert(!text.includes('Unanswered'));
      for(const token of ['Second Director','STORYEND',...(i?['FINAL_ACTIVITY','NO_TIN_REASON']:[])])assert(text.includes(token),token);
      if(process.env.ARTIFACTS)await p.pdf({path:path.join(process.env.ARTIFACTS,'stage'+i+'.pdf'),preferCSSPageSize:true});
      await p.setViewportSize({width:360,height:800});
      for(let j=0;j<await p.locator('nav button').count();j++){
        await p.click('summary');
        await p.locator('[data-page="'+j+'"]').click();
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=360),'Overflow section '+j);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Both complete questionnaires passed validation and print checks.');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
