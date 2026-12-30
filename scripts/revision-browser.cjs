'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async function checkRevision(browser,url,work){
 const c=await browser.newContext({viewport:{width:360,height:800}});
 try{
  const p=await c.newPage(),errors=[];
  p.setDefaultTimeout(5000);p.on('pageerror',err=>errors.push(err.message));
  await p.goto(url);await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await c.setOffline(true);await p.reload();await p.evaluate(()=>window.vectorReady);
  await p.evaluate(()=>{state.sub='social';launch('exam',{variant:1});});
  for(const n of [9,21]){
   await p.locator('[data-act=jump][data-i="'+(n-1)+'"]').first().click();
   await p.locator('.taskFigure svg').waitFor();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
   await p.locator('.taskFigure').click();
   await p.locator('dialog[open] svg').waitFor();
   assert(await p.evaluate(()=>document.querySelector('dialog svg').getBoundingClientRect().width>=720));
   if(n===9)await p.keyboard.press('Escape');
   else await p.locator('dialog button').click();
   await p.locator('dialog').waitFor({state:'detached'});
   assert.equal(await p.evaluate(()=>state.mocks.length),0);
  }
  await p.locator('[data-act=jump][data-i="16"]').first().click();
  await p.locator('[data-act=toQuestion]').click();
  assert(await p.locator('.prompt').evaluate(el=>el===document.activeElement&&el.getBoundingClientRect().top>0));
  await p.locator('[data-act=toPassage]').click();
  assert(await p.locator('.passage summary').evaluate(el=>el===document.activeElement));
  await p.locator('[data-act=jump][data-i="20"]').first().click();
  await p.locator('.taskFigure').click();
  await p.evaluate(()=>{current.started-=current.limit*1000;expire();});
  assert.equal(await p.locator('dialog').count(),0);
  assert(await p.evaluate(()=>current.expired&&page==='review'));
  await p.locator('.result[data-index="8"] > summary').click();
  await p.locator('.result[data-index="8"] .taskFigure').click();
  await p.locator('dialog button').click();
  await p.evaluate(()=>{state.sub='math';launch('exam',{variant:1});current.index=7;render()});
  await p.locator('.taskFigure').screenshot({path:path.join(work,'ege-math-8.png')});
  await p.evaluate(()=>{
   for(const n of [16,19])current.rows[n-1].paper=true;
   finish(current);page='review';render(false,[15,18]);
  });
  const second=p.locator('[data-i="15"][data-mark="1"]');
  await second.selectOption('1');await p.locator('[data-i="15"][data-mark="0"]').selectOption('0');
  assert(await second.isDisabled());assert.equal(await second.inputValue(),'0');
  const last=p.locator('[data-i="18"][data-mark="2"]');
  assert.deepEqual(await last.locator('option').evaluateAll(a=>a.map(v=>v.value)),['','0','2']);
  await last.selectOption('2');
  await p.evaluate(async()=>{await progressStore.flush();validateSave(JSON.parse((await progressStore.read()).raw));});
  await p.reload();await p.evaluate(()=>window.vectorReady);assert.equal(await p.evaluate(()=>blocked),false);
  assert.equal(await p.evaluate(()=>state.runs[0].rows[18].marks[2]),2);
  assert.deepEqual(errors,[]);
  console.log('Рисунки, таймер, разбор и ограничения самооценки проверены без сети.');
 }finally{await c.close();}
};
