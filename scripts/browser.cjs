'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const checkHost = () => {
  if(process.platform!=='win32')return 'local';
  const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty LocalPort -Unique; Get-Process msedge,chrome -ErrorAction SilentlyContinue | Select-Object -ExpandProperty ProcessName -Unique; exit 0'], { encoding: 'utf8' });
  console.log('Предзапусковая проверка слушателей и браузеров выполнена.');
  return out;
};
function serverFor() {
  return http.createServer((req, res) => {
    let target;
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/exam-guide/') target = path.join(root, 'docs', 'index.html');
    else if (url.pathname === '/exam-guide.html') target = path.resolve(root, '..', 'exam-guide.html');
    else if (url.pathname.startsWith('/exam-guide/')) target = path.resolve(root, 'docs', decodeURIComponent(url.pathname.slice('/exam-guide/'.length)));
    else { res.writeHead(404).end('Not found'); return; }
    if (!target.startsWith(path.resolve(root, 'docs') + path.sep) && target !== path.join(root, 'docs', 'index.html') && target !== path.resolve(root, '..', 'exam-guide.html')) { res.writeHead(403).end(); return; }
    fs.readFile(target, (err, body) => {
      if (err) { res.writeHead(404).end('Missing: ' + path.basename(target)); return; }
      res.writeHead(200, { 'content-type': mime[path.extname(target)] || 'application/octet-stream' }).end(body);
    });
  });
}
const click = (page, act) => page.locator(`[data-act="${act}"]`).first().click();
const go = (page, target) => page.locator(`[data-act="go"][data-page="${target}"]`).first().click();

async function checkUpdate(browser,base,work) {
  const context=await browser.newContext({viewport:{width:360,height:800}});
  const errors=[];
  try{
    const p=await context.newPage();
    p.setDefaultTimeout(4500);
    p.on('pageerror',err=>errors.push(err.message));
    await p.addInitScript(()=>{
      if(localStorage.getItem('vector-ege-2027-v1'))return;
      const old={version:1,goals:{math:84},sub:'math',runs:[],seen:0,mocks:[],active:{
        math:{id:'old-draft',sub:'math',kind:'quick',title:'Короткий тест',index:0,limit:0,
          started:Date.now(),rows:[{id:'math.1.1',seconds:50,value:'24'}]}}};
      localStorage.setItem('vector-ege-2027-v1',JSON.stringify(old));
    });
    await p.goto(base);
    await p.evaluate(async()=>{await window.vectorReady;await navigator.serviceWorker.ready;await progressStore.flush();});
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem(key)).version),1);
    assert.equal(await p.evaluate(async()=>JSON.parse((await progressStore.read()).raw).version),2);
    await context.setOffline(true);
    await p.reload();
    await click(p,'resume');
    assert.equal(await p.locator('#answer').inputValue(),'24');
    await p.locator('#guess').check();
    await click(p,'finish');
    assert.equal(await p.evaluate(()=>score(current).earned),1);
    await go(p,'mistakes');
    assert.equal(await p.locator('.intervals').count(),1);
    await p.locator('[data-mode=errors][data-id]').click();
    assert(await p.evaluate(()=>!questions.get(current.rows[0].id).examVariant));
    await go(p,'settings');
    assert.equal(await p.locator('#goals input[name=math]').inputValue(),'84');
    await p.locator('[name=minutes]').fill('60');
    await p.locator('[name=weight-social]').selectOption('3');
    await p.locator('#schedule button').click();
    await p.reload();
    assert.equal(await p.evaluate(()=>state.schedule.minutes),60);
    await p.locator('[data-subject=russian]').click();
    assert(await p.evaluate(()=>current.kind==='daily'&&current.rows.every(x=>!questions.get(x.id).examVariant)));
    await go(p,'practice');
    await p.locator('[data-level="1"]').click();
    assert(await p.locator('[data-mode=number]').count()>0);
    await go(p,'settings');
    const sample=await p.evaluate(()=>samplePack);
    p.once('dialog',d=>d.accept());
    await p.locator('#packFile').setInputFiles({name:'extra.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample))});
    await p.locator('[data-mode=pack]').waitFor();
    await p.reload();
    assert.deepEqual(await p.evaluate(()=>[builtins.size,questions.size-builtins.size]),[1396,sample.tasks.length]);
    for (const target of ['settings','progress','mistakes','practice','exams','home']){
      await go(p,target);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Горизонтальная прокрутка '+target);
      if(target==='progress')await p.screenshot({path:path.join(work,'ege-progress.png'),fullPage:true});
    }
    assert.deepEqual(errors,[]);
  }finally{await context.close();}
}

async function main() {
  const snapshot = checkHost();
  let server, browser, context;
  const sockets = new Set(), failures = [];
  try {
    server = serverFor();
    server.on('connection', socket => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); });
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const port = server.address().port;
    const base = `http://127.0.0.1:${port}/exam-guide/`;
    for (const channel of ['msedge', 'chrome']) {
      try { browser = await chromium.launch({ channel, headless: true }); break; } catch (e) { failures.push(`${channel}: ${e.message}`); }
    }
    if (!browser) throw Error(`Не найден Chromium через msedge/chrome: ${failures.join('; ')}`);
    if(process.argv.includes('--fipi')){
      assert(process.env.FIPI_FIXTURES,'Укажите папку FIPI_FIXTURES');
      await require('./fipi-browser.cjs')(browser,base,process.env.FIPI_FIXTURES);
      return;
    }
    context = await browser.newContext({ viewport: { width: 360, height: 900 } });
    failures.length=0;
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    page.on('pageerror', e => failures.push(e.message));
    page.on('console', m => { if (m.type() === 'error') failures.push(m.text()); });
    await page.addInitScript(() => { const now = Date.now.bind(Date); let shift = 0; Date.now = () => now() + shift; window.__advance = n => { shift += n; }; });
    await page.goto(pathToFileURL(path.resolve(root,'..','exam-guide.html')).href);
    await page.locator('[data-mode=diagnostic]').click();
    assert.equal(await page.locator('.steps button').count(),8);
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => navigator.serviceWorker.ready);
    assert.match(await page.locator('h1,h2').first().innerText(), /Мой план|С чего начать/);
    const work=path.resolve(root,'..','..','work');
    await fs.promises.mkdir(work,{recursive:true});
    for(const width of [360,768,1280]){
      await page.setViewportSize({width,height:900});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.screenshot({path:path.join(work,'ege-'+width+'.png'),fullPage:true});
    }
    await go(page, 'settings');
    await page.locator('#goals input[name="math"]').fill('80');
    await page.locator('#goals button').click();
    assert.match(await page.locator('#goals [role="status"]').innerText(), /Цели сохранены/);
    await go(page, 'practice');
    await page.locator('[data-act="sub"][data-sub="math"]').click();
    await page.locator('[data-mode=timed]').click();
    await page.locator('#answer').fill('неверно');
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await click(page,'resume');
    assert.equal(await page.locator('#answer').inputValue(), 'неверно');
    await page.evaluate(() => window.__advance(11 * 60 * 1000));
    await page.waitForSelector('text=время истекло', { timeout: 5000 });
    await page.locator('.result summary').first().click();
    await page.locator('[data-reason]').first().selectOption({ label: 'Ошибка в вычислениях' });
    await page.locator('[data-note]').first().fill('Проверить вычисления');
    await go(page, 'progress');
    assert.match(await page.locator('main').innerText(), /80 \/ 100/);
    await go(page,'mistakes');
    assert.match(await page.locator('main').innerText(),/Проверить вычисления/);
    await page.locator('[data-mode=errors][data-id]').first().click();
    await page.locator('#answer').fill(await page.evaluate(()=>questions.get(current.rows[0].id).answer));
    await click(page,'check');
    await click(page,'finish');
    await go(page,'mistakes');
    assert.equal(await page.locator('[data-mode=errors][data-id]').count(),4);
    await context.setOffline(false);
    await go(page, 'home');
    await page.locator('[data-act="sub"][data-sub="russian"]').first().click();
    await go(page, 'exams');
    await page.locator('[data-act="start"][data-mode="exam"][data-variant="1"]').click();
    await page.locator('[data-act="jump"][data-i="26"]').click();
    await page.locator('#answer').fill('Проверка критерия. '.repeat(80));
    page.once('dialog', d => d.accept());
    await click(page, 'finish');
    await page.locator('[data-index="26"] > summary').click();
    const marks = page.locator('[data-index="26"] [data-mark]');
    for (let i = 0; i < await marks.count(); i++) await marks.nth(i).selectOption('1');
    assert.match(await page.locator('[data-index="26"]').innerText(), /Самооценка/);
    await page.locator('[data-invalid]').check();
    assert.equal(await page.evaluate(()=>current.rows[26].points),0);
    await go(page,'settings');
    const download=page.waitForEvent('download');
    await click(page,'export');
    const copy=await (await download).path();
    await page.locator('#goals input[name=math]').fill('90');
    await page.locator('#goals button').click();
    page.once('dialog',d=>d.accept());
    await page.locator('#backup').setInputFiles(copy);
    await page.getByText('Копия загружена').waitFor();
    assert.equal(await page.locator('#goals input[name=math]').inputValue(),'80');
    const invalid=JSON.parse(fs.readFileSync(copy,'utf8'));
    invalid.mocks=[{date:['2026-01-01'],score:81,sub:'math'}];
    const failedImport=page.waitForEvent('dialog');
    await page.locator('#backup').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(invalid))});
    const dialog=await failedImport;
    await dialog.dismiss();assert.equal(dialog.type(),'alert');
    await page.reload();
    assert.equal(await page.evaluate(()=>state.runs.length),3);
    await page.setViewportSize({width:360,height:800});
    await page.locator('[data-sub=social]').click();
    await go(page,'practice');
    await page.locator('[data-mode=number][data-n="2"]').click();
    for (const n of await page.evaluate(()=>questions.get(current.rows[0].id).answer))
      await page.locator('[name=choice][value="'+n+'"]').check();
    await click(page,'check');
    assert.match(await page.locator('.feedback').innerText(),/Верно · 2 из 2/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const tab=await context.newPage();await tab.goto(base);
    await tab.evaluate(async()=>{await window.vectorReady;state.goals.math=94;await save();});
    await page.locator('#warning').waitFor();
    await go(page,'home');
    assert.equal(await page.evaluate(async()=>JSON.parse((await progressStore.read()).raw).goals.math),94);
    await tab.close();
    await page.evaluate(async()=>{
      const snapshot=await progressStore.read();
      await new Promise((ok,fail)=>{
       const req=indexedDB.open('vector-ege-2027');
       req.onsuccess=()=>{const db=req.result,tx=db.transaction('progress','readwrite');
        tx.objectStore('progress').put({...snapshot,raw:'broken'},'student');
        tx.oncomplete=()=>{db.close();ok();};tx.onabort=fail;
       };req.onerror=fail;
      });
    });
    await page.reload();
    await go(page,'settings');
    await page.locator('#goals input[name=math]').fill('83');
    await page.locator('#goals button').click();
    for (const action of ['export','original']){
      const event=page.waitForEvent('download');
      await click(page,action);
      const body=fs.readFileSync(await (await event).path(),'utf8');
      if(action==='export')assert.equal(JSON.parse(body).goals.math,83);
      else assert.equal(body,'broken');
    }
    assert.equal(await page.evaluate(async()=>(await progressStore.read()).raw),'broken');
    if(process.env.FIPI_FIXTURES)await require('./fipi-browser.cjs')(browser,base,process.env.FIPI_FIXTURES);
    await checkUpdate(browser,base,work);
    await require('./study-browser.cjs')(browser,base,work);
    await require('./revision-browser.cjs')(browser,base,work);
    await require('./exams-browser.cjs')(browser,base,work);
    await require('./release-browser.cjs')(browser,base,work);
    await require('./storage-browser.cjs')(browser,base);
    assert.deepEqual(failures, [], `Ошибки браузера: ${failures.join('; ')}`);
    console.log(`Playwright сценарии завершены; порт ${port}; предзапусковая выборка ${snapshot.trim().split(/\r?\n/).length} строк.`);
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    for (const socket of sockets) socket.destroy();
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    if (server?.listening || [...sockets].some(s=>!s.destroyed)) throw Error('Не удалось закрыть сервер или соединения теста.');
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
