'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function checkStudy(browser,url,work){
 const c=await browser.newContext({viewport:{width:360,height:800}});
 try{
  const p=await c.newPage(),errors=[];
  p.setDefaultTimeout(5000);
  p.on('pageerror',err=>errors.push(err.message));
  const go=k=>p.locator('[data-act=go][data-page="'+k+'"]').first().click();
  const doLab=k=>p.locator('[data-do="'+k+'"]').first().click();
  const noOverflow=async id=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Горизонтальная прокрутка '+id);
  await p.goto(url);await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await c.setOffline(true);
  await go('lab');assert.equal(await p.evaluate(()=>state.sub),'social');
  await p.screenshot({path:path.join(work,'ege-lab.png')});
  await doLab('theory');await p.locator('#labNumber').selectOption('24');
  assert(await p.locator('[data-article]:visible').count()>0);
  await p.locator('[data-article]:visible summary').first().click();await noOverflow('статья');
  await p.locator('#labQuery').fill('zzzz12345');assert.equal(await p.locator('[data-article]:visible').count(),0);
  await doLab('tools');
  const kinds=await p.evaluate(()=>{
   const seen={};for(const [sub,data] of Object.entries(window.LABS))for(const t of data.tools)t.items.forEach((q,i)=>{seen[q.kind]??={sub,id:t.id,i};});return seen;
  });
  for(const [kind,where] of Object.entries(kinds)){
   const task=await p.evaluate(({sub,id,i})=>{state.sub=sub;labOpen(id,[i]);return labNow().q;},where);
   const pick=i=>p.locator('[data-do=pick][data-index="'+i+'"]').click();
   await noOverflow(kind);
   if(kind==='write'){
    for(let i=0;i<task.fields.length;i++)await p.locator('[data-field="'+i+'"]').fill('Образец ответа '+i);
    await p.reload();await go('lab');await p.locator('[data-tool="'+where.id+'"]').click();
    assert.equal(await p.locator('[data-field="0"]').inputValue(),'Образец ответа 0');
   }else if(kind==='match'){
    for(let i=0;i<task.pairs.length;i++)await p.locator('[data-pair="'+i+'"]').selectOption(String(i));
   }else if(kind==='stress'||kind==='choice')await pick(task.answer);
   else if(['build','comma','highlight'].includes(kind))for(const i of task.answer)await pick(i);
   else if(kind!=='card'){
    if(kind==='graph'){
     await p.locator('#plotX').press('ArrowRight');
     assert.equal(await p.evaluate(()=>labNow().d.x),0.5);
    }
    await p.locator('#toolNumber').fill(String(task.answer));
   }
   await doLab('reveal');await noOverflow(kind+' разбор');
   if(kind==='write'){
    assert(await p.locator('[data-do=know]').isDisabled());
    for(const box of await p.locator('[data-criterion]').all())await box.check();
   }
   await doLab(kind==='card'||kind==='write'?'know':'next');
   assert.equal(await p.evaluate(()=>state.labLog[0]?.ok),true,kind);
  }
  assert.equal(await p.evaluate(()=>state.labLog.length),11);
  await p.evaluate(()=>{state.sub='social';save();});
  await go('exams');
  await p.locator('[data-variant="1"]').click();
  await p.locator('[data-act=flag]').click();
  await p.locator('.scratch summary').click();await p.locator('#scratch').fill('<заметки> & 42');
  await p.locator('[data-act=jump][data-i="1"]').first().click();
  await p.reload();await p.locator('[data-act=resume]').first().click();
  await p.locator('.examRibbon [data-act=jump]').click();
  assert.equal(await p.locator('#scratch').inputValue(),'<заметки> & 42');
  assert.equal(await p.locator('.steps .flagged').count(),1);
  assert.equal(await p.locator('.related').count(),0);
  await p.evaluate(()=>{current.started=Date.now()-1000*(current.limit-240);updateTimer();});
  assert.match(await p.locator('#clockNote').innerText(),/пропуски/);await noOverflow('пробник');
  p.once('dialog',d=>d.accept());await p.locator('[data-act=finish]').click();
  await p.locator('.timings summary').click();assert.equal(await p.locator('.timeRow').count(),25);
  await p.locator('.timeRow').first().click();await p.locator('.result[open] .related>summary').click();
  assert(await p.locator('.result[open] .articleBox').count());
  await go('exams');await p.locator('[data-variant="2"]').click();
  p.once('dialog',d=>d.accept());await p.locator('[data-act=finish]').click();
  await go('exams');await p.locator('#comparison details summary').click();await noOverflow('сравнение');
  await go('progress');await p.locator('[data-op=open]').click();
  await noOverflow('отчёт');
  assert(!(await p.locator('#weekReport').innerText()).includes('заметки'));
  await p.locator('[data-op=prev]').click();await p.locator('[data-op=next]').click();
  const week=await p.evaluate(()=>{
   const label=weekRange(weekStart),now=Date.now();
   const r=makeSession('math','exam',{variant:1});
   r.started=now-r.limit*1000;
   state.active.math=r;
   Date.now=()=>now+7*86400000;
   updateTimer();
   return label;
  });
  assert((await p.locator('#weekReport').innerText()).includes(week));
  assert((await p.locator('.weekSubjects section').last().innerText()).includes('0 из 32'));
  assert(await p.locator('[data-op=next]').isEnabled());
  const pending=p.waitForEvent('download');await p.locator('[data-op=download]').click();
  const report=fs.readFileSync(await (await pending).path(),'utf8');
  assert(report.includes('Итоги недели')&&report.includes(week)&&report.includes('0 из 32')&&!report.includes('Образец ответа'));
  await p.setViewportSize({width:1280,height:960});
  await p.screenshot({path:path.join(work,'ege-week.png'),fullPage:true});
  const pdf=await p.pdf({format:'A4',printBackground:true});
  assert(pdf.length>5000);
  await go('lab');await p.screenshot({path:path.join(work,'ege-lab-desktop.png'),fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('Практикум, флажки, черновики, таймер, сравнение и недельный отчёт проверены');
 }finally{await c.close();}
};
