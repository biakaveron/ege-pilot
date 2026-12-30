'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async function checkExams(browser,url,work){
 const context=await browser.newContext({viewport:{width:360,height:800}});
 try{
  const p=await context.newPage(),errors=[];
  p.setDefaultTimeout(6000);p.on('pageerror',err=>errors.push(err.message));
  const go=page=>p.locator('[data-act=go][data-page="'+page+'"]').first().click();
  const card=v=>p.locator('[data-exam="'+v+'"]');
  const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.goto(url);await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await context.setOffline(true);await p.reload();await p.evaluate(()=>window.vectorReady);
  for(const [sub,count,manual] of [['social',25,24],['russian',27,27],['math',19,16]]){
   await go('exams');
   await p.locator('[data-act=sub][data-sub="'+sub+'"]').first().click();
   assert.equal(await p.locator('.examCard').count(),4);await fit();
   if(sub==='social'){
    await p.screenshot({path:path.join(work,'ege-exams-mobile.png')});
    await p.setViewportSize({width:1280,height:840});
    await p.screenshot({path:path.join(work,'ege-exams-desktop.png')});
    await p.setViewportSize({width:360,height:800});
   }
   for(const v of [3,4]){
    await card(v).locator('[data-variant="'+v+'"]').click();
    assert.equal(await p.locator('.steps button').count(),count);
    assert.equal(await p.locator('[data-act=check],.feedback,.related').count(),0);
    assert.equal(await p.evaluate(()=>examNumber(current)),v);
    assert.match(await p.locator('.testTitle').innerText(),new RegExp('вариант '+v+'$'));
    const first=await p.evaluate(()=>questions.get(current.rows[0].id));
    if(first.options){
     for(const digit of first.answer)await p.locator('[name=choice][value="'+digit+'"]').check();
    }else await p.locator('#answer').fill(first.answer);
    await p.locator('[data-act=flag]').click();
    await p.locator('.steps [data-i="'+(manual-1)+'"]').click();
    await p.locator('#paper').check();
    await p.reload();await p.evaluate(()=>window.vectorReady);await go('exams');
    await card(v).locator('[data-act=resume]').click();
    assert(await p.locator('#paper').isChecked());
    assert.equal(await p.locator('.steps .flagged').count(),1);
    assert.equal(await p.evaluate(()=>current.rows[0].value),first.answer);
    await fit();
    p.once('dialog',d=>d.accept());await p.locator('[data-act=finish]').click();
    assert.equal(await p.evaluate(()=>score(current).pending),1);
    assert.equal(await p.evaluate(()=>score(current).earned),first.max);
    await go('exams');
    await card(v).locator('[data-filter=pending]').click();
    const selects=p.locator('.result[open] [data-mark]');
    const marks=await p.evaluate(()=>questions.get(current.rows.find(x=>x.paper).id).criteria.map(c=>c[1]));
    assert.equal(await selects.count(),marks.length);
    for(const [i,m] of marks.entries())await selects.nth(i).selectOption(String(m));
    assert.equal(await p.evaluate(()=>score(current).pending),0);
    await go('exams');await fit();
    assert.equal(await card(v).locator('.tag').innerText(),(first.max+marks.reduce((s,n)=>s+n))+' из '+({social:58,russian:50,math:32})[sub]+' б.');
   }
   for(const letter of ['A','B']){
    const labels=await p.locator('#compare'+letter+' option').allTextContents();
    assert.equal(labels.length,2);
    assert(labels[0].endsWith('вариант 4')&&labels[1].endsWith('вариант 3'));
   }
   await p.locator('#comparison details summary').click();await fit();
   assert.equal(await p.locator('#comparison details .compareTable>div').count(),count+1);
   await go('mistakes');
   await p.locator('[data-mode=errors][data-id]').first().click();
   assert(await p.evaluate(()=>current.rows.every(row=>!questions.get(row.id).examVariant)));
  }
  await p.reload();await p.evaluate(()=>window.vectorReady);
  assert.deepEqual(await p.evaluate(()=>[state.runs.length,blocked,questions.size]),[6,false,1042]);
  assert.deepEqual(errors,[]);
  console.log('Шесть новых пробников без сети, сдача, оценка, сравнение и повторение проверены.');
 }finally{await context.close();}
};
