'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{chromium}=require('playwright');
const files=fs.readdirSync('docs').filter(f=>!f.startsWith('.'));
const previous=new Map(files.filter(f=>!f.startsWith('pdf')).map(f=>[f,execFileSync('git',['show','e355447:docs/'+f],{maxBuffer:5000000})]));
const current=new Map(files.map(f=>[f,fs.readFileSync('docs/'+f)]));
let source=previous;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(!url.pathname.startsWith('/exam-guide/'))return res.writeHead(404).end();
 const f=url.pathname.slice('/exam-guide/'.length)||'index.html';
 if(!source.has(f))return res.writeHead(404).end();
 const type={'.txt':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json','.css':'text/css','.js':'application/javascript','.png':'image/png'};
 res.writeHead(200,{'Content-Type':type[path.extname(f)],'Cache-Control':'no-store'});res.end(source.get(f));
});
async function main(){
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/exam-guide/';
  browser=await chromium.launch({channel:'msedge'});
  const c=await browser.newContext();
  const old=await c.newPage();await old.goto(url);
  await old.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  const before=await old.evaluate(()=>{
   state.goals.math=86;state.sub='russian';
   const r=makeSession('math','quick',{});
   state.active.math=r;r.rows[0].value=questions.get(r.rows[0].id).answer;finish(r);
   const first=makeSession('social','exam',{variant:3});
   first.rows[0].value=questions.get(first.rows[0].id).answer;state.active.social=first;finish(first);
   const practice=makeSession('math','number',{n:1});
   practice.rows=[3,4].map(v=>({id:'math.1.'+v,seconds:7,value:'Черновик '+v}));
   state.active.math=practice;
   const draft=makeSession('russian','exam',{variant:4});
   state.active.russian=draft;draft.rows[0].value='черновик';save();
   return {prompt:questions.get(draft.rows[0].id).prompt,id:draft.id,n:questions.size,data:state.runs};
  });
  assert.equal(before.n,1042);
  source=current;
  await old.evaluate(async()=>{
    const r=await navigator.serviceWorker.ready;
    const prev=r.active;
    await r.update();
    window.__controllerUpdated=()=>r.active!==prev&&r.active?.state==='activated'&&navigator.serviceWorker.controller===r.active;
  });
  await old.waitForFunction(()=>window.__controllerUpdated(),null,{timeout:10000});
  assert.equal(await old.evaluate(()=>state.active.russian.rows[0].value),'черновик');
  assert.equal(await old.evaluate(()=>questions.size),1042);
  const updated=await c.newPage();
  updated.on('pageerror',err=>console.log('PAGE ERROR',err));
  await updated.goto(url);
  await updated.evaluate(async()=>{await window.vectorReady;await progressStore.flush();});
  assert.deepEqual(await updated.evaluate(async()=>[JSON.parse(localStorage.getItem(key)).version,JSON.parse((await progressStore.read()).raw).version]),[1,2]);
  console.log('Reopen',await updated.evaluate(async()=>[typeof questions,questions.size,window.BANK.math.length,await caches.keys(),(await navigator.serviceWorker.getRegistration())?.active?.state,(await navigator.serviceWorker.getRegistration())?.waiting?.state]));
  await updated.waitForFunction(()=>questions.size===1396&&typeof window.LABS==='object'&&!!window.LABS.social,{},{timeout:8000});
  assert.deepEqual(await updated.evaluate(()=>state.runs),before.data);
  assert.equal(await updated.evaluate(()=>state.active.russian.id),before.id);
  assert.equal(await updated.evaluate(()=>state.goals.math),86);
  assert.equal(await updated.evaluate(()=>blocked),false);
  assert.equal(await updated.evaluate(()=>state.labLog.length),0);
  // Вкладка с прежним кодом могла оставаться открытой при обновлении.
  await old.evaluate(()=>{state.goals.math=95;save();});
  await old.close();
  await updated.reload();await updated.evaluate(()=>window.vectorReady);
  assert.deepEqual(await updated.evaluate(()=>[state.goals.math,JSON.parse(progressStore.fragments[0]).goals.math,blocked]),[86,95,false]);
  assert.deepEqual(await updated.evaluate(()=>[examNumber(state.runs[0]),examNumber(state.active.russian),...state.active.math.rows.map(row=>questions.get(row.id).examVariant||0)]),[3,4,0,0]);
  assert.equal(await updated.evaluate(()=>state.active.math.rows[1].value),'Черновик 4');
  assert.equal(await updated.evaluate(()=>makeSession('math','exam',{variant:3}).edition),'1.18');
  await c.setOffline(true);
  await updated.reload();await updated.evaluate(()=>window.vectorReady);
  await updated.locator('[data-act=resume]').first().click();
  assert.equal(await updated.locator('.prompt').textContent(),before.prompt);
  assert.equal(await updated.locator('#answer').inputValue(),'черновик');
  assert.equal(await updated.evaluate(()=>questions.size),1396);
  console.log('Обновление 1.11 → 1.18, офлайн, история и черновик сохранены',server.address().port);
 }finally{
  await browser?.close();
  server.closeAllConnections();
  if(server.listening)await new Promise(r=>server.close(r));
  assert(!server.listening);
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
