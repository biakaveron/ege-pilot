'use strict';
const assert=require('node:assert/strict');
module.exports=async function checkRecovery(browser,url){
 const ctx=await browser.newContext();
 try{
  const open=async()=>{
   const p=await ctx.newPage();await p.goto(url);
   await p.evaluate(async()=>{await window.vectorReady;await progressStore.flush();});
   return p;
  };
  const page=await open();
  const reload=async()=>{await page.reload();await page.evaluate(async()=>{await window.vectorReady;await progressStore.flush();});};
  // Симулируем два неоконченных сохранения одной версии и повреждённый буфер.
  await page.evaluate(async()=>{
   state.goals.math=70;await save();
   const {rev,owner:baseOwner}=await progressStore.read();
   for(const n of [80,90]){
    const owner='tab-'+n,raw=JSON.stringify({...state,goals:{math:n}});
    localStorage.setItem(key+'-pending-'+owner,JSON.stringify({from:rev,baseOwner,owner,rev:rev+1,raw}));
   }
   localStorage.setItem(key+'-pending-bad','{');
  });
  await reload();
  assert.deepEqual(await page.evaluate(()=>[blocked,state.goals.math,progressStore.fragments.length]),[false,70,3]);
  await page.locator('[data-page=settings]').first().click();
  assert.equal(await page.locator('[data-act=fragment]').count(),3);
  assert.deepEqual(await page.evaluate(()=>progressStore.fragments.filter(x=>x!=='{').map(v=>JSON.parse(v).goals.math).sort()),[80,90]);
  await page.evaluate(()=>{
   for(const k of ['tab-80','tab-90','bad'])localStorage.removeItem(key+'-pending-'+k);
  });
  await reload();
  // Принятую копию со старым дополнительным полем можно открыть ещё раз.
  await page.evaluate(async()=>{
   const copy=structuredClone(state);copy.schedule.dates.old='2025-01-01';
   await progressStore.replace(validateSave(copy));captureAgenda(true);await progressStore.flush();
  });
  await reload();assert(await page.evaluate(()=>!blocked&&state.goals.math===70));
  // Конкурирующие записи из двух настоящих вкладок не смешиваются.
  const second=await open();
  const results=await Promise.all([page,second].map((p,i)=>p.evaluate(async i=>{
   state.goals.math=81+i;return await save();
  },i)));
  assert.equal(results.filter(Boolean).length,1);
  const expected=81+results.indexOf(true);
  await Promise.all([page.close(),second.close()]);
  const last=await open();
  assert.deepEqual(await last.evaluate(()=>[state.goals.math,blocked]),[expected,false]);
  // Закрытие без ожидания завершения транзакции.
  for(let i=0;i<5;i++){
   await last.evaluate(i=>{state.goals.math=91+i;save();location.reload();},i).catch(e=>{
    if(!e.message.includes('destroyed'))throw e;
   });
   await last.waitForFunction(i=>started&&state.goals.math===91+i,i,{timeout:5000});
   await last.evaluate(()=>progressStore.flush());
  }
  assert.equal(await last.evaluate(async()=>JSON.parse((await progressStore.read()).raw).goals.math),95);
 }finally{await ctx.close();}
 const fallback=await browser.newContext();
 try{
  await fallback.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined}));
  const p=await fallback.newPage();await p.goto(url);
  await p.evaluate(async()=>{await window.vectorReady;state.goals.social=92;save();});
  await p.reload();await p.evaluate(()=>window.vectorReady);
  assert.deepEqual(await p.evaluate(()=>[blocked,progressStore.active,state.goals.social]),[false,false,92]);
 }finally{await fallback.close();}
 console.log('Изоляция вкладок, журнал, пять быстрых перезагрузок и резервное хранилище проверены.');
};
