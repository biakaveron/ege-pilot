'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
// Оригинальные ZIP и PDF загружаются отдельно, например ob2026.zip, ob2026.pdf.
module.exports=async function checkPapers(browser,url,dir){
 const context=await browser.newContext({viewport:{width:360,height:800}});
 const errors=[];
 try{
  const p=await context.newPage();
  p.setDefaultTimeout(7500);
  p.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
  p.on('dialog',async dlg=>{
   if(dlg.type()==='alert'&&!dlg.message().includes('не совпадает'))errors.push(dlg.message());
   await dlg.accept();
  });
  const click=s=>p.locator(s).first().click(),go=v=>click('[data-act=go][data-page='+v+']');
  const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const card=id=>p.locator('[data-paper='+id+']');
  const select=async(id,file=id+'.zip')=>{
   await card(id).locator('input[type=file]').setInputFiles(path.resolve(dir,file));
   await card(id).locator('strong').waitFor();
  };
  await p.goto(url);
  await p.evaluate(async()=>{await window.vectorReady;await navigator.serviceWorker.ready;});
  await context.setOffline(true);
  await p.reload();await go('exams');await click('[data-group=open]');await fit();
  const wrong=p.waitForEvent('dialog');
  await card('ob2026').locator('input').setInputFiles(path.resolve(dir,'ma2026.zip'));
  assert.match((await wrong).message(),/не совпадает/);
  assert.equal(await p.evaluate(()=>paperFiles.size),0);
  for(const [sub,prefix] of [['social','ob'],['russian','ru'],['math','ma']]){
   await click('[data-act=sub][data-sub='+sub+']');
   await click('[data-group=open]');
   for(const y of [2026,2025,2024,2023])await select(prefix+y);
   await click('[data-group=demo]');await select(prefix+2027);await fit();
  }
  await p.reload();await p.evaluate(()=>window.vectorReady);
  assert.equal(await p.evaluate(()=>paperFiles.size),15);
  await go('exams');await click('[data-group=open]');
  await card('ma2023').locator('[data-act=paperStart]').click();
  await p.locator('canvas').waitFor();await fit();
  assert.equal(await p.locator('.steps button').count(),18);
  await p.locator('#answer').fill(await p.evaluate(()=>questions.get(current.rows[0].id).answer));
  await click('[data-act=pdfIn]');await click('[data-act=pdfFull]');
  await p.locator('dialog canvas').waitFor();await p.keyboard.press('Escape');
  await click('.steps [data-i="11"]');await p.locator('canvas').waitFor();
  assert.equal(await p.locator('.pdfPane').getAttribute('data-p'),'3');
  await p.locator('#paper').check();
  await p.reload();await click('[data-act=resume]');await p.locator('canvas').waitFor();
  await click('[data-act=finish]');
  await click('[data-filter=pending]');await p.locator('[data-mark="0"][data-i="11"]').selectOption('2');
  assert.deepEqual(await p.evaluate(()=>[score(current).earned,score(current).pending]),[3,0]);
  await go('exams');await click('[data-group=demo]');await click('[data-act=sub][data-sub=russian]');
  await card('ru2027').locator('[data-act=paperStart]').click();
  await p.locator('canvas').waitFor();
  assert.equal(await p.locator('.pdfPane').getAttribute('data-pages'),'11');
  await click('[data-act=pdfText]');await p.locator('canvas').waitFor();
  assert.equal(await p.locator('.pdfPane').getAttribute('data-p'),'2');
  await click('[data-act=pdfTask]');await p.locator('canvas').waitFor();
  assert.equal(await p.locator('.pdfPane').getAttribute('data-p'),'3');
  await click('[data-act=finish]');await click('details.result summary');
  await click('[data-solution]');await p.locator('dialog canvas').waitFor();
  assert.equal(await p.locator('dialog .pdfPane').getAttribute('data-p'),'12');
  await p.keyboard.press('Escape');await go('exams');
  await click('[data-group=open]');await click('[data-act=sub][data-sub=social]');
  await p.setViewportSize({width:1280,height:880});
  await p.screenshot({path:path.resolve(dir,'archive.png')});
  await card('ob2026').locator('[data-act=paperStart]').click();
  await p.locator('canvas').waitFor();await fit();
  assert(await p.locator('.pageScroll').evaluate(el=>el.scrollLeft>300&&el.scrollTop>100));
  await p.locator('.pageScroll').screenshot({path:path.resolve(dir,'zoom.png')});
  assert(await p.locator('.pageScroll').evaluate(el=>el.scrollLeft>300&&el.scrollTop>100));
  await p.screenshot({path:path.resolve(dir,'exam.png'),fullPage:true});
  await click('[data-act=finish]');await go('exams');await click('[data-group=open]');
  await card('ob2026').locator('[data-act=paperRemove]').click();
  await card('ob2026').locator('input').waitFor({state:'attached'});
  assert.equal(await p.evaluate(()=>state.runs.length),3);
  assert.equal(await p.evaluate(async()=>{
   for(const m of Object.values(fipiCatalog)){
    if(!paperFiles.has(m.id))continue;
    const pdf=await pdfDocument(m.id);
    if(pdf.numPages!==m.pages)return false;
    await pdf.getPage(m.starts.length);
   }
   return true;
  }),true);
  await click('[data-act=sub][data-sub=russian]');await card('ru2023').locator('[data-act=paperStart]').click();
  await click('.steps [data-i="25"]');await click('[data-act=pdfText]');await p.locator('canvas').waitFor();
  assert.equal(await p.locator('.pdfPane').getAttribute('data-p'),'7');
  await click('[data-act=pdfTask]');await p.locator('canvas').waitFor();
  assert.equal(await p.locator('.pdfPane').getAttribute('data-p'),'8');
  await click('.steps [data-i="26"]');await p.locator('#paper').check();
  await click('[data-act=finish]');await click('[data-filter=pending]');
  const setMark=(i,n)=>p.locator('[data-i="26"][data-mark="'+i+'"]').selectOption(String(n));
  const marks=[1,5,1,1,2,2,3,3,2,2,1,1];
  for(const [i,n] of marks.entries())await setMark(i,n);
  assert.equal(await p.evaluate(()=>score(current).earned),24);
  await setMark(2,0);await setMark(9,1);
  assert.equal(await p.evaluate(()=>score(current).pending),1);
  await setMark(5,1);
  assert.equal(await p.evaluate(()=>score(current).earned),20);
  await p.reload();await p.evaluate(()=>window.vectorReady);
  assert(await p.evaluate(()=>!blocked&&score(state.runs[0]).earned===20));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../../exam-guide.html')).href);
  await go('exams');await click('[data-group=open]');await select('ob2026','ob2026.pdf');
  await card('ob2026').locator('[data-act=paperStart]').click();
  await p.locator('canvas').waitFor();
  assert.deepEqual(errors,[]);
  console.log('ФИПИ · импорт 15 ZIP, проверка чужого файла, PDF, офлайн, таймер, разбор, история, переносимый HTML');
 }finally{await context.close();}
};
